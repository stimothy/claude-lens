import { UNKNOWN_AGENT_ID } from "./fact-owner";

/** Finds the unknown agent of the session `$sessionKey`, and nothing where the session has none. */
export const FIND_UNKNOWN_AGENT = `
  SELECT id FROM agent WHERE session_id = $sessionKey AND claude_agent_id = '${UNKNOWN_AGENT_ID}'
`;

/**
 * Decides which owner may change a row that is already there. It is the same for every table whose rows have an ID of their
 * own, except that a tool call follows its call.
 *
 * The first owner stays, so a copy takes nothing from its original. Only a row of the unknown agent goes over to an agent
 * of the same session that is known, and never back.
 */
export const OWNER_MAY_CHANGE_ROW = `(agent_id = excluded.agent_id OR agent_id = (${FIND_UNKNOWN_AGENT}))`;
