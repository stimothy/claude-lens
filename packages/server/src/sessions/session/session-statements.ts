/** Saves a worktree that a session entered. */
export const SAVE_WORKTREE = `
  INSERT INTO session_worktree (session_id, path, name, branch, folder_before_entering)
  VALUES ($sessionKey, $path, $name, $branch, $folderBeforeEntering)
  ON CONFLICT (session_id, path) DO UPDATE
  SET name = excluded.name, branch = coalesce(excluded.branch, branch),
    folder_before_entering = excluded.folder_before_entering
`;

/** Saves a title, unless one from further down in the file is known. */
export const SAVE_TITLE = `
  INSERT INTO session_title (session_id, source, title, position)
  VALUES ($sessionKey, $source, $title, $position)
  ON CONFLICT (session_id, source) DO UPDATE
  SET title = excluded.title, position = excluded.position
  WHERE excluded.position >= position
`;

/** Saves a session that this one derives from, unless a row from further down in the file has named it. */
export const SAVE_ORIGIN = `
  INSERT INTO session_origin (session_id, origin_claude_session_id, type, via, position)
  VALUES ($sessionKey, $originSessionId, $type, $via, $position)
  ON CONFLICT (session_id, origin_claude_session_id) DO UPDATE
  SET type = excluded.type, via = excluded.via, position = excluded.position
  WHERE excluded.position >= position
`;

/** Saves what a session has cost so far. A count only grows, so the greatest figure is the newest. */
export const SAVE_COST_TOTAL = `
  INSERT INTO cost_total (session_id, counted_since, cost_in_dollars, is_cost_incomplete)
  VALUES ($sessionKey, $countedSince, $costInDollars, $isCostIncomplete)
  ON CONFLICT (session_id, counted_since) DO UPDATE
  SET cost_in_dollars = max(excluded.cost_in_dollars, cost_in_dollars),
    is_cost_incomplete = ${greaterOrKnown("is_cost_incomplete")}
`;

/** Saves the part of a model in what a session has cost, by the same rule. */
export const SAVE_MODEL_COST = `
  INSERT INTO model_cost (
    session_id, counted_since, model, uncached_input_tokens, output_tokens, five_minute_cache_write_tokens,
    one_hour_cache_write_tokens, cache_read_tokens, thinking_tokens, web_searches, cost_in_dollars
  )
  VALUES (
    $sessionKey, $countedSince, $model, $uncachedInput, $output, $fiveMinuteCacheWrite,
    $oneHourCacheWrite, $cacheRead, $thinkingTokens, $webSearches, $costInDollars
  )
  ON CONFLICT (session_id, counted_since, model) DO UPDATE
  SET uncached_input_tokens = max(excluded.uncached_input_tokens, uncached_input_tokens),
    output_tokens = max(excluded.output_tokens, output_tokens),
    five_minute_cache_write_tokens = max(excluded.five_minute_cache_write_tokens, five_minute_cache_write_tokens),
    one_hour_cache_write_tokens = max(excluded.one_hour_cache_write_tokens, one_hour_cache_write_tokens),
    cache_read_tokens = max(excluded.cache_read_tokens, cache_read_tokens),
    thinking_tokens = ${greaterOrKnown("thinking_tokens")},
    web_searches = ${greaterOrKnown("web_searches")},
    cost_in_dollars = max(excluded.cost_in_dollars, cost_in_dollars)
`;

// In SQLite the greater of a number and NULL is NULL, which would then stay for good.
function greaterOrKnown(column: string): string {
  return `max(coalesce(excluded.${column}, ${column}), coalesce(${column}, excluded.${column}))`;
}
