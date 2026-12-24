import { Migration } from "./migration";

/**
 * Every step that leads from an empty database to the current one, in the order in which they run.
 *
 * A database remembers only how many of them it has been through. Add a step at the end, and never change, move or
 * remove one that is merged: a database that has been through it would not notice.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    description: "create the tables of the history",
    // Times are milliseconds since 1970 in UTC. docs/design/0009-session-store.md explains the tables.
    sql: `
      CREATE TABLE session (
        id INTEGER PRIMARY KEY,
        claude_session_id TEXT NOT NULL UNIQUE,
        initial_prompt TEXT
      ) STRICT;

      -- The main conversation is the agent without a claude_agent_id.
      CREATE TABLE agent (
        id INTEGER PRIMARY KEY,
        session_id INTEGER NOT NULL REFERENCES session (id),
        claude_agent_id TEXT,
        started_at INTEGER,
        start_folder TEXT,
        start_branch TEXT,
        claude_version TEXT,
        entrypoint TEXT,
        session_kind TEXT,
        last_active_at INTEGER,
        UNIQUE (session_id, claude_agent_id)
      ) STRICT;
      -- To the constraint above, one NULL is never the same as another.
      CREATE UNIQUE INDEX agent_main_conversation ON agent (session_id) WHERE claude_agent_id IS NULL;

      CREATE TABLE turn (
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER NOT NULL,
        prompt_index INTEGER,
        prompt_row_uuid TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        origin TEXT,
        prompt_source TEXT,
        row_source TEXT,
        PRIMARY KEY (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE api_call (
        id INTEGER PRIMARY KEY,
        message_id TEXT NOT NULL UNIQUE,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        request_id TEXT,
        answered_at INTEGER NOT NULL,
        model TEXT NOT NULL,
        stop_reason TEXT,
        effort TEXT,
        uncached_input_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        five_minute_cache_write_tokens INTEGER NOT NULL,
        one_hour_cache_write_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        thinking_tokens INTEGER,
        speed TEXT,
        processing_place TEXT,
        service_tier TEXT,
        web_searches INTEGER,
        -- A JSON list of paths.
        unknown_usage_parts TEXT NOT NULL,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT;
      CREATE INDEX api_call_by_agent_and_time ON api_call (agent_id, answered_at);

      CREATE TABLE api_request (
        request_id TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        sent_at INTEGER NOT NULL,
        model TEXT NOT NULL,
        source TEXT NOT NULL,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE api_error (
        row_uuid TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        request_id TEXT,
        occurred_at INTEGER NOT NULL,
        error_code TEXT,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE session_worktree (
        id INTEGER PRIMARY KEY,
        session_id INTEGER NOT NULL REFERENCES session (id),
        path TEXT NOT NULL,
        name TEXT NOT NULL,
        branch TEXT,
        folder_before_entering TEXT NOT NULL,
        UNIQUE (session_id, path)
      ) STRICT;

      CREATE TABLE transcript_file (
        file_id TEXT PRIMARY KEY,
        path TEXT NOT NULL UNIQUE,
        read_bytes INTEGER NOT NULL,
        preceding_hash TEXT NOT NULL,
        is_inside_skipped_line INTEGER NOT NULL,
        reader_version INTEGER NOT NULL,
        running_turn_index INTEGER
      ) STRICT, WITHOUT ROWID;
    `,
  },
  {
    description: "add the tables for agents' parents, tool calls, messages, titles, cost totals and reading problems",
    sql: `
      ALTER TABLE agent ADD COLUMN agent_type TEXT;
      -- The byte at which the row that names the type begins, or -1 for the small file beside the transcript.
      ALTER TABLE agent ADD COLUMN agent_type_position INTEGER;
      -- What the agent is for, in the few words of whoever started it.
      ALTER TABLE agent ADD COLUMN description TEXT;
      -- Whoever owns this tool call is the parent.
      ALTER TABLE agent ADD COLUMN started_by_tool_use_id TEXT;
      ALTER TABLE agent ADD COLUMN depth INTEGER;

      ALTER TABLE api_call ADD COLUMN skill TEXT;

      ALTER TABLE transcript_file ADD COLUMN agent_id INTEGER REFERENCES agent (id);
      ALTER TABLE transcript_file ADD COLUMN running_turn_agent_id INTEGER REFERENCES agent (id);
      ALTER TABLE transcript_file ADD COLUMN read_rows INTEGER NOT NULL DEFAULT 0;

      -- What the reader did not understand. The rows of a file go with its row above and are written again after it.
      CREATE TABLE reading_problem (
        file_id TEXT NOT NULL REFERENCES transcript_file (file_id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        -- Empty for a row that does not even say its kind.
        name TEXT NOT NULL,
        row_count INTEGER NOT NULL,
        PRIMARY KEY (file_id, kind, name)
      ) STRICT, WITHOUT ROWID;

      -- A tool call and its result. Either can be saved first, so the values of both can be missing.
      CREATE TABLE tool_call (
        tool_use_id TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        api_call_id INTEGER REFERENCES api_call (id),
        name TEXT,
        skill TEXT,
        input_size INTEGER,
        answered_at INTEGER,
        is_error INTEGER,
        result_size INTEGER,
        -- A JSON list of kinds with their counts.
        other_result_parts TEXT,
        -- Holds only when the name is Agent.
        started_claude_agent_id TEXT
      ) STRICT, WITHOUT ROWID;
      CREATE INDEX tool_call_by_started_agent ON tool_call (started_claude_agent_id)
        WHERE started_claude_agent_id IS NOT NULL;

      CREATE TABLE message (
        row_uuid TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        kind TEXT NOT NULL,
        sent_at INTEGER NOT NULL,
        origin TEXT,
        prompt_source TEXT,
        row_source TEXT,
        -- The position that the row itself gives. The turn_index above is the turn that was running.
        own_turn_index INTEGER,
        own_prompt_index INTEGER,
        follows_row_uuid TEXT,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE turn_end (
        row_uuid TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        ended_at INTEGER NOT NULL,
        duration_in_milliseconds INTEGER,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE compaction (
        row_uuid TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        occurred_at INTEGER NOT NULL,
        set_off_by TEXT,
        tokens_before INTEGER,
        tokens_after INTEGER,
        dropped_tokens_so_far INTEGER,
        duration_in_milliseconds INTEGER,
        was_prepared INTEGER,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE recap (
        row_uuid TEXT PRIMARY KEY,
        agent_id INTEGER NOT NULL REFERENCES agent (id),
        turn_index INTEGER,
        written_at INTEGER NOT NULL,
        text TEXT,
        FOREIGN KEY (agent_id, turn_index) REFERENCES turn (agent_id, turn_index)
      ) STRICT, WITHOUT ROWID;

      -- A position is the byte at which the row begins in its file.
      CREATE TABLE session_title (
        session_id INTEGER NOT NULL REFERENCES session (id),
        source TEXT NOT NULL,
        title TEXT,
        position INTEGER NOT NULL,
        PRIMARY KEY (session_id, source)
      ) STRICT, WITHOUT ROWID;

      -- The origin is kept by its own ID, because its transcript may never have been read.
      CREATE TABLE session_origin (
        session_id INTEGER NOT NULL REFERENCES session (id),
        origin_claude_session_id TEXT NOT NULL,
        type TEXT,
        via TEXT,
        position INTEGER NOT NULL,
        PRIMARY KEY (session_id, origin_claude_session_id)
      ) STRICT, WITHOUT ROWID;

      -- What Claude Code itself counted. counted_since is -1 for a total that does not say when its count began.
      CREATE TABLE cost_total (
        session_id INTEGER NOT NULL REFERENCES session (id),
        counted_since INTEGER NOT NULL,
        cost_in_dollars REAL NOT NULL,
        is_cost_incomplete INTEGER,
        PRIMARY KEY (session_id, counted_since)
      ) STRICT, WITHOUT ROWID;

      CREATE TABLE model_cost (
        session_id INTEGER NOT NULL,
        counted_since INTEGER NOT NULL,
        model TEXT NOT NULL,
        uncached_input_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        five_minute_cache_write_tokens INTEGER NOT NULL,
        one_hour_cache_write_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        thinking_tokens INTEGER,
        web_searches INTEGER,
        cost_in_dollars REAL NOT NULL,
        PRIMARY KEY (session_id, counted_since, model),
        FOREIGN KEY (session_id, counted_since) REFERENCES cost_total (session_id, counted_since)
      ) STRICT, WITHOUT ROWID;
    `,
  },
];
