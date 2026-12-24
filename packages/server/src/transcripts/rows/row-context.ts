import { z } from "zod";

import { KnownFields, knownByName } from "./known-fields";
import { checkedRow, OPTIONAL_TEXT, RawRow, TIME } from "./raw-row";
import { RowContext } from "./row-reading";

/** The fields that every row of the conversation has or may have, whatever its type. */
export const CONVERSATION_FIELDS: KnownFields = knownByName(
  "agentId",
  "cwd",
  "dataFlowOn",
  "entrypoint",
  "gitBranch",
  "isSidechain",
  "parentUuid",
  "sessionId",
  "sessionKind",
  "session_id",
  "slug",
  "timestamp",
  "toolLimits",
  "type",
  "userType",
  "uuid",
  "version",
);

const CONVERSATION_ROW: z.ZodType<ConversationRow> = z.object({
  sessionId: z.string(),
  agentId: OPTIONAL_TEXT,
  uuid: z.string(),
  parentUuid: OPTIONAL_TEXT,
  promptId: OPTIONAL_TEXT,
  timestamp: TIME,
  cwd: z.string(),
  gitBranch: z.string(),
  version: z.string(),
  entrypoint: z.string(),
  sessionKind: OPTIONAL_TEXT,
});

interface ConversationRow {
  sessionId: string;
  agentId: string | null;
  uuid: string;
  parentUuid: string | null;
  promptId: string | null;
  timestamp: Date;
  cwd: string;
  gitBranch: string;
  version: string;
  entrypoint: string;
  sessionKind: string | null;
}

/**
 * Reads where a row of the conversation belongs.
 *
 * @throws {@link UnreadableRowError} if one of the fields that say so is missing or malformed.
 */
export function contextOf(row: RawRow): RowContext {
  const checked: ConversationRow = checkedRow(row, CONVERSATION_ROW);

  return {
    sessionId: checked.sessionId,
    agentId: checked.agentId,
    uuid: checked.uuid,
    parentUuid: checked.parentUuid,
    promptId: checked.promptId,
    time: checked.timestamp,
    folder: checked.cwd,
    branch: checked.gitBranch,
    version: checked.version,
    entrypoint: checked.entrypoint,
    sessionKind: checked.sessionKind,
  };
}
