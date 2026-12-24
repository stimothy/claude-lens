import { FIND_UNKNOWN_AGENT } from "../ownership-statements";

/** Saves what a tool was asked to do. The owner of its call decides who owns the row, whatever its result said. */
export const SAVE_TOOL_CALL = `
  INSERT INTO tool_call (tool_use_id, agent_id, api_call_id, name, skill, input_size)
  SELECT $toolUseId, agent_id, id, $name, $skill, $inputSize FROM api_call WHERE message_id = $messageId
  ON CONFLICT (tool_use_id) DO UPDATE
  SET agent_id = excluded.agent_id, api_call_id = excluded.api_call_id, name = excluded.name, skill = excluded.skill,
    input_size = excluded.input_size
`;

/** Saves what a tool gave back, and tells who owns the row. Of two results of one tool call the later one holds. */
export const SAVE_TOOL_RESULT = `
  INSERT INTO tool_call (
    tool_use_id, agent_id, answered_at, is_error, result_size, other_result_parts, started_claude_agent_id
  )
  VALUES ($toolUseId, $agentKey, $time, $isError, $textSize, $otherParts, $startedAgentId)
  ON CONFLICT (tool_use_id) DO UPDATE
  SET answered_at = excluded.answered_at, is_error = excluded.is_error, result_size = excluded.result_size,
    other_result_parts = excluded.other_result_parts, started_claude_agent_id = excluded.started_claude_agent_id
  WHERE answered_at IS NULL OR excluded.answered_at >= answered_at
  RETURNING agent_id AS id
`;

/** Gives a result to an agent that is known when its tool call was never saved and its owner was not known so far. */
export const TAKE_OVER_TOOL_RESULT = `
  UPDATE tool_call SET agent_id = $agentKey
  WHERE tool_use_id = $toolUseId AND api_call_id IS NULL AND agent_id = (${FIND_UNKNOWN_AGENT})
`;
