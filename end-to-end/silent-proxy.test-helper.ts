import { once } from "node:events";
import { AddressInfo, createServer, Server, Socket } from "node:net";

/**
 * A proxy that notes what is asked of it and answers nothing. Whatever is told to use it can reach no other computer, not
 * even to look up a name.
 */
export class SilentProxy {
  private readonly requests = new Set<string>();
  private listening: Promise<string> | null = null;
  // Does not keep the process going.
  private readonly server: Server = createServer((socket: Socket): void => this.hear(socket)).unref();

  /** The address of the proxy, which begins to listen when it is first asked for. */
  address(): Promise<string> {
    this.listening ??= this.listen();

    return this.listening;
  }

  /**
   * The first line of each request that came since the last time, such as `GET http://outside.invalid/ HTTP/1.1`. One that
   * is sent again and again, as a server does that gets no answer, is told once.
   */
  takeRequests(): string[] {
    const requests: string[] = [...this.requests];
    this.requests.clear();

    return requests;
  }

  private async listen(): Promise<string> {
    await once(this.server.listen(0, "127.0.0.1"), "listening");

    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  private hear(socket: Socket): void {
    socket.once("data", (data: Buffer): void => {
      this.requests.add(data.toString("latin1").split("\r\n", 1).join(""));
      socket.destroy();
    });
    // One that asks may give up before it has said anything, which is no matter of the test.
    socket.on("error", (): void => void socket.destroy());
  }
}
