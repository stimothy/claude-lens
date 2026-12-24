import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { MESSAGE_CONTENT, MessageContent, textParts } from "../message-content";
import { checkedRow, COUNT, OPTIONAL_TEXT, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { FactReading } from "../row-reading";
import { TurnPosition } from "./conversation-facts";

const PROMPT_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName(
    "acceptedSuggestion",
    "brief",
    "interruptedBySystem",
    "interruptedMessageId",
    "invokedSkill",
    "isCompactSummary",
    "isMeta",
    "isVisibleInTranscriptOnly",
    "joinedNoticeLengths",
    "joinedNoticeOwn",
    "joinedNoticeRunIds",
    "origin",
    "permissionMode",
    "promptId",
    "promptSource",
    "queuePriority",
    "queueSkipAttachments",
    "queueSkipSlashCommands",
    "queueTranscriptOnly",
    "reportPointer",
    "resultEndsInWaitingNote",
    "rowSource",
    "sentAtMs",
    "shownAs",
    "sourceToolUseID",
    "summarizedTurnPromptUuids",
    "turnCompanion",
    "turnOrigin",
    "turnPosition",
    "turnPromptId",
  ),
  message: knownByName("content", "role"),
};

/** Checks who sent a message, where the message says so. */
export const ORIGIN: z.ZodType<Origin | null> = z.object({ kind: z.string() }).nullable().default(null);

const PROMPT_ROW: z.ZodType<PromptRow> = z.object({
  isCompactSummary: z.boolean().default(false),
  message: z.object({ content: MESSAGE_CONTENT }),
  origin: ORIGIN,
  promptSource: OPTIONAL_TEXT,
  rowSource: OPTIONAL_TEXT,
  turnOrigin: OPTIONAL_TEXT,
  turnPosition: z.object({ turnIndex: COUNT, promptIndex: COUNT }).nullable().default(null),
});

/** Who sent a message. */
export interface Origin {
  /** The sender in Claude Code's own words, such as `human`. */
  kind: string;
}

interface PromptRow {
  isCompactSummary: boolean;
  message: { content: MessageContent };
  origin: Origin | null;
  promptSource: string | null;
  rowSource: string | null;
  turnOrigin: string | null;
  turnPosition: TurnPosition | null;
}

/**
 * Reads a row that Claude was sent as a user's message. The result of a tool is such a row too, but no prompt, and is not
 * read here.
 *
 * @throws {@link UnreadableRowError} if a field is missing or malformed.
 */
export function readPromptRow(row: RawRow): FactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const prompt: PromptRow = checkedRow(row, PROMPT_ROW);
  // The row of a summary repeats the position of an earlier turn and the origin of the one that is running.
  const turnPosition: TurnPosition | null = prompt.isCompactSummary ? null : prompt.turnPosition;
  const turnOrigin: string | null = prompt.isCompactSummary ? null : prompt.turnOrigin;
  const isInitial: boolean = turnPosition?.turnIndex === 1 && context.agentId === null && context.isSidechain !== true;

  return {
    outcome: "fact",
    fact: {
      kind: "prompt",
      turnPosition,
      isCompactionSummary: prompt.isCompactSummary,
      origin: prompt.origin?.kind ?? turnOrigin,
      promptSource: prompt.promptSource,
      rowSource: prompt.rowSource,
      initialText: isInitial ? textParts(prompt.message.content).join("\n") : null,
    },
    context,
    unknownParts: [...missingParts, ...unknownFields(row, PROMPT_FIELDS)],
  };
}
