import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { isTextMissing, MESSAGE_CONTENT, MessageContent, otherTypes, textParts } from "../message-content";
import { checkedRow, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { isShortName, isWithheld, shortNameOrWithheld } from "../row-name";
import { ConversationFactReading } from "../row-reading";
import { PartCount, ToolResult } from "./call-facts";

const TOOL_RESULT_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName(
    "mcpMeta",
    "permissionDecision",
    "promptId",
    "sandboxed",
    "serverClassifierContext",
    "sourceToolAssistantUUID",
    "toolCallEnded",
    "toolDenialBeforeRun",
    "toolDenialKind",
    "toolEndsTurn",
    "toolRefusal",
    "toolResultFileRefusal",
    "toolResultParts",
    "toolResultRemedy",
    "toolResultScreened",
    "toolResultWriteKind",
    "toolUseResult",
  ),
  message: knownByName("content", "role"),
};

const ROW_WITH_BLOCKS: z.ZodType<RowWithBlocks> = z.object({ message: z.object({ content: z.array(z.unknown()) }) });
const RESULT: z.ZodType = z.object({ type: z.literal("tool_result") });

const RESULT_BLOCK: z.ZodType<ResultBlock> = z.object({
  tool_use_id: z.string(),
  content: MESSAGE_CONTENT.nullable().default(null),
  is_error: z.boolean().nullable().default(null),
});
const TOOL_RESULT_ROW: z.ZodType<ToolResultRow> = z.object({
  message: z.object({
    content: z
      .array(z.unknown())
      .transform((blocks: unknown[]): unknown[] => blocks.filter(isResult))
      .pipe(z.array(RESULT_BLOCK)),
  }),
  toolUseResult: z.unknown().optional(),
});

const STARTED_AGENT: z.ZodType<{ agentId?: unknown }> = z.object({ agentId: z.unknown().optional() });

interface RowWithBlocks {
  message: { content: unknown[] };
}

interface ResultBlock {
  tool_use_id: string;
  content: MessageContent | null;
  is_error: boolean | null;
}

interface ToolResultRow {
  message: { content: ResultBlock[] };
  toolUseResult?: unknown;
}

/** Tells whether a user's message holds the result of a tool, so that it is no prompt. */
export function isToolResultRow(row: RawRow): boolean {
  return blocksOf(row).some(isResult);
}

/**
 * Reads the row that hands the results of tools back to Claude.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, if a result does not say which
 * tool call it answers, or if a field of a result is malformed.
 */
export function readToolResultRow(row: RawRow): ConversationFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { message, toolUseResult }: ToolResultRow = checkedRow(row, TOOL_RESULT_ROW);
  const blocks: ResultBlock[] = message.content;
  const agentId: unknown = STARTED_AGENT.safeParse(toolUseResult).data?.agentId ?? null;
  const allBlocks: number = blocksOf(row).length;
  // The field belongs to the row, so it does not say which tool call it is about when the row may answer several.
  const startedAgentId: string | null =
    allBlocks === 1 && typeof agentId === "string" && isShortName(agentId) ? agentId : null;

  const results: ToolResult[] = blocks.map((block: ResultBlock): ToolResult => toolResult(block, startedAgentId));
  const isPartWithheld: boolean = results
    .flatMap((result: ToolResult): PartCount[] => result.otherParts)
    .some((part: PartCount): boolean => isWithheld(part.kind));

  return {
    outcome: "fact",
    fact: { kind: "toolResults", results },
    context,
    unknownParts: [
      ...missingParts,
      ...unknownFields(row, TOOL_RESULT_FIELDS),
      ...(allBlocks > blocks.length ? ["message.content[].type"] : []),
      ...(blocks.some((block: ResultBlock): boolean => block.content === null) ? ["message.content[].content"] : []),
      ...(blocks.some(lacksText) ? ["message.content[].content[].text"] : []),
      ...(isPartWithheld ? ["message.content[].content[].type"] : []),
      // The fields of what a tool recorded are data of the tool, so nothing below it is ever named.
      ...(agentId !== startedAgentId ? ["toolUseResult"] : []),
    ],
  };
}

function blocksOf(row: RawRow): unknown[] {
  return ROW_WITH_BLOCKS.safeParse(row).data?.message.content ?? [];
}

function isResult(block: unknown): boolean {
  return RESULT.safeParse(block).success;
}

function lacksText(block: ResultBlock): boolean {
  return block.content !== null && isTextMissing(block.content);
}

function toolResult(block: ResultBlock, startedAgentId: string | null): ToolResult {
  return {
    toolUseId: block.tool_use_id,
    isError: block.is_error === true,
    textSize: block.content === null ? null : lengthOfText(block.content),
    otherParts: block.content === null ? [] : partsWithoutText(block.content),
    startedAgentId,
  };
}

function lengthOfText(content: MessageContent): number {
  return textParts(content).reduce((total: number, text: string): number => total + text.length, 0);
}

function partsWithoutText(content: MessageContent): PartCount[] {
  const counts: Map<string, number> = new Map();
  for (const type of otherTypes(content)) {
    const kind: string = shortNameOrWithheld(type);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }

  return [...counts].map(([kind, count]: [string, number]): PartCount => ({ kind, count }));
}
