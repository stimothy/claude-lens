import { ClientRequest, IncomingMessage, OutgoingHttpHeaders, request } from "node:http";
import { connect, Socket } from "node:net";
import { Duplex } from "node:stream";

import { OneConnection } from "./one-connection";
import { ServerHealth } from "@claude-lens/contract";
import { readServerHealth } from "@claude-lens/server";

// The only name of the server. The name localhost could lead to another address.
const THIS_COMPUTER = "127.0.0.1";
const LARGEST_ANSWER_IN_BYTES = 65_536;

/** What listens on a port tells its health, or is another program, or says nothing within the time that it has. */
export type PortAnswer = ServerHealth | "another program" | "no answer";

/** Asks what listens on a port of this computer. Everything goes over one connection, so it always reaches the same program. */
export class PortConnection {
  private readonly agent = new OneConnection();
  private readonly longestAnswer: number;
  private readonly port: number;

  /** Connects with the first question. An answer may take that many milliseconds as a whole. */
  constructor(port: number, longestAnswer: number) {
    this.port = port;
    this.longestAnswer = longestAnswer;
  }

  /** Asks for the health of the server. */
  async health(): Promise<PortAnswer> {
    try {
      return readServerHealth(await this.answerTo("GET", "/api/health")) ?? "another program";
    } catch (error: unknown) {
      return isNoHttp(error) ? "another program" : "no answer";
    }
  }

  /** Asks the server to stop, and tells whether it has answered. It has not when the connection was closed meanwhile. */
  async askToStop(): Promise<boolean> {
    try {
      await this.answerTo("POST", "/api/stop", { "Content-Type": "application/json" });

      return true;
    } catch {
      // Whoever asks has to look anew who listens on the port, whatever has gone wrong.
      return false;
    }
  }

  /**
   * Gives the text of the answer, which is empty when the program wants to go on in another protocol than HTTP. It follows
   * no redirect, because an answer that leads elsewhere is not that of the server.
   */
  private answerTo(method: string, path: string, headers: OutgoingHttpHeaders = {}): Promise<string> {
    return new Promise((resolve: (text: string) => void, reject: (error: unknown) => void): void => {
      const asked: ClientRequest = request({
        host: THIS_COMPUTER,
        port: this.port,
        method,
        path,
        headers,
        agent: this.agent,
        signal: AbortSignal.timeout(this.longestAnswer),
      });
      asked.on("error", reject);
      // Without a listener, Node.js closes a connection that changes to another protocol and tells nobody.
      asked.on("upgrade", (_response: IncomingMessage, socket: Duplex): void => {
        socket.destroy();
        resolve("");
      });
      asked.on("response", (response: IncomingMessage): void => {
        textOf(response).then(resolve, reject);
      });
      asked.end();
    });
  }
}

/** Tells whether anything listens on a port of this computer. */
export async function isListening(port: number): Promise<boolean> {
  const socket: Socket = connect(port, THIS_COMPUTER);
  try {
    return await new Promise((resolve: (listens: boolean) => void): void => {
      socket.on("connect", (): void => resolve(true));
      // Only a refused connection says that nothing is there.
      socket.on("error", (error: Error): void => resolve(!("code" in error && error.code === "ECONNREFUSED")));
    });
  } finally {
    socket.destroy();
  }
}

/** Reads an answer. One that is longer than its limit is no answer of the server, and counts as an empty one. */
async function textOf(response: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of response as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > LARGEST_ANSWER_IN_BYTES) {
      return "";
    }
    parts.push(part);
  }

  return Buffer.concat(parts).toString("utf8");
}

/** Tells whether something was said that is not HTTP. */
function isNoHttp(error: unknown): boolean {
  return error instanceof Error && "code" in error && typeof error.code === "string" && error.code.startsWith("HPE_");
}
