import { Connection, isCutOff } from "../live";
import { RunningState, SessionSummary } from "@claude-lens/contract";

/**
 * Whether a session runs now. What an older answer said of this moment is no longer known once a request has brought no
 * newer one, whatever the reason, or while no change reaches the page.
 *
 * @param session - The session as the last good answer told of it.
 * @param failure - Why the last request brought no answer, or `null` if it did.
 * @param connection - How the page stands to the server.
 */
export function runningNow(session: SessionSummary, failure: Error | null, connection: Connection): RunningState {
  return failure !== null || isCutOff(connection) ? "unknown" : session.running;
}
