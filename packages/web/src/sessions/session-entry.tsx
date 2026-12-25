import { Link } from "react-router";

import { Formats } from "../figures";
import styles from "./list-of-sessions.module.css";
import { addressOfSession } from "./places";
import { WORDING } from "./wording";
import { RunningState, SessionModel, SessionSummary } from "@claude-lens/contract";

/** What an entry needs from the list. */
export interface SessionEntryProps {
  /** The session as the server told of it. */
  session: SessionSummary;
  /** Whether it runs, as far as the page still knows. */
  running: RunningState;
  /** Writes the figures and the times. */
  formats: Formats;
}

interface RunningMarkProps {
  running: RunningState;
}

interface FactProps {
  name: string;
  children: React.ReactNode;
}

interface MomentProps {
  moment: string | null;
  formats: Formats;
}

/** One session in the list. This is the one place that decides on what an entry shows and in which order. */
export function SessionEntry({ session, running, formats }: SessionEntryProps): React.ReactElement {
  return (
    <li className={styles.entry}>
      <div className={styles.head}>
        <Link to={addressOfSession(session.id)} className={styles.title}>
          {titleOf(session)}
        </Link>
        <RunningMark running={running} />
      </div>
      <p className={styles.project}>{session.project ?? WORDING.unknownProject}</p>
      <dl className={styles.facts}>
        <Fact name={WORDING.cost}>{costOf(session, formats)}</Fact>
        <Fact name={WORDING.bite}>{biteOf(session, formats)}</Fact>
        <Fact name={WORDING.models}>
          <span className={styles.models}>{modelsOf(session)}</span>
        </Fact>
        <Fact name={WORDING.started}>
          <Moment moment={session.startedAt} formats={formats} />
        </Fact>
        <Fact name={WORDING.lastActive}>
          <Moment moment={session.lastActiveAt} formats={formats} />
        </Fact>
      </dl>
      {doubtsOf(session, formats).map((doubt: string): React.ReactElement => (
        <p key={doubt} className={styles.doubt}>
          {doubt}
        </p>
      ))}
    </li>
  );
}

function RunningMark({ running }: RunningMarkProps): React.ReactElement | null {
  switch (running) {
    case "running":
      return (
        <span className={styles.running}>
          <span aria-hidden="true">●</span> {WORDING.running}
        </span>
      );
    case "unknown":
      return <span className={styles.perhapsRunning}>{WORDING.perhapsRunning}</span>;
    case "notRunning":
      return null;
  }
}

function Fact({ name, children }: FactProps): React.ReactElement {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Moment({ moment, formats }: MomentProps): React.ReactElement {
  return moment === null ? <>{WORDING.unknown}</> : <time dateTime={moment}>{formats.moment(moment)}</time>;
}

// Neither Claude Code nor the server holds a title of nothing but spaces back, and a link needs a text.
function titleOf({ id, title }: SessionSummary): string {
  return title === null || title.trim() === "" ? WORDING.untitled(id) : title;
}

// The IDs of one model with and without a date have the same name.
function modelsOf({ models }: SessionSummary): string {
  const names = new Set(models.map(({ id, name }: SessionModel): string => name ?? id));

  return names.size === 0 ? WORDING.noModels : [...names].join(", ");
}

function costOf(session: SessionSummary, formats: Formats): string {
  const { costInDollars, webSearches }: SessionSummary["usage"] = session.usage;
  if (hasNoPriceAtAll(session)) {
    return WORDING.unknown;
  }

  // The charge for a web search comes without tokens, so the server leaves it out of the cost, but the BITE is whole.
  return isLeastFigure(session) || webSearches > 0
    ? WORDING.atLeast(formats.dollarsRoundedDown(costInDollars))
    : formats.dollars(costInDollars);
}

function biteOf(session: SessionSummary, formats: Formats): string {
  const { bite }: SessionSummary["usage"] = session.usage;
  if (hasNoPriceAtAll(session)) {
    return WORDING.unknown;
  }

  return isLeastFigure(session) ? WORDING.atLeast(formats.shortRoundedDown(bite)) : formats.short(bite);
}

function doubtsOf(session: SessionSummary, formats: Formats): string[] {
  const { callsWithoutPrice, callsInDoubt, webSearches }: SessionSummary["usage"] = session.usage;
  const doubts: string[] = [];

  if (session.isIncomplete) {
    doubts.push(WORDING.incomplete);
  }
  if (callsWithoutPrice > 0) {
    const sayWithoutPrice: typeof WORDING.someWithoutPrice = hasNoPriceAtAll(session)
      ? WORDING.allWithoutPrice
      : WORDING.someWithoutPrice;
    doubts.push(sayWithoutPrice(formats.count(callsWithoutPrice), callsWithoutPrice === 1));
  }
  if (callsInDoubt > 0) {
    doubts.push(WORDING.notUnderstood(formats.count(callsInDoubt), callsInDoubt === 1));
  }
  if (webSearches > 0) {
    doubts.push(WORDING.searchesNotInCost(formats.count(webSearches), webSearches === 1));
  }

  return doubts;
}

function hasNoPriceAtAll({ calls, usage }: SessionSummary): boolean {
  return calls > 0 && usage.callsWithoutPrice === calls;
}

function isLeastFigure({ usage, isIncomplete }: SessionSummary): boolean {
  return isIncomplete || usage.callsWithoutPrice > 0 || usage.callsInDoubt > 0;
}
