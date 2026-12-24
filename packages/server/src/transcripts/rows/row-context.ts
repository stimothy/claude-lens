import { z } from "zod";

import { KnownFields, knownByName } from "./known-fields";
import {
  DISPENSABLE_FLAG,
  DISPENSABLE_TEXT,
  missingFields,
  RawRow,
  TIME,
  TolerantCheck,
  tolerantlyCheckedRow,
} from "./raw-row";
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
  agentId: DISPENSABLE_TEXT,
  isSidechain: DISPENSABLE_FLAG,
  uuid: z.string(),
  parentUuid: DISPENSABLE_TEXT,
  promptId: DISPENSABLE_TEXT,
  timestamp: TIME,
  cwd: z.string(),
  gitBranch: DISPENSABLE_TEXT,
  version: DISPENSABLE_TEXT,
  entrypoint: DISPENSABLE_TEXT,
  sessionKind: DISPENSABLE_TEXT,
});

/** The context of a row, with what the row leaves out of it. */
export interface ContextReading {
  /** Where the row belongs. */
  context: RowContext;
  /**
   * The fields that say where the row belongs and that could not be read, or that it lacks although every known row has
   * them.
   */
  missingParts: string[];
  /** Whether the row says without a doubt that it belongs to the main conversation and not to an agent. */
  isMainConversation: boolean;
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
 * Any other field that is malformed is `null` and reported, because a call must not be lost for it.
 *
 * @throws {@link UnreadableRowError} if the session, the row's own ID, the time or the folder is missing or malformed.
 */
export function readContext(row: RawRow): ContextReading {
  const { checked, lostParts }: TolerantCheck<ConversationRow> = tolerantlyCheckedRow(row, CONVERSATION_ROW);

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

  const missingParts: Set<string> = new Set([
    ...missingFields(checked, REPORTED_WHEN_MISSING),
    ...lostParts,
    ...(isAgentInDoubt ? ["agentId"] : []),
  ]);

  return {
    context,
    missingParts: [...missingParts],
    isMainConversation: checked.isSidechain === false && !missingParts.has("agentId"),
  };
}
