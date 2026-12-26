/** Finds the agents of a session, its main conversation included, from one of them on. */
export const FIND_AGENTS = `
  SELECT agent.id AS id
  FROM session CROSS JOIN agent ON agent.session_id = session.id
  WHERE session.claude_session_id = $sessionId AND agent.id >= $firstAgentKey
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
  WHERE agent_id = $agentKey AND (answered_at, id) > ($time, $callKey) AND answered_at <= $until
  ORDER BY answered_at, id
  LIMIT $limit
`;

/** Finds the first and the last time at which a session got an answer, each from the end of the index of each agent. */
export const FIND_SPAN = `
  SELECT min((SELECT min(answered_at) FROM api_call WHERE agent_id = agent.id)) AS first,
    max((SELECT max(answered_at) FROM api_call WHERE agent_id = agent.id)) AS last
  FROM session CROSS JOIN agent ON agent.session_id = session.id
  WHERE session.claude_session_id = $sessionId
`;
