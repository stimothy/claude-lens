import { DatabaseSync, SQLInputValue, StatementSync } from "node:sqlite";
import { z } from "zod";

import { inWriteTransaction } from "../database";
import { ApiCall } from "./api-call";
import { ReadingProgress } from "./reading-progress";
import { SessionRepository } from "./session-repository";
import { AgentStart, TranscriptSection, Turn } from "./transcript-section";

const ADD_SESSION = "INSERT INTO session (claude_session_id) VALUES ($sessionId) ON CONFLICT DO NOTHING";

const FIND_SESSION = "SELECT id FROM session WHERE claude_session_id = $sessionId";

const ADD_AGENT = `
  INSERT INTO agent (session_id, claude_agent_id) VALUES ($sessionKey, $agentId) ON CONFLICT DO NOTHING
`;

const FIND_AGENT = "SELECT id FROM agent WHERE session_id = $sessionKey AND claude_agent_id IS $agentId";

const SAVE_START = `
  UPDATE agent
  SET started_at = $time, start_folder = $folder, start_branch = $branch, claude_version = $version,
    entrypoint = $entrypoint, session_kind = $sessionKind
  WHERE id = $agentKey AND (started_at IS NULL OR started_at >= $time)
`;

const SAVE_LAST_ACTIVITY = `
  UPDATE agent SET last_active_at = $time WHERE id = $agentKey AND (last_active_at IS NULL OR last_active_at < $time)
`;

// The earliest prompt that has the index starts the turn. A better reading can find an earlier one, which takes it over.
const SAVE_TURN = `
  INSERT INTO turn (
    agent_id, turn_index, prompt_index, prompt_row_uuid, started_at, origin, prompt_source, row_source
  )
  VALUES ($agentKey, $turnIndex, $promptIndex, $promptRowUuid, $time, $origin, $promptSource, $rowSource)
  ON CONFLICT (agent_id, turn_index) DO UPDATE
  SET prompt_index = excluded.prompt_index, prompt_row_uuid = excluded.prompt_row_uuid, started_at = excluded.started_at,
    origin = excluded.origin, prompt_source = excluded.prompt_source, row_source = excluded.row_source
  WHERE prompt_row_uuid = excluded.prompt_row_uuid OR excluded.started_at < started_at
`;

const SAVE_INITIAL_PROMPT = "UPDATE session SET initial_prompt = $text WHERE id = $sessionKey";

// A call is put together from several rows, so a row that lacks an optional value does not take it from the call.
const SAVE_CALL = `
  INSERT INTO api_call (
    message_id, agent_id, turn_index, request_id, answered_at, model, stop_reason, effort, uncached_input_tokens,
    output_tokens, five_minute_cache_write_tokens, one_hour_cache_write_tokens, cache_read_tokens, thinking_tokens,
    speed, processing_place, service_tier, web_searches, unknown_usage_parts
  )
  VALUES (
    $messageId, $agentKey, $turnIndex, $requestId, $time, $model, $stopReason, $effort, $uncachedInput,
    $output, $fiveMinuteCacheWrite, $oneHourCacheWrite, $cacheRead, $thinkingTokens,
    $speed, $processingPlace, $serviceTier, $webSearches, $unknownUsageParts
  )
  ON CONFLICT (message_id) DO UPDATE
  SET turn_index = coalesce(excluded.turn_index, turn_index),
    request_id = coalesce(excluded.request_id, request_id),
    answered_at = min(excluded.answered_at, answered_at),
    model = excluded.model,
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
  WHERE agent_id = excluded.agent_id
`;

const SAVE_REQUEST = `
  INSERT INTO api_request (request_id, agent_id, turn_index, sent_at, model, source)
  VALUES ($requestId, $agentKey, $turnIndex, $time, $model, $source)
  ON CONFLICT (request_id) DO UPDATE
  SET turn_index = excluded.turn_index, sent_at = excluded.sent_at, model = excluded.model, source = excluded.source
  WHERE agent_id = excluded.agent_id
`;

const SAVE_ERROR = `
  INSERT INTO api_error (row_uuid, agent_id, turn_index, request_id, occurred_at, error_code)
  VALUES ($rowUuid, $agentKey, $turnIndex, $requestId, $time, $errorCode)
  ON CONFLICT (row_uuid) DO UPDATE
  SET turn_index = excluded.turn_index, request_id = excluded.request_id, occurred_at = excluded.occurred_at,
    error_code = excluded.error_code
  WHERE agent_id = excluded.agent_id
`;

const SAVE_WORKTREE = `
  INSERT INTO session_worktree (session_id, path, name, branch, folder_before_entering)
  VALUES ($sessionKey, $path, $name, $branch, $folderBeforeEntering)
  ON CONFLICT (session_id, path) DO UPDATE
  SET name = excluded.name, branch = coalesce(excluded.branch, branch),
    folder_before_entering = excluded.folder_before_entering
`;

// Replaces the row of the file and the one of the path, which a file that has taken another one's place leaves behind.
const SAVE_PROGRESS = `
  INSERT OR REPLACE INTO transcript_file (
    file_id, path, read_bytes, preceding_hash, is_inside_skipped_line, reader_version, running_turn_index
  )
  VALUES ($fileId, $path, $offset, $precedingHash, $insideSkippedLine, $readerVersion, $runningTurnIndex)
`;

