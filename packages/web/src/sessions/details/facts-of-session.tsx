import { Link } from "react-router";

import { CountedCallsLink, Formats } from "../../figures";
import { addressOfSession, hasOwnAddress } from "../places";
import { Doubts, Fact, Facts, Figure, Moment, TextFact } from "../session-facts";
import { biteOf, costOf, doubtsOf, modelsOf, projectOf, titleOf } from "../session-figures";
import { WORDING } from "../wording";
import { OriginalSession, SessionDetails } from "@claude-lens/contract";

/** What the facts need from the page. */
export interface FactsOfSessionProps {
  /** The session as the server told of it. */
  session: SessionDetails;
  /** Writes the figures and the times. */
  formats: Formats;
}

interface OriginalOfBranchProps {
  original: OriginalSession;
}

/** What is known of a session. This is the one place that decides on what its page shows of it and in which order. */
export function FactsOfSession({ session, formats }: FactsOfSessionProps): React.ReactElement {
  return (
    <>
      <Facts>
        <Fact name={WORDING.cost} isMain>
          <Figure figure={costOf(session, formats)} />
        </Fact>
        <Fact name={WORDING.bite} isMain>
          <Figure figure={biteOf(session, formats)} />
        </Fact>
        <Fact name={WORDING.contextAtLastCall}>{contextOf(session, formats)}</Fact>
        <Fact name={WORDING.calls}>{formats.count(session.calls)}</Fact>
        <Fact name={WORDING.agents}>{formats.count(session.agents)}</Fact>
        <Fact name={WORDING.started}>
          <Moment moment={session.startedAt} formats={formats} />
        </Fact>
        <Fact name={WORDING.lastActive}>
          <Moment moment={session.lastActiveAt} formats={formats} />
        </Fact>
        <Fact name={WORDING.startToLastActivity}>{durationOf(session, formats)}</Fact>
        <TextFact name={WORDING.models}>{modelsOf(session)}</TextFact>
        <TextFact name={WORDING.project}>{projectOf(session)}</TextFact>
        <TextFact name={WORDING.sessionId}>{session.id}</TextFact>
        {session.branchedFrom !== null && <OriginalOfBranch original={session.branchedFrom} />}
      </Facts>
      <Doubts doubts={[...doubtsOf(session, formats, session.missingPrices), ...missingRowsOf(session, formats)]} />
    </>
  );
}

/**
 * The session that this one was branched from. Whoever does not know of the branch would miss the calls that it copied, so
 * a sentence says that they do not count here.
 */
function OriginalOfBranch({ original }: OriginalOfBranchProps): React.ReactElement {
  return (
    <TextFact
      name={WORDING.branchedFrom}
      note={
        <>
          {WORDING.onlyOwnCalls} <CountedCallsLink />
        </>
      }
    >
      {original.isInHistory ? <NameOfOriginal original={original} /> : original.id}
    </TextFact>
  );
}

function NameOfOriginal({ original }: OriginalOfBranchProps): React.ReactNode {
  const name: string = titleOf(original);

  return hasOwnAddress(original.id) ? <Link to={addressOfSession(original.id)}>{name}</Link> : name;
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
