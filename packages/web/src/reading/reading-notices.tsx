import { ApiError, NoAnswerError, ServerAnswers, ShownAnswer, useReadingState } from "../api";
import { Formats } from "../figures";
import { Connection, isCutOff, LiveUpdates, useConnection } from "../live";
import { Panel } from "../look";
import { ExcerptNotice } from "./excerpt-notice";
import styles from "./reading-notices.module.css";
import { standingOf } from "./standing-of-reading";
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

interface FilesOfReading {
  setAside: Excerpt<FileSetAside>;
  problems: Excerpt<FollowingProblem>;
  agentFiles: Excerpt<AgentFileProblem>;
}

interface PagesNotToldProps {
  failures: NoticeFailure;
  formats: Formats;
}

/**
 * Says how far the figures of a page can be trusted, as the reading of the transcripts goes, in a panel of its own. Nothing
 * shows while it has caught up, the folder of the transcripts is there and nothing is wrong. The {@link ReadingLine} at the
 * bottom of every page always says it in short.
 *
 * @throws The failure of the request if it is none of the server, so that the page for errors shows.
 */
export function ReadingNotices({ server, live, formats, withFiles }: ReadingNoticesProps): React.ReactElement {
  const connection: Connection = useConnection(live);
  const shown: ShownAnswer<ReadingState> = useReadingState(server);
  const { answer, failure }: ShownAnswer<ReadingState> = shown;
  if (failure !== null && !(failure instanceof ApiError)) {
    throw failure;
  }

  const sentence: string | null = sentenceFor(shown, connection);
  const files: FilesOfReading | null = answer !== undefined && withFiles ? problemsWithFiles(answer) : null;
  const pagesNotTold: NoticeFailure | null = answer?.noticeFailure ?? null;
  const isEmpty: boolean = sentence === null && files === null && pagesNotTold === null;

  return (
    <Panel title={WORDING.title} isEmpty={isEmpty}>
      <div role="status" className={styles.state}>
        {sentence}
      </div>
      {files !== null && (
        <>
          <ExcerptNotice
            excerpt={files.setAside}
            summary={WORDING.filesSetAside}
            textOf={(file: FileSetAside): string => textOfFile(file, formats)}
            formats={formats}
          />
          <ExcerptNotice
            excerpt={files.problems}
            summary={WORDING.problems}
            textOf={(problem: FollowingProblem): string => textOfProblem(problem, formats)}
            formats={formats}
          />
          <ExcerptNotice
            excerpt={files.agentFiles}
            summary={WORDING.agentFileProblems}
            textOf={(problem: AgentFileProblem): string => textOfAgentFileProblem(problem, formats)}
            formats={formats}
          />
        </>
      )}
      {pagesNotTold !== null && <PagesNotTold failures={pagesNotTold} formats={formats} />}
    </Panel>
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

// What the page says of the reading in full, or null where that needs no word or something else says it already.
function sentenceFor(shown: ShownAnswer<ReadingState>, connection: Connection): string | null {
  const { answer, failure }: ShownAnswer<ReadingState> = shown;
  const isStillAwaited: boolean = failure === null && answer === undefined;
  // The notice below the bar says that the page is cut off, and the page says where it shows the figures that it got none.
  if (isCutOff(connection) || failure instanceof NoAnswerError || isStillAwaited) {
    return null;
  }
  const sentence: string | null = WORDING.standing[standingOf(shown, connection)];

  return failure === null && answer?.pausedBy
    ? `${sentence} ${WORDING.reason(textOfFailure(answer.pausedBy))}`
    : sentence;
}

// Everything that is wrong with files, or null when nothing is.
function problemsWithFiles({ filesSetAside, problems, agentFileProblems }: ReadingState): FilesOfReading | null {
  const files: FilesOfReading = {
    setAside: filesSetAside,
    problems: withoutHarmless(problems),
    agentFiles: agentFileProblems,
  };

  return Object.values(files).some(({ total }: Excerpt<unknown>): boolean => total > 0) ? files : null;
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
