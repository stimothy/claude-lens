import { ErrorReport } from "../disclosure";
import { Clock } from "../transcripts";
import { Change, PendingChanges } from "./pending-changes";

const GATHERING_TIME_IN_MILLISECONDS = 1000;

/** What a stream needs from the one that keeps it. */
export interface EventStreamConnections {
  /** Tells when the gathering is over. */
  clock: Pick<Clock, "after">;
  /** Hears of a mistake in the code of the stream, which ends the stream. */
  report: ErrorReport;
  /** Hears once that the stream has ended, whoever ended it. */
  onEnd: () => void;
}

/**
 * What one page listens to. The first change goes out at once, and what follows within a second goes out together.
 *
 * It keeps one set of what is pending and no queue, and hands it over only when the page takes it, so a page that does
 * not read costs no more than one that does. The source never fails: whoever sends the stream would write such an error
 * to the console and cut the connection.
 */
export class EventStream {
  /** What is sent to the page. */
  readonly body: ReadableStream<Uint8Array>;
  private readonly connections: EventStreamConnections;
  private readonly encoder = new TextEncoder();
  private readonly pending = new PendingChanges();
  private source: ReadableStreamDefaultController<Uint8Array> | null = null;
  private cancelGathering: (() => void) | null = null;
  private hasEnded = false;

  /** Opens the stream, which says nothing until something changes. */
  constructor(connections: EventStreamConnections) {
    this.connections = connections;
    this.body = new ReadableStream<Uint8Array>({
      start: (source: ReadableStreamDefaultController<Uint8Array>): void => {
        this.source = source;
      },
      pull: (): void => this.sendUnlessGathering(),
      cancel: (): void => this.end(),
    });
  }

  /** Tells the page of a change, now or with the next ones. */
  tell(change: Change): void {
    this.pending.add(change);
    this.sendUnlessGathering();
  }

  /** Ends the stream. The page then connects again by itself, as it does after any other end. */
  close(): void {
    if (this.hasEnded) {
      return;
    }
    this.end();
    try {
      this.source?.close();
    } catch (error: unknown) {
      this.connections.report(error);
    }
  }

  private sendUnlessGathering(): void {
    if (this.hasEnded || this.cancelGathering !== null || this.pending.isEmpty) {
      return;
    }
    try {
      this.send();
    } catch (error: unknown) {
      this.connections.report(error);
      this.close();
    }
  }

  private send(): void {
    // The page has not taken the last events yet. The stream asks for more once it has.
    if (this.source === null || (this.source.desiredSize ?? 0) <= 0) {
      return;
    }
    this.source.enqueue(this.encoder.encode(this.pending.take()));
    this.cancelGathering = this.connections.clock.after(GATHERING_TIME_IN_MILLISECONDS, (): void => {
      this.cancelGathering = null;
      this.sendUnlessGathering();
    });
  }

  private end(): void {
    if (!this.hasEnded) {
      this.hasEnded = true;
      this.cancelGathering?.();
      this.connections.onEnd();
    }
  }
}
