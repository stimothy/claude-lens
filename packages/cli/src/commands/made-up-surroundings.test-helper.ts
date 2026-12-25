import { Mock, vi } from "vitest";

import { BackgroundServer } from "../background";
import { Finding, FoundServer, Servers } from "../running-server";
import { Surroundings } from "./surroundings";
import { ServerHealth } from "@claude-lens/contract";
import { ServerFile } from "@claude-lens/server";

/** The home folder of a user that does not exist. */
export const HOME_FOLDER = "/home/ada";

/** Says where the made-up server is found. It was started at 09:05 on 5 January on the clock of whoever runs the test. */
export const SERVER_FILE: ServerFile = {
  port: 4000,
  processId: 4711,
  startedAt: new Date(2026, 0, 5, 9, 5).toISOString(),
};

/** A folder in which one finding after the other is made, and the last one again and again. */
export class MadeUpServers implements Servers {
  /** Is asked whether the server has ended, which it has by itself unless a test says otherwise. */
  readonly hasEnded: Mock<Servers["hasEnded"]> = vi.fn((): Promise<boolean> => Promise.resolve(true));
  /** Is asked for the server in one process, which answers by itself unless a test says otherwise. */
  readonly findProcess: Mock<Servers["findProcess"]> = vi.fn((): Promise<Finding> => Promise.resolve(aRunningServer()));
  private readonly findings: Finding[];

  /** Takes what is found, in this order. */
  constructor(...findings: Finding[]) {
    this.findings = findings;
  }

  /** Gives the next finding. */
  find(): Promise<Finding> {
    const [finding]: Finding[] = this.findings.length > 1 ? this.findings.splice(0, 1) : this.findings;

    return Promise.resolve(finding ?? { state: "absent" });
  }
}

/** What a command works with in a test: it keeps what the command says, and starts no server. */
export class MadeUpSurroundings implements Surroundings {
  /** What was said and warned of, each with its kind. */
  readonly lines: ["say" | "warn", string][] = [];
  /** The files through which a server was looked for. */
  readonly serverFiles: string[] = [];
  /** Is called in the place of the server. */
  readonly runServer: Mock<Surroundings["runServer"]> = vi.fn((): Promise<void> => Promise.resolve());
  /** Is called in the place of a start in the background. It gives a server that goes on and has said nothing. */
  readonly startInBackground: Mock<Surroundings["startInBackground"]> = vi.fn((): Promise<BackgroundServer> =>
    Promise.resolve(aBackgroundServer()),
  );
  /** Keeps the addresses that would have been opened. */
  readonly browser: { open: Mock<Surroundings["browser"]["open"]> } = {
    open: vi.fn((): Promise<void> => Promise.resolve()),
  };
  /** What the clock shows. It moves only while a command waits. */
  time = 7000;
  private readonly servers: Servers;

  /** Takes what is found in the data folder. */
  constructor(servers: Servers = new MadeUpServers()) {
    this.servers = servers;
  }

  /** Keeps the lines. */
  get output(): Surroundings["output"] {
    return {
      say: (line: string): unknown => this.lines.push(["say", line]),
      warn: (line: string): unknown => this.lines.push(["warn", line]),
    };
  }

  /** Stands still unless a command waits, and then moves on by just that time. */
  get clock(): Surroundings["clock"] {
    return {
      now: (): number => this.time,
      pause: (milliseconds: number): Promise<void> => {
        this.time += milliseconds;

        return Promise.resolve();
      },
    };
  }

  /** Names the build that every made-up server runs too, unless a test says otherwise. */
  buildIdOnDisk(): string | null {
    return "0123456789ab";
  }

  /** Names a folder that nothing reads. */
  homeFolder(): string {
    return HOME_FOLDER;
  }

  /** Gives the made-up servers, whatever the file. */
  serversOf(serverFile: string): Servers {
    this.serverFiles.push(serverFile);

    return this.servers;
  }
}

/** A server in the process of the made-up file. It goes on and has said nothing, unless a test says otherwise. */
export function aBackgroundServer(changes: Partial<BackgroundServer> = {}): BackgroundServer {
  return {
    processId: SERVER_FILE.processId,
    hasEnded: (): boolean => false,
    words: (): string[] => [],
    ...changes,
  };
}

/** A server that answers and agrees to stop. */
export function aRunningServer(health: Partial<ServerHealth> = {}): FoundServer & { askToStop: Mock } {
  const { processId, startedAt }: ServerFile = SERVER_FILE;

  return {
    state: "running",
    file: SERVER_FILE,
    health: { name: "claude-lens", build: "0123456789ab", startedAt, processId, webApp: "ready", ...health },
    askToStop: vi.fn((): Promise<boolean> => Promise.resolve(true)),
  };
}
