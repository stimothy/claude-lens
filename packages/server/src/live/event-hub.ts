import { ErrorReport } from "../disclosure";
import { RunningSessions } from "../sessions";
import { Clock } from "../transcripts";
import { EventStream } from "./event-stream";
import { Change } from "./pending-changes";
import { RunningWatch } from "./running-watch";
import { ErrorCode } from "@claude-lens/contract";

const MOST_STREAMS = 100;

/** What the start-up code connects the hub to. */
export interface EventHubConnections {
  /** Tells the time. */
  clock: Pick<Clock, "after">;
  /** Tells which sessions run now. */
  running: RunningSessions;
  /** Hears of a mistake in the code of a stream. */
  report: ErrorReport;
}

/** Why a page gets no stream. */
export type StreamRefusal = Extract<ErrorCode, "stopping" | "too-many-streams">;

/**
 * Tells every page that listens what has changed. It keeps no past events: a page asks for what it shows whenever its
 * stream opens, so it misses nothing.
 */
export class EventHub {
  private readonly connections: EventHubConnections;
  private readonly streams = new Set<EventStream>();
  /** Tells the routes which sessions run now. A page that they tell something soon outdated hears of it here. */
  readonly running: RunningSessions;
  private readonly runningWatch: RunningWatch;
  private isClosed = false;

  /** Connects the hub, which does nothing until a page listens. */
  constructor(connections: EventHubConnections) {
    this.connections = connections;
    this.runningWatch = new RunningWatch({
      ...connections,
      onChange: (): void => this.tell({ kind: "running" }),
    });
    this.running = this.runningWatch;
  }

  /**
   * Opens a stream for a page, which ends when the page leaves, or says why there is none.
   *
   * The stream hears of every change from the moment of this call on. It is handed out only after a look at which sessions
   * run, because what the page is told afterwards through {@link EventHub.running} is compared with that look.
   */
  async open(page: AbortSignal): Promise<ReadableStream<Uint8Array> | StreamRefusal> {
    if (this.isClosed) {
      return "stopping";
    }
    if (this.streams.size >= MOST_STREAMS) {
      return "too-many-streams";
    }

    const stream = new EventStream({
      ...this.connections,
      onEnd: (): void => this.forget(stream),
    });
    this.streams.add(stream);
    page.addEventListener("abort", (): void => stream.close(), { once: true });
    if (page.aborted) {
      stream.close();
    } else {
      await this.runningWatch.look();
    }

    return stream.body;
  }

  /** Tells every page that something changed for these sessions. */
  tellOfSessions(sessionIds: readonly string[]): void {
    this.tell({ kind: "sessions", sessionIds });
  }

  /** Tells every page that the state of the reading changed. */
  tellOfReading(): void {
    this.tell({ kind: "reading" });
  }

  /** Ends every stream and opens no other one. */
  close(): void {
    this.isClosed = true;
    for (const stream of [...this.streams]) {
      stream.close();
    }
  }

  private tell(change: Change): void {
    for (const stream of [...this.streams]) {
      stream.tell(change);
    }
  }

  private forget(stream: EventStream): void {
    this.streams.delete(stream);
    if (this.streams.size === 0) {
      this.runningWatch.stop();
    }
  }
}
