import { LiveEvents } from "@claude-lens/contract";

/** What hears a stream. */
export interface EventSourceListener {
  /** Hears that the stream is open, also each time that the source has opened it again by itself. */
  onOpen: () => void;
  /** Hears that the stream is lost, and whether the source has given up opening it again. */
  onLoss: (hasGivenUp: boolean) => void;
  /** Hears an event with its data as the server sent them. */
  onEvent: (kind: keyof LiveEvents, data: string) => void;
}

/** The port to the stream of events of the server. */
export interface EventSourcePort {
  /**
   * Opens a stream.
   *
   * @returns What closes it for good. Nothing is heard of it after that.
   */
  open: (listener: EventSourceListener) => () => void;
}