const FIND_PROGRESS = `
  SELECT file_id AS fileId, path, read_bytes AS offset, preceding_hash AS precedingHash,
    is_inside_skipped_line AS insideSkippedLine, reader_version AS readerVersion, running_turn_index AS runningTurnIndex
  FROM transcript_file
  WHERE file_id = $fileId
`;

const KEY_ROW: z.ZodType<{ id: number }> = z.object({ id: z.int() });

const PROGRESS_ROW: z.ZodType<ReadingProgress> = z.object({
  fileId: z.string(),
  path: z.string(),
  offset: z.int(),
  precedingHash: z.string(),
  insideSkippedLine: z.int().transform((flag: number): boolean => flag === 1),
  readerVersion: z.int(),
  runningTurnIndex: z.int().nullable(),
});

type StatementValues = Record<string, SQLInputValue>;

/** The rows that the facts of a section belong to, by their keys in the database. */
interface Owner {
  sessionKey: number;
  agentKey: number;
  isMainConversation: boolean;
}

/** Keeps the history in the SQLite database. */
export class DatabaseSessionRepository implements SessionRepository {
  private readonly database: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();

  /** Takes a connection to a database whose tables are up to date, as `openDatabase` returns it. */
  constructor(database: DatabaseSync) {
    this.database = database;
  }

  /** @inheritDoc */
  save(section: TranscriptSection): void {
    inWriteTransaction(this.database, (): void => {
      const owner: Owner = this.ownerOf(section);
      if (section.start !== null) {
        this.saveStart(section.start, owner);
      }
      // The turns come first, because everything after them can refer to one.
      for (const turn of section.turns) {
        this.saveTurn(turn, owner);
      }
      for (const call of section.calls) {
        this.saveCall(call, owner);
      }
      for (const { time, ...request } of section.requests) {
        this.saveActivity(SAVE_REQUEST, time, request, owner);
      }
      for (const { time, ...error } of section.apiErrors) {
        this.saveActivity(SAVE_ERROR, time, error, owner);
      }
      for (const worktree of section.worktrees) {
        this.write(SAVE_WORKTREE, { ...worktree, sessionKey: owner.sessionKey });
      }
      this.saveProgress(section.progress);
    });
  }

  /** @inheritDoc */
  progressOf(fileId: string): ReadingProgress | null {
    const row: unknown = this.statement(FIND_PROGRESS).get({ fileId });

    return row === undefined ? null : PROGRESS_ROW.parse(row);
  }

  private ownerOf({ agentId, sessionId }: TranscriptSection): Owner {
    this.write(ADD_SESSION, { sessionId });
    const sessionKey: number = this.key(FIND_SESSION, { sessionId });
    this.write(ADD_AGENT, { sessionKey, agentId });
    const agentKey: number = this.key(FIND_AGENT, { sessionKey, agentId });

    return { sessionKey, agentKey, isMainConversation: agentId === null };
  }

  private saveStart(start: AgentStart, { agentKey }: Owner): void {
    this.write(SAVE_START, { ...start, agentKey, time: start.time.getTime() });
  }

  private saveTurn({ initialText, time, ...turn }: Turn, owner: Owner): void {
    const startsTheTurn: boolean = this.saveActivity(SAVE_TURN, time, turn, owner);
    if (startsTheTurn && owner.isMainConversation && turn.turnIndex === 1) {
      this.write(SAVE_INITIAL_PROMPT, { sessionKey: owner.sessionKey, text: initialText });
    }
  }

  private saveCall({ time, tokens, unknownUsageParts, ...call }: ApiCall, owner: Owner): void {
    const values: StatementValues = { ...call, ...tokens, unknownUsageParts: JSON.stringify(unknownUsageParts) };
    this.saveActivity(SAVE_CALL, time, values, owner);
  }

  private saveProgress(progress: ReadingProgress): void {
    this.write(SAVE_PROGRESS, { ...progress, insideSkippedLine: progress.insideSkippedLine ? 1 : 0 });
  }

  /** Saves something that the agent did at a time, and tells whether it was taken, which that of another one is not. */
  private saveActivity(sql: string, date: Date, values: StatementValues, { agentKey }: Owner): boolean {
    const time: number = date.getTime();
    const isTaken: boolean = this.write(sql, { ...values, agentKey, time });
    if (isTaken) {
      this.write(SAVE_LAST_ACTIVITY, { agentKey, time });
    }

    return isTaken;
  }

  private key(sql: string, values: StatementValues): number {
    return KEY_ROW.parse(this.statement(sql).get(values)).id;
  }

  /** Runs a statement and tells whether it wrote a row. */
  private write(sql: string, values: StatementValues): boolean {
    return this.statement(sql).run(values).changes !== 0;
  }

  private statement(sql: string): StatementSync {
    const known: StatementSync | undefined = this.statements.get(sql);
    if (known !== undefined) {
      return known;
    }

    const prepared: StatementSync = this.database.prepare(sql);
    // What is saved may have more properties than the history keeps, such as the fact that a call was made from.
    prepared.setAllowUnknownNamedParameters(true);
    this.statements.set(sql, prepared);

    return prepared;
  }
}
