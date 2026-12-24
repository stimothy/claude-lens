import { FIND_UNKNOWN_AGENT } from "../ownership-statements";

/**
 * Saves what a tool was asked to do. The owner of its call decides who owns the row, whatever its result said.
 *
 * Should a call of another owner ask for a tool under the same ID, the first one stays.
 */
export const SAVE_TOOL_CALL = `
  INSERT INTO tool_call (tool_use_id, agent_id, api_call_id, name, skill, input_size)
  SELECT $toolUseId, agent_id, id, $name, $skill, $inputSize FROM api_call WHERE message_id = $messageId
  ON CONFLICT (tool_use_id) DO UPDATE
  SET agent_id = excluded.agent_id, api_call_id = excluded.api_call_id, name = excluded.name, skill = excluded.skill,
    input_size = excluded.input_size
  WHERE api_call_id IS NULL OR agent_id = excluded.agent_id
`;

/**
 * Gives the tool calls of the unknown agent of a session to whoever owns their calls by now.
 *
 * It reads the whole table, because no index leads from a call to its tool calls. It is therefore run once for all calls
 * that went over, and never for each of them.
 */
export const TAKE_OVER_TOOL_CALLS = `
  UPDATE tool_call SET agent_id = (SELECT agent_id FROM api_call WHERE id = api_call_id)
  WHERE agent_id = (${FIND_UNKNOWN_AGENT}) AND api_call_id IS NOT NULL
`;

/**
 * Saves what a tool gave back, and tells who owns the row. Of two results of one tool call the later one holds, and one of
 * another session changes nothing.
 */
export const SAVE_TOOL_RESULT = `
  INSERT INTO tool_call (
    tool_use_id, agent_id, answered_at, is_error, result_size, other_result_parts, started_claude_agent_id
  )
  VALUES ($toolUseId, $agentKey, $time, $isError, $textSize, $otherParts, $startedAgentId)
  ON CONFLICT (tool_use_id) DO UPDATE
  SET answered_at = excluded.answered_at, is_error = excluded.is_error, result_size = excluded.result_size,
    other_result_parts = excluded.other_result_parts, started_claude_agent_id = excluded.started_claude_agent_id
  WHERE (answered_at IS NULL OR excluded.answered_at >= answered_at)
    AND agent_id IN (SELECT id FROM agent WHERE session_id = $sessionKey)
  RETURNING agent_id AS id
`;

/** Gives a result to an agent that is known when its tool call was never saved and its owner was not known so far. */
export const TAKE_OVER_TOOL_RESULT = `
  UPDATE tool_call SET agent_id = $agentKey
  WHERE tool_use_id = $toolUseId AND api_call_id IS NULL AND agent_id = (${FIND_UNKNOWN_AGENT})
`;
