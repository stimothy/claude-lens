import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { isTextMissing, MESSAGE_CONTENT, MessageContent, otherTypes, textParts } from "../message-content";
import { checkedRow, COUNT, OPTIONAL_TEXT, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { isWithheld, shortNameOrWithheld } from "../row-name";
import { ConversationFactReading } from "../row-reading";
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

// The history adds to the number after every rewind, and a number past 2^53 could not be read back from the database. A
// prompt raises the sum by this much at most, so it would take billions of prompts in one file to get there.
const GREATEST_TURN_INDEX = 1_000_000;

/** Checks who sent a message, where the message says so. */
export const ORIGIN: z.ZodType<Origin | null> = z.object({ kind: z.string() }).nullable().default(null);

const PROMPT_ROW: z.ZodType<PromptRow> = z.object({
  isCompactSummary: z.boolean().default(false),
  message: z.object({ content: MESSAGE_CONTENT }),
  origin: ORIGIN,
  promptSource: OPTIONAL_TEXT,
  rowSource: OPTIONAL_TEXT,
  turnOrigin: OPTIONAL_TEXT,
  turnPosition: z
    .object({ turnIndex: z.int().nonnegative().max(GREATEST_TURN_INDEX), promptIndex: COUNT })
    .nullable()
    .default(null),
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
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, if it has no message with a content, or if a
 * field that the fact is read from is malformed.
 */
export function readPromptRow(row: RawRow): ConversationFactReading {
  const { context, isMainConversation, missingParts }: ContextReading = readContext(row);
  const prompt: PromptRow = checkedRow(row, PROMPT_ROW);
  // The row of a summary repeats the position of an earlier turn and the origin of the one that is running.
  const turnPosition: TurnPosition | null = prompt.isCompactSummary ? null : prompt.turnPosition;
  const ownOrigin: string | null = guarded(prompt.origin?.kind ?? null);
  const turnOrigin: string | null = prompt.isCompactSummary || ownOrigin !== null ? null : guarded(prompt.turnOrigin);
  const promptSource: string | null = guarded(prompt.promptSource);
  const rowSource: string | null = guarded(prompt.rowSource);
  const { content }: { content: MessageContent } = prompt.message;
  // The history may keep no text of an agent, so a row that leaves this open keeps its text.
  const isInitial: boolean = turnPosition?.turnIndex === 1 && isMainConversation;

  return {
    outcome: "fact",
    fact: {
      kind: "prompt",
      turnPosition,
      isCompactionSummary: prompt.isCompactSummary,
      origin: ownOrigin ?? turnOrigin,
      promptSource,
      rowSource,
      initialText: isInitial ? textParts(content).join("\n") : null,
    },
    context,
    unknownParts: [
      ...missingParts,
      ...(isWithheld(ownOrigin) ? ["origin"] : []),
      ...(isWithheld(turnOrigin) ? ["turnOrigin"] : []),
      ...(isWithheld(promptSource) ? ["promptSource"] : []),
      ...(isWithheld(rowSource) ? ["rowSource"] : []),
      ...(otherTypes(content).length > 0 ? ["message.content[].type"] : []),
      ...(isTextMissing(content) ? ["message.content[].text"] : []),
      ...unknownFields(row, PROMPT_FIELDS),
    ],
  };
}

function guarded(name: string | null): string | null {
  return name === null ? null : shortNameOrWithheld(name);
}
