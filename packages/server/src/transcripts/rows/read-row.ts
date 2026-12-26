import { z } from "zod";

import { isApiErrorRow, readApiErrorRow } from "./calls/api-error-row";
import { readCallRow } from "./calls/call-row";
import { readRequestRow } from "./calls/request-row";
import { isToolResultRow, readToolResultRow } from "./calls/tool-result-row";
import { readCompactionRow } from "./conversation/compaction-row";
import { readPromptRow } from "./conversation/prompt-row";
import {
  isForwardedPromptRow,
  isQueuedMessageRow,
  readForwardedPromptRow,
  readQueuedMessageRow,
} from "./conversation/queued-message-row";
import { readRecapRow } from "./conversation/recap-row";
import { readTurnEndRow } from "./conversation/turn-end-row";
import { RawRow, rawRowFrom, rowTypeOf } from "./raw-row";
import { ContextReading, readContext } from "./row-context";
import { RowReading } from "./row-reading";
import { readCostTotalRow } from "./session/cost-total-row";
import { readDerivedFromRow } from "./session/derived-from-row";
import { readMainAgentRow } from "./session/main-agent-row";
import { readCustomTitleRow, readGeneratedTitleRow } from "./session/title-row";
import { readWorktreeRow } from "./session/worktree-row";

// Rows that were seen and that no fact is read from. The first set belongs to the conversation, so its rows say where.
const CONVERSATION_ROWS_WITHOUT_A_FACT: ReadonlySet<string> = new Set([
  "attachment",
  "system/informational",
  "system/local_command",
]);
const OTHER_ROWS_WITHOUT_A_FACT: ReadonlySet<string> = new Set([
  "agent-name",
  "api-request-blob",
  "api-request-route",
  "api-request-shape",
  "atis-latch",
  "bridge-session",
  "call-started",
  "data-flow-records",
  "file-history-delta",
  "file-history-snapshot",
  "last-prompt",
  "mode",
  "permission-mode",
  "pr-link",
  "queue-operation",
  "relocated",
  "session-owner",
  "tools-used",
]);

const SYNTHETIC_MODEL = "<synthetic>";
const SYNTHETIC_ROW: z.ZodType = z.object({ message: z.object({ model: z.literal(SYNTHETIC_MODEL) }) });

/**
 * Turns one line of a transcript into what it says.
 *
 * The format of the rows belongs to Claude Code and changes between its versions. A row or a field that is not known is
 * therefore an ordinary outcome and says so. No text of the session leaves the row except a title, a recap and the text of
 * a prompt that has the number 1. Several prompts can have it, and whoever puts the rows together has to keep only the
 * text of the one that started turn 1.
 *
 * @throws {@link UnreadableRowError} if the line is no JSON object with a type, or if a row of a known type lacks a field
 * that its fact or its context needs or has it in another form. The rows after it can still be read.
 */
export function readRow(line: string): RowReading {
  const row: RawRow = rawRowFrom(line);
  switch (row.type) {
    case "assistant":
      return readAssistantRow(row);
    case "user":
      return isToolResultRow(row) ? readToolResultRow(row) : readPromptRow(row);
    case "attachment":
      return readAttachmentRow(row);
    case "system":
      return readSystemRow(row);
    case "api-request":
      return readRequestRow(row);
    case "worktree-state":
      return readWorktreeRow(row);
    case "agent-setting":
      return readMainAgentRow(row);
    case "derived-from":
      return readDerivedFromRow(row);
    case "ai-title":
      return readGeneratedTitleRow(row);
    case "custom-title":
      return readCustomTitleRow(row);
    case "cost-state":
      return readCostTotalRow(row);
    default:
      return readRowWithoutFact(row);
  }
}

function readAssistantRow(row: RawRow): RowReading {
  if (isApiErrorRow(row)) {
    return readApiErrorRow(row);
  }
  // Claude Code writes such a message itself, so it was never a call and must not be counted as one.
  if (SYNTHETIC_ROW.safeParse(row).success) {
    return { outcome: "unknownRow", rowType: `${row.type}/${SYNTHETIC_MODEL}` };
  }

  return readCallRow(row);
}

function readAttachmentRow(row: RawRow): RowReading {
  if (!isQueuedMessageRow(row)) {
    return readRowWithoutFact(row);
  }

  return isForwardedPromptRow(row) ? readForwardedPromptRow(row) : readQueuedMessageRow(row);
}

function readSystemRow(row: RawRow): RowReading {
  switch (row.subtype) {
    case "turn_duration":
      return readTurnEndRow(row);
    case "compact_boundary":
      return readCompactionRow(row);
    case "away_summary":
      return readRecapRow(row);
    default:
      return readRowWithoutFact(row);
  }
}

function readRowWithoutFact(row: RawRow): RowReading {
  const rowType: string = rowTypeOf(row);
  if (CONVERSATION_ROWS_WITHOUT_A_FACT.has(rowType)) {
    const { context, missingParts }: ContextReading = readContext(row);

    return { outcome: "noFact", rowType, context, unknownParts: missingParts };
  }
  if (OTHER_ROWS_WITHOUT_A_FACT.has(rowType)) {
    return { outcome: "noFact", rowType, context: null, unknownParts: [] };
  }

  return { outcome: "unknownRow", rowType };
}
