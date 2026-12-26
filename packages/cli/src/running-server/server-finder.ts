import { isListening, PortAnswer, PortConnection } from "./port-connection";
import { ServerHealth } from "@claude-lens/contract";
import { OPENING_LOCK_WAIT_IN_MILLISECONDS, readServerFile, ServerFile } from "@claude-lens/server";

// A server says nothing while a step of its start waits for a locked database.
const LONGEST_ANSWER_IN_MILLISECONDS: number = 2 * OPENING_LOCK_WAIT_IN_MILLISECONDS;

/** What tells a server from every other one. */
type ServerIdentity = Pick<ServerFile, "processId" | "startedAt">;

/** The server of this user, which has just told its health. */
export interface FoundServer {
  /** Tells this state from the others. */
  state: "running";
  /** Where the server has said that it is found. */
  file: ServerFile;
  /** What it tells about itself. */
  health: ServerHealth;
  /** Asks it to stop, and tells whether it has answered. It has not when its connection was closed meanwhile. */
  askToStop: () => Promise<boolean>;
}

/**
 * What was found of the server of this user:
 *
 * - `running`: it answers.
 * - `silent`: its process is there, but does not answer, because it starts, stops or hangs. In rare cases the process is
 *   another one of the user, which has got the ID of a server that was killed.
 * - `absent`: there is none.
 */
export type Finding = FoundServer | { state: "silent"; file: ServerFile } | { state: "absent" };

/** Finds the server that keeps its files in one data folder. */
export interface Servers {
  /** Looks for the server. It asks for nothing but the health, and only when the process of the server exists. */
  find(): Promise<Finding>;
  /**
   * Looks for the server only in one process, which has some milliseconds to answer. While the file names another process,
   * nothing is asked and nothing counts as found.
   */
  findProcess(processId: number, longestAnswer: number): Promise<Finding>;
  /** Tells whether a server that was found has ended. */
  hasEnded(server: ServerFile): Promise<boolean>;
}

/**
 * Finds the server through the file that it writes, and believes the file only when the health on that port tells the same.
 * A port alone proves nothing, because the server of another user or another program can have it.
 */
export class ServerFinder implements Servers {
  private readonly isAlive: (processId: number) => boolean;
  private readonly longestAnswer: number;
  private readonly serverFile: string;

  /** Takes the file, what tells whether a process of this user exists, and how long an answer may take in milliseconds. */
  constructor(
    serverFile: string,
    isAlive: (processId: number) => boolean,
    longestAnswer: number = LONGEST_ANSWER_IN_MILLISECONDS,
  ) {
    this.serverFile = serverFile;
    this.isAlive = isAlive;
    this.longestAnswer = longestAnswer;
  }

  /** Looks at the file, then at the process, and only then asks the port. */
  async find(): Promise<Finding> {
    const file: ServerFile | null = readServerFile(this.serverFile);

    return file === null ? { state: "absent" } : this.ask(file, this.longestAnswer);
  }

  /** Looks at the file first, and asks only when it names the process. The usual limit holds when it is the shorter one. */
  async findProcess(processId: number, longestAnswer: number): Promise<Finding> {
    const file: ServerFile | null = readServerFile(this.serverFile);

    return file?.processId === processId
      ? this.ask(file, Math.min(this.longestAnswer, Math.ceil(longestAnswer)))
      : { state: "absent" };
  }

  /**
   * Looks for the process. One that has ended can still have its ID for as long as its parent does not ask how it ended, so
   * a server also counts as ended when its file is gone and nothing listens on its port, or when another server has
   * written the file, which it does only once this one has given the data folder back.
   */
  async hasEnded(server: ServerFile): Promise<boolean> {
    if (!this.isAlive(server.processId)) {
      return true;
    }
    const file: ServerFile | null = readServerFile(this.serverFile);

    return file === null ? !(await isListening(server.port)) : !isSameServer(file, server);
  }

  private async ask(file: ServerFile, longestAnswer: number): Promise<Finding> {
    if (!this.isAlive(file.processId)) {
      return { state: "absent" };
    }
    const connection = new PortConnection(file.port, longestAnswer);
    const health: PortAnswer = await connection.health();
    if (health === "no answer") {
      return { state: "silent", file };
    }
    if (health === "another program" || !isSameServer(health, file)) {
      return { state: "absent" };
    }

    return { state: "running", file, health, askToStop: (): Promise<boolean> => connection.askToStop() };
  }
}

/** Tells whether two of them name the same server. A process ID alone is given to another process one day. */
export function isSameServer(first: ServerIdentity, second: ServerIdentity): boolean {
  return first.processId === second.processId && first.startedAt === second.startedAt;
}
