import { FIND_UNKNOWN_AGENT, OWNER_MAY_CHANGE_ROW } from "../ownership-statements";

/** Saves an answered call. It is put together from several rows, so a row that lacks a value does not take it away. */
export const SAVE_CALL = `
  INSERT INTO api_call (
    message_id, agent_id, turn_index, request_id, answered_at, model, skill, stop_reason, effort, uncached_input_tokens,
    output_tokens, five_minute_cache_write_tokens, one_hour_cache_write_tokens, cache_read_tokens, thinking_tokens,
    speed, processing_place, service_tier, web_searches, unknown_usage_parts
  )
  VALUES (
    $messageId, $agentKey, $turnIndex, $requestId, $time, $model, $skill, $stopReason, $effort, $uncachedInput,
    $output, $fiveMinuteCacheWrite, $oneHourCacheWrite, $cacheRead, $thinkingTokens,
    $speed, $processingPlace, $serviceTier, $webSearches, $unknownUsageParts
  )
  ON CONFLICT (message_id) DO UPDATE
  SET agent_id = excluded.agent_id,
    turn_index = coalesce(excluded.turn_index, turn_index),
    request_id = coalesce(excluded.request_id, request_id),
    answered_at = min(excluded.answered_at, answered_at),
    model = excluded.model,
    skill = coalesce(excluded.skill, skill),
    stop_reason = coalesce(excluded.stop_reason, stop_reason),
    effort = coalesce(excluded.effort, effort),
    uncached_input_tokens = excluded.uncached_input_tokens,
    output_tokens = excluded.output_tokens,
    five_minute_cache_write_tokens = excluded.five_minute_cache_write_tokens,
    one_hour_cache_write_tokens = excluded.one_hour_cache_write_tokens,
    cache_read_tokens = excluded.cache_read_tokens,
    thinking_tokens = coalesce(excluded.thinking_tokens, thinking_tokens),
    speed = coalesce(excluded.speed, speed),
    processing_place = coalesce(excluded.processing_place, processing_place),
    service_tier = coalesce(excluded.service_tier, service_tier),
    web_searches = coalesce(excluded.web_searches, web_searches),
    unknown_usage_parts = excluded.unknown_usage_parts
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;

/** Finds a call that belongs to the unknown agent, so that it goes over to the known one that is about to be saved. */
export const FIND_CALL_IN_DOUBT = `
  SELECT id FROM api_call WHERE message_id = $messageId AND agent_id = (${FIND_UNKNOWN_AGENT})
`;

/** Saves a request that was sent. */
export const SAVE_REQUEST = `
  INSERT INTO api_request (request_id, agent_id, turn_index, sent_at, model, source)
  VALUES ($requestId, $agentKey, $turnIndex, $time, $model, $source)
  ON CONFLICT (request_id) DO UPDATE
  SET agent_id = excluded.agent_id, turn_index = coalesce(excluded.turn_index, turn_index), sent_at = excluded.sent_at,
    model = excluded.model, source = excluded.source
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;

/** Saves an error that came back. */
export const SAVE_ERROR = `
  INSERT INTO api_error (row_uuid, agent_id, turn_index, request_id, occurred_at, error_code)
  VALUES ($rowUuid, $agentKey, $turnIndex, $requestId, $time, $errorCode)
  ON CONFLICT (row_uuid) DO UPDATE
  SET agent_id = excluded.agent_id, turn_index = coalesce(excluded.turn_index, turn_index), request_id = excluded.request_id,
    occurred_at = excluded.occurred_at, error_code = excluded.error_code
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;
