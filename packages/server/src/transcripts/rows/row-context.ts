import { z } from "zod";

import { KnownFields, knownByName } from "./known-fields";
import { checkedRow, missingFields, OPTIONAL_TEXT, RawRow, TIME } from "./raw-row";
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

// What a row can lack and still say where it belongs. Its absence is reported, so that a new format does not go unnoticed.
const REPORTED_WHEN_MISSING = ["gitBranch", "version", "entrypoint", "isSidechain"] as const;

const CONVERSATION_ROW: z.ZodType<ConversationRow> = z.object({
  sessionId: z.string(),
  agentId: OPTIONAL_TEXT,
  isSidechain: z.boolean().nullable().default(null),
  uuid: z.string(),
  parentUuid: OPTIONAL_TEXT,
  promptId: OPTIONAL_TEXT,
  timestamp: TIME,
  cwd: z.string(),
  gitBranch: OPTIONAL_TEXT,
  version: OPTIONAL_TEXT,
  entrypoint: OPTIONAL_TEXT,
  sessionKind: OPTIONAL_TEXT,
});

/** The context of a row, with what the row leaves out of it. */
export interface ContextReading {
  /** Where the row belongs. */
  context: RowContext;
  /** The fields that say where the row belongs and that it lacks, although every known row has them. */
  missingParts: string[];
}

interface ConversationRow {
  sessionId: string;
  agentId: string | null;
  isSidechain: boolean | null;
  uuid: string;
  parentUuid: string | null;
  promptId: string | null;
  timestamp: Date;
  cwd: string;
  gitBranch: string | null;
  version: string | null;
  entrypoint: string | null;
  sessionKind: string | null;
}

/**
 * Reads where a row of the conversation belongs.
 *
 * @throws {@link UnreadableRowError} if the session, the row's own ID, the time or the folder is missing, or if any field
 * of the context is malformed.
 */
export function readContext(row: RawRow): ContextReading {
  const checked: ConversationRow = checkedRow(row, CONVERSATION_ROW);

  const context: RowContext = {
    sessionId: checked.sessionId,
    agentId: checked.agentId,
    isSidechain: checked.isSidechain,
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
  // The two agree in every known row. A row in which they do not is read all the same, because its call was paid for.
  const isAgentInDoubt: boolean = checked.isSidechain !== null && checked.isSidechain !== (checked.agentId !== null);

  return {
    context,
    missingParts: [...missingFields(checked, REPORTED_WHEN_MISSING), ...(isAgentInDoubt ? ["agentId"] : [])],
  };
}
