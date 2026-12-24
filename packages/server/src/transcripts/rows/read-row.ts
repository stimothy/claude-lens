import { z } from "zod";

import { isApiErrorRow, readApiErrorRow } from "./calls/api-error-row";
import { readCallRow } from "./calls/call-row";
import { readRequestRow } from "./calls/request-row";
import { readUserRow } from "./conversation/prompt-row";
import { RawRow, rawRowFrom, rowTypeOf } from "./raw-row";
import { ContextReading, readContext } from "./row-context";
import { RowReading } from "./row-reading";
import { readWorktreeRow } from "./session/worktree-row";

// Rows that were seen and that no fact is read from. The first set belongs to the conversation, so its rows say where.
const CONVERSATION_ROWS_WITHOUT_A_FACT: ReadonlySet<string> = new Set([
  "attachment",
  "system/away_summary",
  "system/compact_boundary",
  "system/informational",
  "system/turn_duration",
]);
const OTHER_ROWS_WITHOUT_A_FACT: ReadonlySet<string> = new Set([
  "agent-name",
  "agent-setting",
  "ai-title",
  "api-request-blob",
  "api-request-route",
  "api-request-shape",
  "atis-latch",
  "bridge-session",
  "call-started",
  "cost-state",
  "custom-title",
  "data-flow-records",
  "derived-from",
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
 * therefore an ordinary outcome and says so. No text of the session leaves the row except that of a prompt of turn 1.
 * Several prompts can belong to that turn, and the caller keeps only the first one of a session.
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
      return readUserRow(row);
    case "api-request":
      return readRequestRow(row);
    case "worktree-state":
      return readWorktreeRow(row);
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
