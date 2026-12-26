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
export const CONVERSATION_FIELDS: KnownFields = {
  ...knownByName(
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
  ),
  forkedFrom: knownByName("messageUuid", "sessionId"),
};

// What a row can lack and still say where it belongs. Its absence is reported, so that a new format does not go unnoticed.
const REPORTED_WHEN_MISSING = ["gitBranch", "version", "entrypoint", "isSidechain"] as const;

const FORKED_FROM: z.ZodType<ForkedFrom | null> = z
  .object({ sessionId: z.string(), messageUuid: z.string() })
  .nullable()
  .default(null)
  .catch(null);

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
  forkedFrom: FORKED_FROM,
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

/** The row that a copied one was copied from. Its own fields of these names say where the copy stands. */
interface ForkedFrom {
  sessionId: string;
  messageUuid: string;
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
  forkedFrom: ForkedFrom | null;
}

/**
 * Reads where a row of the conversation belongs.
 *
 * A row that Claude Code copied into the transcript of a branched session belongs to the session that it was copied from.
 * One that does not say so in a form that can be read counts as a row of the branch.
 *
 * Any other field that is malformed is `null` and reported, because a call must not be lost for it.
 *
 * @throws {@link UnreadableRowError} if the session, the row's own ID, the time or the folder is missing or malformed.
 */
export function readContext(row: RawRow): ContextReading {
  const { checked, lostParts }: TolerantCheck<ConversationRow> = tolerantlyCheckedRow(row, CONVERSATION_ROW);
  const { forkedFrom }: ConversationRow = checked;
  const hasIdOfItsOwn: boolean = forkedFrom !== null && forkedFrom.messageUuid !== checked.uuid;

  const context: RowContext = {
    sessionId: forkedFrom?.sessionId ?? checked.sessionId,
    agentId: checked.agentId,
    isSidechain: checked.isSidechain,
    uuid: forkedFrom?.messageUuid ?? checked.uuid,
    isCopy: forkedFrom !== null,
    parentUuid: hasIdOfItsOwn ? null : checked.parentUuid,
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
    ...(hasIdOfItsOwn ? ["forkedFrom.messageUuid"] : []),
  ]);

  return {
    context,
    missingParts: [...missingParts],
    isMainConversation: checked.isSidechain === false && !missingParts.has("agentId"),
  };
}
