import { ErrorReport } from "../../disclosure";
import { HistoryUnavailableError } from "../history-unavailable-error";

/**
 * Knows whether the history can be read at the moment, so that the log tells of an outage once and not at every request
 * of every page. All routes that read the history share one of it.
 */
export class HistoryOutage {
  private readonly report: ErrorReport;
  /** The code of the outage that lasts, or `null` when the history answered the last time. */
  private code: string | null = null;

  /** Takes what writes an error to the log. */
  constructor(report: ErrorReport) {
    this.report = report;
  }

  /** Notes that the history could not be read, and writes it down when that is new or has another cause than before. */
  noteFailure(error: HistoryUnavailableError): void {
    if (this.code !== error.code) {
      this.code = error.code;
      this.report(error);
    }
  }

  /** Notes that the history has answered, so that the next failure is news again. */
  noteAnswer(): void {
    this.code = null;
  }
}
