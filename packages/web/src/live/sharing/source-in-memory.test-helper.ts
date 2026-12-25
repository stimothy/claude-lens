import { EventSourceListener, EventSourcePort } from "./event-source";

/** Stands in for the stream of the server. The test says what a page hears of it. */
export class SourceInMemory implements EventSourcePort {
  /** Who hears the stream that is open, or `null` while none is. */
  listener: EventSourceListener | null = null;

  /** Keeps the listener until the stream is closed. */
  open(listener: EventSourceListener): () => void {
    this.listener = listener;

    return (): void => {
      this.listener = null;
    };
  }
}
