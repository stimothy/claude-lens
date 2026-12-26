import { ApiError, NoAnswerError, ServerAnswers, ShownAnswer, useReadingState } from "../api";
import { Formats } from "../figures";
import { Connection, isCutOff, LiveUpdates, useConnection } from "../live";
import { ExcerptNotice } from "./excerpt-notice";
import styles from "./reading-notices.module.css";
import { UnfoldingNotice } from "./unfolding-notice";
import { WORDING } from "./wording";
import {
  AgentFileProblem,
  Excerpt,
  FileSetAside,
  FollowingProblem,
  NoticeFailure,
  ReadingFailure,
  ReadingState,
} from "@claude-lens/contract";

/** What the notices need from the page that shows figures. */
export interface ReadingNoticesProps {
  /** Answers how the reading goes. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
  /** Writes numbers and times. */
  formats: Formats;
  /** Whether to say what is wrong with files. That is about all sessions, so the page of a single one leaves it out. */
  withFiles: boolean;
}

interface PagesNotToldProps {
  failures: NoticeFailure;
  formats: Formats;
}

/**
 * Says how far the figures of a page can be trusted, as the reading of the transcripts goes. Nothing shows while it has
 * caught up, the folder of the transcripts is there and nothing is wrong.
 *
 * @throws The failure of the request if it is none of the server, so that the page for errors shows.
 */
export function ReadingNotices({ server, live, formats, withFiles }: ReadingNoticesProps): React.ReactElement {
  const connection: Connection = useConnection(live);
  const { answer, failure }: ShownAnswer<ReadingState> = useReadingState(server);
  if (failure !== null && !(failure instanceof ApiError)) {
    throw failure;
  }

  return (
    <>
      <div role="status" className={styles.state}>
        {!isCutOff(connection) && stateOf(answer, failure)}
      </div>
      {answer !== undefined && withFiles && (
        <>
          <ExcerptNotice
            excerpt={answer.filesSetAside}
            summary={WORDING.filesSetAside}
            textOf={(file: FileSetAside): string => textOfFile(file, formats)}
            formats={formats}
          />
          <ExcerptNotice
            excerpt={withoutHarmless(answer.problems)}
            summary={WORDING.problems}
            textOf={(problem: FollowingProblem): string => textOfProblem(problem, formats)}
            formats={formats}
          />
          <ExcerptNotice
            excerpt={answer.agentFileProblems}
            summary={WORDING.agentFileProblems}
            textOf={(problem: AgentFileProblem): string => textOfAgentFileProblem(problem, formats)}
            formats={formats}
          />
        </>
      )}
      {answer?.noticeFailure && <PagesNotTold failures={answer.noticeFailure} formats={formats} />}
    </>
  );
}

function PagesNotTold({ failures, formats }: PagesNotToldProps): React.ReactElement {
  const { failure, count }: NoticeFailure = failures;

  return (
    <UnfoldingNotice summary={WORDING.pagesNotTold(formats.count(count), count === 1)}>
      <ul>
        <li>{WORDING.lastFailure(textOfFailureWithTime(failure, formats))}</li>
      </ul>
      <p>{WORDING.countedSinceStart}</p>
    </UnfoldingNotice>
  );
}

function stateOf(answer: ReadingState | undefined, failure: ApiError | null): string | null {
  if (failure !== null) {
    // Without an answer, the page says so where it shows the figures.
    return failure instanceof NoAnswerError ? null : WORDING.notKnown;
  }
  if (answer === undefined) {
    return null;
  }

  // A reading that is paused or stopped looks for nothing meanwhile, so what it says of itself is what counts then.
  if (answer.transcriptsFolder === "missing" && (answer.activity === "following" || answer.activity === "reading")) {
    return WORDING.missingFolder;
  }
  const state: string | null = WORDING.activity[answer.activity];

  return answer.pausedBy === null ? state : `${state} ${WORDING.reason(textOfFailure(answer.pausedBy))}`;
}

function textOfFile({ sessionId, agentId, failure }: FileSetAside, formats: Formats): string {
  const names: string[] = [WORDING.session(sessionId), ...(agentId === null ? [] : [WORDING.agent(agentId)])];

  return `${names.join(", ")}: ${textOfFailureWithTime(failure, formats)}`;
}

function textOfProblem({ kind, code, sessionId, since }: FollowingProblem, formats: Formats): string {
  const known: string[] = [
    ...(sessionId === null ? [] : [WORDING.session(sessionId)]),
    ...(code === null ? [] : [code]),
    formats.moment(since),
  ];

  return `${WORDING.problem[kind]} ${known.join(", ")}`;
}

function textOfAgentFileProblem({ kind, name, files }: AgentFileProblem, formats: Formats): string {
  return `${WORDING.agentFileProblem[kind](name)}, ${WORDING.inFiles(formats.count(files), files === 1)}`;
}

function textOfFailureWithTime(failure: ReadingFailure, formats: Formats): string {
  return `${textOfFailure(failure)}, ${formats.moment(failure.time)}`;
}

function textOfFailure({ errorClass, code, message }: ReadingFailure): string {
  const name: string = code === null ? errorClass : `${errorClass} ${code}`;

  return message === null ? name : `${name}: ${message}`;
}

// Except on macOS, the server always finds changes only by looking, and says so without a code. That is no fault.
function withoutHarmless({ items, total }: Excerpt<FollowingProblem>): Excerpt<FollowingProblem> {
  const faults: FollowingProblem[] = items.filter(
    ({ kind, code }: FollowingProblem): boolean => kind !== "notWatched" || code !== null,
  );

  return { items: faults, total: total - (items.length - faults.length) };
}
