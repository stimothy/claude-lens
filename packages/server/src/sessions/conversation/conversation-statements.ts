import { OWNER_MAY_CHANGE_ROW } from "../ownership-statements";

/**
 * Saves a turn. The earliest prompt that has the number starts it, so an earlier one that is read later takes it over.
 *
 * All prompts to which one counting gives the same number have the same number of Claude Code. A stored prompt with another
 * one got its place from another counting, such as that of an earlier reading, so the new one replaces it at whatever time.
 * This needs the message of the stored prompt: when both prompts come in one section and it was not saved before, the
 * earlier one stays.
 */
export const SAVE_TURN = `
  INSERT INTO turn (
    agent_id, turn_index, prompt_index, prompt_row_uuid, started_at, origin, prompt_source, row_source
  )
  VALUES ($agentKey, $turnIndex, $promptIndex, $promptRowUuid, $time, $origin, $promptSource, $rowSource)
  ON CONFLICT (agent_id, turn_index) DO UPDATE
  SET prompt_index = excluded.prompt_index, prompt_row_uuid = excluded.prompt_row_uuid, started_at = excluded.started_at,
    origin = excluded.origin, prompt_source = excluded.prompt_source, row_source = excluded.row_source
  WHERE prompt_row_uuid = excluded.prompt_row_uuid OR excluded.started_at < started_at
    OR (SELECT own_turn_index FROM message WHERE row_uuid = turn.prompt_row_uuid) <> $ownIndex
`;

/** Saves the text of the prompt that started the first turn of the main conversation. */
export const SAVE_INITIAL_PROMPT = "UPDATE session SET initial_prompt = $initialText WHERE id = $sessionKey";

/** Saves a prompt, a summary or a queued message. */
export const SAVE_MESSAGE = `
  INSERT INTO message (
    row_uuid, agent_id, turn_index, kind, sent_at, origin, prompt_source, row_source, own_turn_index, own_prompt_index,
    follows_row_uuid
  )
  VALUES (
    $rowUuid, $agentKey, $turnIndex, $kind, $time, $origin, $promptSource, $rowSource, $ownTurnIndex, $ownPromptIndex,
    $followsRowUuid
  )
  ON CONFLICT (row_uuid) DO UPDATE
  SET agent_id = excluded.agent_id, turn_index = coalesce(excluded.turn_index, turn_index), kind = excluded.kind, sent_at = excluded.sent_at,
    origin = excluded.origin, prompt_source = excluded.prompt_source, row_source = excluded.row_source,
    own_turn_index = excluded.own_turn_index, own_prompt_index = excluded.own_prompt_index,
    follows_row_uuid = coalesce(excluded.follows_row_uuid, follows_row_uuid)
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;

/** Saves the end of a turn. */
export const SAVE_TURN_END = `
  INSERT INTO turn_end (row_uuid, agent_id, turn_index, ended_at, duration_in_milliseconds)
  VALUES ($rowUuid, $agentKey, $turnIndex, $time, $durationInMilliseconds)
  ON CONFLICT (row_uuid) DO UPDATE
  SET agent_id = excluded.agent_id, turn_index = coalesce(excluded.turn_index, turn_index), ended_at = excluded.ended_at,
    duration_in_milliseconds = excluded.duration_in_milliseconds
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;

/** Saves a compaction. */
export const SAVE_COMPACTION = `
  INSERT INTO compaction (
    row_uuid, agent_id, turn_index, occurred_at, set_off_by, tokens_before, tokens_after, dropped_tokens_so_far,
    duration_in_milliseconds, was_prepared
  )
  VALUES (
    $rowUuid, $agentKey, $turnIndex, $time, $trigger, $tokensBefore, $tokensAfter, $droppedTokensSoFar,
    $durationInMilliseconds, $wasPrepared
  )
  ON CONFLICT (row_uuid) DO UPDATE
  SET agent_id = excluded.agent_id, turn_index = coalesce(excluded.turn_index, turn_index), occurred_at = excluded.occurred_at,
    set_off_by = excluded.set_off_by, tokens_before = excluded.tokens_before, tokens_after = excluded.tokens_after,
    dropped_tokens_so_far = excluded.dropped_tokens_so_far,
    duration_in_milliseconds = excluded.duration_in_milliseconds, was_prepared = excluded.was_prepared
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;

/** Saves a recap. */
export const SAVE_RECAP = `
  INSERT INTO recap (row_uuid, agent_id, turn_index, written_at, text)
  VALUES ($rowUuid, $agentKey, $turnIndex, $time, $text)
  ON CONFLICT (row_uuid) DO UPDATE
  SET agent_id = excluded.agent_id, turn_index = coalesce(excluded.turn_index, turn_index), written_at = excluded.written_at,
    text = excluded.text
  WHERE ${OWNER_MAY_CHANGE_ROW}
`;
