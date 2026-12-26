import { Formats, MeaningLink } from "../../figures";
import { Doubts, Fact, Facts, Figure, Moment, TextFact } from "../session-facts";
import { biteOf, costOf, doubtsOf, modelsOf, projectOf } from "../session-figures";
import { RunningMark } from "../session-marks";
import { WORDING } from "../wording";
import { RunningState, SessionDetails } from "@claude-lens/contract";

/** What the facts need from the page. */
export interface FactsOfSessionProps {
  /** The session as the server told of it. */
  session: SessionDetails;
  /** Whether it runs, as far as the page still knows. */
  running: RunningState;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** What is known of a session. This is the one place that decides on what its page shows of it and in which order. */
export function FactsOfSession({ session, running, formats }: FactsOfSessionProps): React.ReactElement {
  return (
    <>
      <RunningMark running={running} />
      <Facts>
        <TextFact name={WORDING.project} isWide>
          {projectOf(session)}
        </TextFact>
        <TextFact name={WORDING.sessionId} isWide>
          {session.id}
        </TextFact>
        <Fact name={WORDING.cost}>
          <Figure figure={costOf(session, formats)} />
        </Fact>
        <Fact name={WORDING.bite}>
          <Figure figure={biteOf(session, formats)} />
        </Fact>
        <Fact name={WORDING.contextAtLastCall}>{contextOf(session, formats)}</Fact>
        <Fact name={WORDING.started}>
          <Moment moment={session.startedAt} formats={formats} />
        </Fact>
        <Fact name={WORDING.lastActive}>
          <Moment moment={session.lastActiveAt} formats={formats} />
        </Fact>
        <Fact name={WORDING.startToLastActivity}>{durationOf(session, formats)}</Fact>
        <TextFact name={WORDING.models}>{modelsOf(session)}</TextFact>
        <Fact name={WORDING.calls}>{formats.count(session.calls)}</Fact>
        <Fact name={WORDING.agents}>{formats.count(session.agents)}</Fact>
      </Facts>
      <Doubts doubts={[...doubtsOf(session, formats, session.missingPrices), ...missingRowsOf(session, formats)]} />
      <p>
        <MeaningLink />
      </p>
    </>
  );
}

function contextOf({ context }: SessionDetails, formats: Formats): string {
  return context === null
    ? WORDING.noneYet
    : WORDING.tokensInContext(formats.count(context.promptTokens), context.promptTokens === 1);
}

// The start can be missing although the last activity is known, and then nobody knows how long the session took.
function durationOf({ startedAt, lastActiveAt }: SessionDetails, formats: Formats): string {
  return startedAt === null || lastActiveAt === null
    ? WORDING.unknown
    : formats.duration(Date.parse(lastActiveAt) - Date.parse(startedAt));
}

// The list does not get this count, so the figures do not say "at least" because of it: a session would otherwise say one
// thing in the list and another on its page.
function missingRowsOf({ rowsNotUnderstood }: SessionDetails, formats: Formats): string[] {
  return rowsNotUnderstood > 0
    ? [WORDING.rowsNotUnderstood(formats.count(rowsNotUnderstood), rowsNotUnderstood === 1)]
    : [];
}
