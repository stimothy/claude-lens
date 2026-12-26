/** Finds the conversations of a session, which are its agents, the main one and the unknown one included. */
export const FIND_CONVERSATIONS = `
  SELECT agent.id AS agentKey, agent.claude_agent_id AS agentId
  FROM session CROSS JOIN agent ON agent.session_id = session.id
  WHERE session.claude_session_id = $sessionId
  ORDER BY agent.id
`;

/** The columns of a call that its figures are worked out from. */
export const RECORDED_CALL_COLUMNS = `
  id AS callKey, answered_at AS time, model, uncached_input_tokens AS uncachedInput, output_tokens AS output,
  five_minute_cache_write_tokens AS fiveMinuteCacheWrite, one_hour_cache_write_tokens AS oneHourCacheWrite,
  cache_read_tokens AS cacheRead, speed, processing_place AS processingPlace, service_tier AS serviceTier,
  web_searches AS webSearches, unknown_usage_parts <> '[]' AS isInDoubt
`;

/** Finds the next calls of an agent after a place, in the order of the index over the agent and the time. */
export const FIND_CALLS = `
  SELECT ${RECORDED_CALL_COLUMNS}
  FROM api_call
  WHERE agent_id = $agentKey AND (answered_at, id) > ($time, $callKey)
  ORDER BY answered_at, id
  LIMIT $limit
`;
