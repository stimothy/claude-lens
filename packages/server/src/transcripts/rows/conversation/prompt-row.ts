import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, COUNT, OPTIONAL_TEXT, RawRow, rowTypeOf } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { FactReading, NoFactReading } from "../row-reading";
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

const USER_ROW: z.ZodType<UserRow> = z.object({
  message: z.object({
    content: z.union([z.string(), z.array(z.object({ type: z.string(), text: z.string().optional() }))]),
  }),
});

const PROMPT_ROW: z.ZodType<PromptRow> = z.object({
  isCompactSummary: z.boolean().default(false),
  origin: z.object({ kind: z.string() }).nullable().default(null),
  promptSource: OPTIONAL_TEXT,
  rowSource: OPTIONAL_TEXT,
  turnOrigin: OPTIONAL_TEXT,
  turnPosition: z.object({ turnIndex: COUNT, promptIndex: COUNT }).nullable().default(null),
});

interface ContentBlock {
  type: string;
  text?: string;
}

interface UserRow {
  message: { content: string | ContentBlock[] };
}

interface PromptRow {
  isCompactSummary: boolean;
  origin: { kind: string } | null;
  promptSource: string | null;
  rowSource: string | null;
  turnOrigin: string | null;
  turnPosition: TurnPosition | null;
}

/**
 * Reads a row that Claude was sent as a user's message. The result of a tool is such a row too, but no prompt.
 *
 * @throws {@link UnreadableRowError} if a field is missing or malformed.
 */
export function readUserRow(row: RawRow): FactReading | NoFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { content }: { content: string | ContentBlock[] } = checkedRow(row, USER_ROW).message;
  if (holdsToolResult(content)) {
    return { outcome: "noFact", rowType: rowTypeOf(row), context, unknownParts: missingParts };
  }
  const prompt: PromptRow = checkedRow(row, PROMPT_ROW);
  // The row of a summary repeats the position of an earlier turn and the origin of the one that is running.
  const turnPosition: TurnPosition | null = prompt.isCompactSummary ? null : prompt.turnPosition;
  const turnOrigin: string | null = prompt.isCompactSummary ? null : prompt.turnOrigin;
  const isInitial: boolean = turnPosition?.turnIndex === 1 && context.agentId === null;

  return {
    outcome: "fact",
    fact: {
      kind: "prompt",
      turnPosition,
      isCompactionSummary: prompt.isCompactSummary,
      origin: prompt.origin?.kind ?? turnOrigin,
      promptSource: prompt.promptSource,
      rowSource: prompt.rowSource,
      initialText: isInitial ? textOf(content) : null,
    },
    context,
    unknownParts: [...missingParts, ...unknownFields(row, PROMPT_FIELDS)],
  };
}

function holdsToolResult(content: string | ContentBlock[]): boolean {
  return typeof content !== "string" && content.some((block: ContentBlock): boolean => block.type === "tool_result");
}

function textOf(content: string | ContentBlock[]): string {
  if (typeof content === "string") {
    return content;
  }

  return content
    .filter((block: ContentBlock): boolean => block.type === "text")
    .map((block: ContentBlock): string => block.text ?? "")
    .join("\n");
}
