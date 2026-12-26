import { StoredProgress, TranscriptSection } from "../../sessions";
import { AddedLines, TranscriptFile, TranscriptLine } from "../../transcripts";
import { AGENT_ID, MadeUpRow, rowLine, SESSION_ID } from "../../transcripts/rows/row-builders.test-helper";
import { READER_VERSION } from "../reader-version";
import { sectionsFrom } from "./section";

/** The transcript of the main conversation that the made-up rows belong to. */
export const MAIN_FILE: TranscriptFile = {
  path: "bakery/session.jsonl",
  sessionId: SESSION_ID,
  agentId: null,
};

/** The transcript of the agent that the made-up rows of an agent belong to. */
export const AGENT_FILE: TranscriptFile = {
  path: "bakery/session/subagents/agent.jsonl",
  sessionId: SESSION_ID,
  agentId: AGENT_ID,
};

/** Hands lines on as the follower does, beginning at a byte of the file. */
export function aStep(texts: string[], file: TranscriptFile = MAIN_FILE, startOffset: number = 0): AddedLines {
  let offset: number = startOffset;
  const lines: TranscriptLine[] = texts.map((text: string): TranscriptLine => {
    const line: TranscriptLine = { text, offset };
    offset += Buffer.byteLength(text) + 1;

    return line;
  });

  return {
    file,
    startOffset,
    fromStart: startOffset === 0,
    lines,
    position: {
      path: file.path,
      fileId: `id of ${file.path}`,
      offset,
      precedingHash: `hash at ${offset}`,
      insideSkippedLine: false,
    },
  };
}

/** The progress of the main transcript after its first 100 bytes, of which nothing is known. */
export function aStoredProgress(changes: Partial<StoredProgress> = {}): StoredProgress {
  return {
    ...aStep([]).position,
    offset: 100,
    readerVersion: READER_VERSION,
    runningTurn: null,
    runningPrompt: null,
    readRows: 3,
    problems: [],
    ...changes,
  };
}

/** Reads rows from the start of a transcript into the one section that they make. */
export function sectionOf(rows: MadeUpRow[], file: TranscriptFile = MAIN_FILE): TranscriptSection {
  return onlySectionFrom(aStep(rows.map(rowLine), file), null);
}

/**
 * Reads a step that is small enough for one section.
 *
 * @throws if the step makes several.
 */
export function onlySectionFrom(step: AddedLines, stored: StoredProgress | null): TranscriptSection {
  const [section, ...others]: TranscriptSection[] = [...sectionsFrom(step, stored)];
  if (section === undefined || others.length > 0) {
    throw new Error("The step did not make exactly one section.");
  }

  return section;
}
