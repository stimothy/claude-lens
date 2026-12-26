import { Api, SeriesQuestion, SessionListPlace } from "./api";
import { RequestsInMemory } from "./requests-in-memory.test-helper";
import {
  ReadingState,
  SessionDetails,
  SessionList,
  SessionSeries,
  SettingsOverview,
  StopAnswer,
} from "@claude-lens/contract";

/** Stands in for the server. It is itself the requests for the list, which most tests are about, and holds the others. */
export class ApiInMemory extends RequestsInMemory<SessionListPlace, SessionList> implements Api {
  /** The requests for a session, each by its ID. */
  readonly details = new RequestsInMemory<string, SessionDetails | null>();
  /** The requests for a session over time. A test that is not about them can leave them without an answer. */
  readonly seriesRequests = new RequestsInMemory<SeriesQuestion, SessionSeries | null>();
  /** The requests for the state of the reading. A page that shows none of it can leave them without an answer. */
  readonly readings = new RequestsInMemory<undefined, ReadingState>();
  /** The requests for the settings. */
  readonly settingsRequests = new RequestsInMemory<undefined, SettingsOverview>();
  /** The wishes to stop the server. */
  readonly stops = new RequestsInMemory<undefined, StopAnswer>();

  /** Keeps the request until it is answered. */
  sessions(place: SessionListPlace): Promise<SessionList> {
    return this.ask(place);
  }

  /** Keeps the request until it is answered. */
  session(id: string): Promise<SessionDetails | null> {
    return this.details.ask(id);
  }

  /** Keeps the request until it is answered. */
  series(question: SeriesQuestion): Promise<SessionSeries | null> {
    return this.seriesRequests.ask(question);
  }

  /** Keeps the request until it is answered. */
  reading(): Promise<ReadingState> {
    return this.readings.ask(undefined);
  }

  /** Keeps the request until it is answered. */
  settings(): Promise<SettingsOverview> {
    return this.settingsRequests.ask(undefined);
  }

  /** Keeps the wish until it is answered. */
  stop(): Promise<StopAnswer> {
    return this.stops.ask(undefined);
  }
}
