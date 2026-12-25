const TRANSCRIPT_ENDING = ".jsonl";
const AGENT_FILE_ENDING = ".meta.json";
const AGENT_PREFIX = "agent-";
const AGENTS_FOLDER = "subagents";

/** The transcript of a main conversation or of an agent. */
export interface TranscriptFile {
  /** Where the transcript lies, relative to the folder of all projects and with `/` between the folders. */
  path: string;
  /** The session that the transcript belongs to. */
  sessionId: string;
  /** The agent that the transcript belongs to, or `null` for the main conversation. */
  agentId: string | null;
}

/** A transcript that is never that of the main conversation. */
export interface AgentTranscriptFile extends TranscriptFile {
  /** The agent that the transcript belongs to. */
  agentId: string;
}

/** A transcript that is followed. */
export interface FollowedTranscript {
  /** Tells it from the small file that describes an agent. */
  kind: "transcript";
  /** Where the file lies, written like {@link TranscriptFile.path}. */
  path: string;
  /** The transcript that the file is. */
  transcript: TranscriptFile;
}

/** The small file that describes an agent. */
export interface FollowedAgentFile {
  /** Tells it from a transcript. */
  kind: "agentFile";
  /** Where the file lies, written like {@link TranscriptFile.path}. */
  path: string;
  /** The transcript of the agent that the file describes. It may not be there yet. */
  transcript: AgentTranscriptFile;
}

/** A file that is followed, told by its place and its name. */
export type FollowedFile = FollowedAgentFile | FollowedTranscript;

/**
 * Tells what a file is, from its path relative to the folder of all projects, or `null` if it is not followed.
 *
 * The main conversation of a session lies at `<project>/<session>.jsonl`. Its agents lie at any depth below
 * `<project>/<session>/subagents/`, each as `agent-<agent>.jsonl` with `agent-<agent>.meta.json` beside it.
 */
export function followedFileAt(path: string): FollowedFile | null {
  const segments: string[] = path.split("/");
  const [, session = "", folder]: (string | undefined)[] = segments;
  if (segments.length === 2) {
    // An agent has no place here, and the path does not tell its session.
    const sessionId: string | null = session.startsWith(AGENT_PREFIX) ? null : nameWithout(TRANSCRIPT_ENDING, session);

    return sessionId === null ? null : { kind: "transcript", path, transcript: { path, sessionId, agentId: null } };
  }

  const name: string = segments.at(-1) ?? "";
  if (folder !== AGENTS_FOLDER || !name.startsWith(AGENT_PREFIX)) {
    return null;
  }

  const agentName: string = name.slice(AGENT_PREFIX.length);
  const transcriptOf: string | null = nameWithout(TRANSCRIPT_ENDING, agentName);
  if (transcriptOf !== null) {
    return { kind: "transcript", path, transcript: { path, sessionId: session, agentId: transcriptOf } };
  }
  const describedAgent: string | null = nameWithout(AGENT_FILE_ENDING, agentName);
  if (describedAgent !== null) {
    const transcriptPath: string = path.slice(0, -AGENT_FILE_ENDING.length) + TRANSCRIPT_ENDING;

    return {
      kind: "agentFile",
      path,
      transcript: { path: transcriptPath, sessionId: session, agentId: describedAgent },
    };
  }

  return null;
}

/**
 * Tells whether a path can be that of a followed file or of a folder that leads to one. Everything else, such as the
 * stored results of tools, need be neither listed nor watched.
 */
export function mayLeadToTranscripts(path: string): boolean {
  const segments: string[] = path.split("/");

  return segments.length <= 2 || segments[2] === AGENTS_FOLDER;
}

/**
 * Tells which session a file or a folder belongs to, or gives `null` where the path does not say it. A folder beside the
 * transcripts of a project has the name of a session in most cases, but not in all.
 */
export function sessionAt(path: string): string | null {
  const [, session = "", folder]: (string | undefined)[] = path.split("/");

  return folder === AGENTS_FOLDER ? session : (followedFileAt(path)?.transcript.sessionId ?? null);
}

/** Tells whether a file is named like a transcript, wherever it lies. */
export function isNamedLikeTranscript(path: string): boolean {
  return path.endsWith(TRANSCRIPT_ENDING);
}

function nameWithout(ending: string, name: string): string | null {
  return name.endsWith(ending) && name.length > ending.length ? name.slice(0, -ending.length) : null;
}
