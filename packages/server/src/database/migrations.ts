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
        -- Text, because it can be larger than a safe integer.
        inode TEXT PRIMARY KEY,
        path TEXT NOT NULL UNIQUE,
        read_bytes INTEGER NOT NULL,
        preceding_hash TEXT NOT NULL,
        is_inside_skipped_line INTEGER NOT NULL,
        reader_version INTEGER NOT NULL,
        running_turn_index INTEGER
      ) STRICT, WITHOUT ROWID;
    `,
  },
];
