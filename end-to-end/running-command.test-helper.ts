import { ChildProcess, ChildProcessByStdio, spawn } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { Readable } from "node:stream";

const LISTENS = /^claude-lens listens on (http:\/\/127\.0\.0\.1:\d+)\n$/;

/** Where and how the command runs. */
export interface CommandPlace {
  /** The file of the command, which Node.js runs. */
  file: string;
  /** The home folder that the command takes for that of the user. */
  homeFolder: string;
  /** The port that it asks for, or 0 to have the system choose one. */
  port: number;
  /** The proxy for whatever the server would ask of another computer. */
  proxyAddress: string;
}

/** The command `claude-lens start`, from its start to its end. */
export class RunningCommand {
  /** What it has written so far, to the standard output and to the standard error. */
  output = "";
  /** The code with which it ends, or `null` when a signal ends it. */
  readonly ended: Promise<number | null>;

  private readonly child: ChildProcess;
  private readonly hasWrittenALine: Promise<void>;

  /** Starts the command. */
  constructor(place: CommandPlace) {
    const child: ChildProcessByStdio<null, Readable, Readable> = spawn(
      process.execPath,
      [place.file, "start", "--port", String(place.port)],
      {
        env: environmentOf(place),
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    this.child = child;
    this.ended = once(child, "close").then(([code]: unknown[]): number | null => code as number | null);
    this.hasWrittenALine = new Promise((resolve: () => void): void => {
      for (const stream of [child.stdout, child.stderr]) {
        stream.setEncoding("utf8").on("data", (text: string): void => {
          this.output += text;
          if (text.includes("\n")) {
            resolve();
          }
        });
      }
    });
  }

  /**
   * The address of the server.
   *
   * @throws {@link Error} if the command has written anything but its address, such as that the build is old.
   */
  get address(): string {
    const [, address]: string[] = LISTENS.exec(this.output) ?? [];
    if (address === undefined) {
      throw new Error(`claude-lens did not only write its address:\n${this.output}`);
    }

    return address;
  }

  /** Waits until the command has said its address, or anything else. */
  async hasSpoken(): Promise<void> {
    await Promise.race([this.hasWrittenALine, this.ended]);
  }

  /** Has the system end the command at once, whatever it does. {@link ended} tells when it has. */
  kill(): void {
    this.child.kill("SIGKILL");
  }
}

/**
 * All that the command gets of the environment. It is a list and not a copy, because a variable of the person who runs the
 * test, such as `CLAUDE_CONFIG_DIR`, could lead the server to real sessions.
 */
function environmentOf({ homeFolder, proxyAddress }: CommandPlace): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH,
    TMPDIR: tmpdir(),
    HOME: homeFolder,
    USERPROFILE: homeFolder,
    NODE_USE_ENV_PROXY: "1",
    HTTP_PROXY: proxyAddress,
    HTTPS_PROXY: proxyAddress,
    NO_PROXY: "",
  };
}
