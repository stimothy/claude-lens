import { Agent, ClientRequestArgs } from "node:http";
import { Socket } from "node:net";
import { Duplex } from "node:stream";

/**
 * Opens one connection for all requests and never a second one, so that a later request reaches the program that answered
 * the first one, or fails. A proxy that is set in the environment gets none of the requests, while the agent that Node.js
 * uses by itself can be told to send them there.
 */
export class OneConnection extends Agent {
  private isOpened = false;

  /** Keeps the connection open. A request waits until the one before it has its whole answer. */
  constructor() {
    super({ keepAlive: true, maxSockets: 1 });
  }

  /** Opens the connection for the first request. A later one that finds it closed gets an error. */
  override createConnection(
    options: ClientRequestArgs,
    callback?: (error: Error | null, stream: Duplex) => void,
  ): Duplex | null | undefined {
    if (this.isOpened) {
      callback?.(new Error("The connection is gone."), new Socket());

      return undefined;
    }
    this.isOpened = true;

    return super.createConnection(options, callback);
  }
}
