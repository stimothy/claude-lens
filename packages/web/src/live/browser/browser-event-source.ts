import { EventSourceListener, EventSourcePort } from "../sharing/event-source";
import { LiveEvents } from "@claude-lens/contract";

const EVENTS = "/api/events";
// An object, so that the type check finds an event of the contract that is missing here.
const KINDS: { [Kind in keyof LiveEvents]: Kind } = { sessions: "sessions", reading: "reading", running: "running" };

/** Listens to the server that the page came from, with the `EventSource` of the browser. */
export class BrowserEventSource implements EventSourcePort {
  /** @inheritDoc */
  open({ onOpen, onLoss, onEvent }: EventSourceListener): () => void {
    const source = new EventSource(EVENTS);
    source.addEventListener("open", onOpen);
    // The browser connects again by itself after a stream has ended, but not after a refusal, such as the status 503.
    source.addEventListener("error", (): void => onLoss(source.readyState === EventSource.CLOSED));
    for (const kind of Object.values(KINDS)) {
      source.addEventListener(kind, ({ data }: MessageEvent<unknown>): void => onEvent(kind, String(data)));
    }

    return (): void => source.close();
  }
}
