import { UNKNOWN_AGENT_ID } from "../fact-owner";

/**
 * The agents that the sessions have started. Whatever counts, lists or draws agents selects from this and never from the
 * table `agent`, as in `SELECT count(*) FROM ${STARTED_AGENTS} WHERE session_id = $sessionKey`.
 *
 * Only an agent of which a row was read is one of them. Claude Code copies the files of the agents into the folder of a
 * branched session, which never started them, so the table also holds agents that only have files there. The main
 * conversation and the unknown agent are left out too.
 */
export const STARTED_AGENTS = `(
  SELECT * FROM agent
  WHERE claude_agent_id IS NOT NULL AND claude_agent_id <> '${UNKNOWN_AGENT_ID}'
    AND coalesce(started_at, last_active_at) IS NOT NULL
)`;

/** Adds a session that is not known yet. */
export const ADD_SESSION = "INSERT INTO session (claude_session_id) VALUES ($sessionId) ON CONFLICT DO NOTHING";

/** Finds the key of a session. */
export const FIND_SESSION = "SELECT id FROM session WHERE claude_session_id = $sessionId";

/** Adds an agent that is not known yet. */
export const ADD_AGENT = `
  INSERT INTO agent (session_id, claude_agent_id) VALUES ($sessionKey, $agentId) ON CONFLICT DO NOTHING
`;

/** Finds the key of an agent. */
export const FIND_AGENT = "SELECT id FROM agent WHERE session_id = $sessionKey AND claude_agent_id IS $agentId";

const SET_START = `
  UPDATE agent
  SET started_at = $time, start_folder = $folder, start_branch = $branch, claude_version = $version,
    entrypoint = $entrypoint, session_kind = $sessionKind
`;

/** Saves how an agent started, unless an earlier start is known. */
export const SAVE_START = `${SET_START} WHERE id = $agentKey AND (started_at IS NULL OR started_at >= $time)`;

/** Saves how an agent started by a row that was copied from its conversation, unless any start is known. */
export const SAVE_START_OF_COPY = `${SET_START} WHERE id = $agentKey AND started_at IS NULL`;

/** Saves when an agent was last active. */
export const SAVE_LAST_ACTIVITY = `
  UPDATE agent SET last_active_at = $time WHERE id = $agentKey AND (last_active_at IS NULL OR last_active_at < $time)
`;

/** Saves the type of an agent, unless one from further down in the file is known. */
export const SAVE_AGENT_TYPE = `
  UPDATE agent SET agent_type = $agentType, agent_type_position = $position
  WHERE id = $agentKey AND (agent_type_position IS NULL OR agent_type_position <= $position)
`;

/** Saves what an agent is for, or takes it away. */
export const SAVE_DESCRIPTION = "UPDATE agent SET description = $description WHERE id = $agentKey";

/** Saves the tool call that started an agent and its depth, without taking away what is known of them. */
export const SAVE_PARENT_LINK = `
  UPDATE agent SET started_by_tool_use_id = coalesce($toolUseId, started_by_tool_use_id), depth = coalesce($depth, depth)
  WHERE id = $agentKey
`;
