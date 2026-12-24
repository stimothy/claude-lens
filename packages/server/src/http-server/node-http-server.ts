import { getRequestListener } from "@hono/node-server";
import { Hono } from "hono";
import { once } from "node:events";
import { createServer, IncomingMessage, Server, ServerResponse } from "node:http";
import { AddressInfo } from "node:net";

import { PortTakenError } from "./port-taken-error";
import { secure } from "./security-headers";

// Reaches this computer only. The name localhost could lead to another address.
const THIS_COMPUTER = "127.0.0.1";
const DEFAULT_LIMITS: RequestLimits = {
  headersTimeout: 5000,
  requestTimeout: 10_000,
  connectionsCheckingInterval: 1000,
};

/** How long the server waits for a request to arrive, in milliseconds. An answer may take as long as it needs. */
export interface RequestLimits {
  /** The longest time until all headers are there. */
  headersTimeout: number;
  /** The longest time until the whole request is there. */
  requestTimeout: number;
  /** How often Node.js looks for a connection that is over one of the limits. */
  connectionsCheckingInterval: number;
}

type RequestListener = (request: IncomingMessage, response: ServerResponse) => Promise<void>;

/** The HTTP server of Node.js. It is the only code that knows how an application is tied to it. */
export class NodeHttpServer {
  /** Where a browser on this computer finds the server. */
  readonly address: string;
  /** The port that the server listens on, also when the system chose it. */
  readonly port: number;

  private readonly listener: PromiseWithResolvers<RequestListener>;
  private readonly server: Server;

  private constructor(server: Server, listener: PromiseWithResolvers<RequestListener>) {
    const { address, port }: AddressInfo = server.address() as AddressInfo;
    this.address = `http://${address}:${port}`;
    this.port = port;
    this.listener = listener;
    this.server = server;
  }

  /**
   * Takes a port of this computer. A request that comes now waits until the server is told what answers it.
   *
   * @param port - The port, or 0 to let the system choose a free one.
   * @throws {@link PortTakenError} if another program has the port.
   */
  static async listen(port: number, limits: RequestLimits = DEFAULT_LIMITS): Promise<NodeHttpServer> {
    const listener: PromiseWithResolvers<RequestListener> = Promise.withResolvers<RequestListener>();
    const server: Server = createServer({ ...limits }, (request: IncomingMessage, response: ServerResponse): void => {
      response.on("close", (): void => letGoOfIdleConnectionsAtTheEnd(server));
      void listener.promise.then((listen: RequestListener): Promise<void> => listen(request, response));
    });
    server.listen(port, THIS_COMPUTER);
    try {
      await once(server, "listening");
    } catch (error: unknown) {
      if (error instanceof Error && "code" in error && error.code === "EADDRINUSE") {
        throw new PortTakenError(port, error);
      }

      throw error;
    }

    return new NodeHttpServer(server, listener);
  }

  /** Lets an application answer the requests, those that are waiting included. */
  answerWith(application: Hono): void {
    // The adapter replaces the global Request and Response with its own, which the limit on a body needs: without that, a
    // request that does not tell the length of its body fails.
    this.listener.resolve(getRequestListener(application.fetch, { errorHandler: refuseUnreadable }));
  }

  /** Takes no new connection, lets open requests finish for some milliseconds, and cuts the rest. */
  async stop(grace: number): Promise<void> {
    const closed: Promise<unknown> = once(this.server, "close");
    this.server.close();
    const cut: NodeJS.Timeout = setTimeout((): void => this.server.closeAllConnections(), grace);
    await closed;
    clearTimeout(cut);
  }
}

/** A client can keep its connection open after the answer to the last request, which would hold up a stop. */
function letGoOfIdleConnectionsAtTheEnd(server: Server): void {
  if (!server.listening) {
    server.closeIdleConnections();
  }
}

/** Answers a request whose address the adapter cannot read, so that no application sees it. */
function refuseUnreadable(): Response {
  const answer = new Response(null, { status: 400 });
  secure(answer.headers);

  return answer;
}
