import { uptime } from "node:os";

/** What has to be known of the computer to tell whether the program behind a file still runs. */
export interface LocalComputer {
  /** Tells whether a process of the own user has this number. */
  isAlive(processId: number): boolean;
  /** Tells when the computer was started, in milliseconds since 1970. */
  startedAt(): number;
}

/** The computer that the server runs on, which the system tells about. */
export class SystemComputer implements LocalComputer {
  /** @inheritDoc */
  isAlive(processId: number): boolean {
    try {
      // The signal 0 is never delivered: the system only says whether it could be sent.
      return process.kill(processId, 0);
    } catch {
      // Either no process has the number, or one of another user, and Claude Code runs as the own user.
      return false;
    }
  }

  /** @inheritDoc */
  startedAt(): number {
    return Date.now() - uptime() * 1000;
  }
}
