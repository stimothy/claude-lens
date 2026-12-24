import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { ContentBlock, MESSAGE_CONTENT, MessageContent, textParts } from "../message-content";
import { checkedRow, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { isShortName, isWithheld, shortNameOrWithheld } from "../row-name";
import { FactReading } from "../row-reading";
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
  return ROW_WITH_BLOCKS.safeParse(row).data?.message.content.some(isResult) ?? false;
}

/**
 * Reads the row that hands the results of tools back to Claude.
 *
 * @throws {@link UnreadableRowError} if a result does not say which tool call it answers, or if a field is malformed.
 */
export function readToolResultRow(row: RawRow): FactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { message, toolUseResult }: ToolResultRow = checkedRow(row, TOOL_RESULT_ROW);
  const blocks: ResultBlock[] = message.content;
  const agentId: unknown = STARTED_AGENT.safeParse(toolUseResult).data?.agentId ?? null;
  // The field belongs to the row, so it says nothing of the tool call when the row answers several.
  const startedAgentId: string | null =
    blocks.length === 1 && typeof agentId === "string" && isShortName(agentId) ? agentId : null;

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
      ...(blocks.some((block: ResultBlock): boolean => block.content === null) ? ["message.content[].content"] : []),
      ...(isPartWithheld ? ["message.content[].content[].type"] : []),
      // The fields of what a tool recorded are data of the tool, so nothing below it is ever named.
      ...(agentId !== startedAgentId ? ["toolUseResult"] : []),
    ],
  };
}

function isResult(block: unknown): boolean {
  return RESULT.safeParse(block).success;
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
  if (typeof content === "string") {
    return [];
  }
  const kinds: string[] = content
    .filter((block: ContentBlock): boolean => block.type !== "text")
    .map((block: ContentBlock): string => shortNameOrWithheld(block.type));

  return [...new Set(kinds)].map((kind: string): PartCount => {
    return { kind, count: kinds.filter((other: string): boolean => other === kind).length };
  });
}
