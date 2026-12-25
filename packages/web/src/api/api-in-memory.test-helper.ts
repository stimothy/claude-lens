import { Api, SessionListPlace } from "./api";
import { RequestsInMemory } from "./requests-in-memory.test-helper";
import { ReadingState, SessionList, StopAnswer } from "@claude-lens/contract";

/** Stands in for the server. It is itself the requests for the list, which most tests are about, and holds the others. */
export class ApiInMemory extends RequestsInMemory<SessionListPlace, SessionList> implements Api {
  /** The requests for the state of the reading. A page that shows none of it can leave them without an answer. */
  readonly readings = new RequestsInMemory<undefined, ReadingState>();
  /** The wishes to stop the server. */
  readonly stops = new RequestsInMemory<undefined, StopAnswer>();

  /** Keeps the request until it is answered. */
  sessions(place: SessionListPlace): Promise<SessionList> {
    return this.ask(place);
  }

  /** Keeps the request until it is answered. */
  reading(): Promise<ReadingState> {
    return this.readings.ask(undefined);
  }

  /** Keeps the wish until it is answered. */
  stop(): Promise<StopAnswer> {
    return this.stops.ask(undefined);
  }
}
