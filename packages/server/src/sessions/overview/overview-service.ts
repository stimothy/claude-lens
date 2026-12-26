import { ModelCatalog, promptTokens } from "../../pricing";
import { FiguresService, SeriesRequest } from "../figures/figures-service";
import { RecordedCall } from "../figures/ledger/recorded-call";
import { modelOf, SessionFigures } from "../figures/usage-counter";
import { cursorOf, ListPosition } from "./list-position";
import { OriginalFacts, OverviewRepository, SessionExtent, SessionFacts, SessionTitles } from "./overview-repository";
import { projectFolder } from "./project-folder";
import { RunningSessions, RunningSessionsReading } from "./running-sessions";
import {
  OriginalSession,
  RunningState,
  SessionContext,
  SessionDetails,
  SessionList,
  SessionSeries,
  SessionSummary,
} from "@claude-lens/contract";

/** What the service puts its answers together from. */
export interface OverviewSources {
  /** What the history says about sessions as a whole. */
  history: OverviewRepository;
  /** What their calls have used. */
  figures: FiguresService;
  /** Which of them run now. */
  running: RunningSessions;
  /** The names of the models. */
  catalog: ModelCatalog;
  /** Finds the sessions with rows that the history is known to lack. */
  incompleteSessions: () => ReadonlySet<string>;
}

/** What changes without anything being saved, so that nothing of it is ever remembered with the figures. */
interface CurrentState {
  running: RunningSessionsReading;
  incomplete: ReadonlySet<string>;
}

/** Tells the pages about the sessions in the history. It changes nothing. */
export class OverviewService {
  private readonly sources: OverviewSources;

  /** Takes where the answers come from. */
  constructor(sources: OverviewSources) {
    this.sources = sources;
  }

  /**
   * Lists the sessions that follow a place in the list, or those at its start, the one that was active last first.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  async list(position: ListPosition | null, limit: number, signal: AbortSignal): Promise<SessionList> {
    // One more than asked for tells whether anything follows.
    const facts: SessionFacts[] = this.sources.history.listAfter(position, limit + 1);
    const now: CurrentState = await this.currentState();
    const sessions: SessionSummary[] = [];
    for (const session of facts.slice(0, limit)) {
      sessions.push(summaryOf(session, await this.sources.figures.sumsOf(session.sessionId, signal), now));
    }
    const last: SessionFacts | undefined = facts[limit - 1];

    return { sessions, next: facts.length > limit && last !== undefined ? cursorOf(placeOf(last)) : null };
  }

  /**
   * Tells everything about one session as a whole, or gives `null` if the history does not have it.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  async details(sessionId: string, signal: AbortSignal): Promise<SessionDetails | null> {
    const session: SessionFacts | null = this.sources.history.find(sessionId);
    if (session === null) {
      return null;
    }
    const now: CurrentState = await this.currentState();
    const figures: SessionFigures = await this.sources.figures.sumsOf(sessionId, signal);
    const { agents, lastMainCall, rowsNotUnderstood, original }: SessionExtent = this.sources.history.extentOf(
      session.sessionKey,
    );

    return {
      ...summaryOf(session, figures, now),
      agents,
      context: lastMainCall === null ? null : this.contextAt(lastMainCall),
      missingPrices: figures.missingPrices,
      rowsNotUnderstood,
      branchedFrom: original === null ? null : originalSessionOf(original),
    };
  }

  /**
   * Gathers the calls of a session into buckets of time, or gives `null` if the history does not have the session.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  async series(sessionId: string, request: SeriesRequest, signal: AbortSignal): Promise<SessionSeries | null> {
    return this.sources.history.find(sessionId) === null
      ? null
      : this.sources.figures.seriesOf(sessionId, request, signal);
  }

  private async currentState(): Promise<CurrentState> {
    return { running: await this.sources.running.now(), incomplete: this.sources.incompleteSessions() };
  }

  private contextAt({ time, model, tokens }: RecordedCall): SessionContext {
    return {
      answeredAt: time.toISOString(),
      model: modelOf(model, this.sources.catalog),
      promptTokens: promptTokens(tokens),
      tokens,
    };
  }
}

function summaryOf(
  session: SessionFacts,
  { calls, models, usage }: SessionFigures,
  { running, incomplete }: CurrentState,
): SessionSummary {
  return {
    id: session.sessionId,
    title: titleIn(session),
    project: projectFolder(session.folderBeforeWorktree, session.startFolder),
    startedAt: session.startedAt?.toISOString() ?? null,
    lastActiveAt: session.lastActiveAt?.toISOString() ?? null,
    running: runningStateOf(session.sessionId, running),
    models,
    calls,
    usage,
    isIncomplete: incomplete.has(session.sessionId),
  };
}

function originalSessionOf(original: OriginalFacts): OriginalSession {
  return { id: original.sessionId, title: titleIn(original), isInHistory: original.isInHistory };
}

function titleIn({ customTitle, generatedTitle }: SessionTitles): string | null {
  return customTitle ?? generatedTitle;
}

function runningStateOf(sessionId: string, { sessionIds, isComplete }: RunningSessionsReading): RunningState {
  if (sessionIds.has(sessionId)) {
    return "running";
  }

  return isComplete ? "notRunning" : "unknown";
}

function placeOf({ lastActiveAt, sessionKey }: SessionFacts): ListPosition {
  return { time: lastActiveAt?.getTime() ?? null, sessionKey };
}
