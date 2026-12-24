import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, RawRow } from "../raw-row";
import { isWithheld, qualifiedNameOrWithheld } from "../row-name";
import { StandaloneFactReading } from "../row-reading";

const MAIN_AGENT_FIELDS: KnownFields = knownByName("agentSetting", "sessionId", "type");

const MAIN_AGENT_ROW: z.ZodType<MainAgentRow> = z.object({ sessionId: z.string(), agentSetting: z.string() });

interface MainAgentRow {
  sessionId: string;
  agentSetting: string;
}

/**
 * Reads the row that says as which type of agent the main conversation runs.
 *
 * @throws {@link UnreadableRowError} if the session or the type is missing or malformed.
 */
export function readMainAgentRow(row: RawRow): StandaloneFactReading {
  const { agentSetting, sessionId }: MainAgentRow = checkedRow(row, MAIN_AGENT_ROW);
  const agentType: string = qualifiedNameOrWithheld(agentSetting);

  return {
    outcome: "fact",
    fact: { kind: "mainAgent", sessionId, agentType },
    context: null,
    unknownParts: [...(isWithheld(agentType) ? ["agentSetting"] : []), ...unknownFields(row, MAIN_AGENT_FIELDS)],
  };
}
