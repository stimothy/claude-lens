import { PageChannel } from "../sharing/page-channel";
import { PageMessage } from "../sharing/page-message";

/** Reaches the other pages with the `BroadcastChannel` of the browser. */
export class BrowserPageChannel implements PageChannel {
  private readonly channel: BroadcastChannel;

  /** Joins the pages that use the same name. */
  constructor(name: string) {
    this.channel = new BroadcastChannel(name);
  }

  /** Joins the pages that use the same name, or gives `null` if the browser has no such channel or refuses it to the page. */
  static join(name: string): BrowserPageChannel | null {
    if (!("BroadcastChannel" in globalThis)) {
      return null;
    }
    try {
      return new BrowserPageChannel(name);
    } catch {
      return null;
    }
  }

  /** @inheritDoc */
  post(message: PageMessage): void {
    this.channel.postMessage(message);
  }

  /** @inheritDoc */
  listen(hear: (message: unknown) => void): void {
    this.channel.addEventListener("message", ({ data }: MessageEvent<unknown>): void => hear(data));
  }
}
