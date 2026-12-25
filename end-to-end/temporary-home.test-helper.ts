import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { RunningCommand } from "./running-command.test-helper";

/** A home folder of a test and the servers that run in it. */
export class TemporaryHome {
  /** Where the servers of the test read the transcripts and keep their own files. */
  readonly folder: string = mkdtempSync(join(tmpdir(), "claude-lens-end-to-end-"));
  /** Every command that was started here, also those that have ended. */
  readonly commands: RunningCommand[] = [];

  private readonly commandFile: string;
  private readonly proxyAddress: string;
  // The process of a test can end without the clean-up of the test. It can also end after it: nothing stops the code of an
  // interrupted test, which goes on beside the clean-up and can make the folder again or start a server. This therefore
  // stays to the end of the process, when no other code runs any more. Most of the time the folder is gone by then. A server
  // that has just been told to end can still write a file, so the folder is given more than one try.
  private readonly removeAtExit = (): void => {
    this.killAll();
    rmSync(this.folder, { recursive: true, force: true, maxRetries: 5 });
  };

  /** Makes the folder and starts nothing yet. */
  constructor(commandFile: string, proxyAddress: string) {
    this.commandFile = commandFile;
    this.proxyAddress = proxyAddress;
    process.once("exit", this.removeAtExit);
  }

  /**
   * Starts the server and waits until it says its address, or anything else. It gets a port that the system chooses or, for
   * a new start, the one that the system gave it before.
   */
  async start(port: number = 0): Promise<RunningCommand> {
    const command = new RunningCommand({
      file: this.commandFile,
      homeFolder: this.folder,
      port,
      proxyAddress: this.proxyAddress,
    });
    // Comes before the wait, so that the clean-up knows of a command that never says anything.
    this.commands.push(command);
    await command.hasSpoken();

    return command;
  }

  /** Ends every server and removes the folder. */
  async remove(): Promise<void> {
    this.killAll();
    await Promise.all(this.commands.map(({ ended }: RunningCommand): Promise<number | null> => ended));
    rmSync(this.folder, { recursive: true });
  }

  private killAll(): void {
    this.commands.forEach((command: RunningCommand): void => command.kill());
  }
}
