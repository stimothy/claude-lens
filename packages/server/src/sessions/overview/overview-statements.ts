import { UNKNOWN_AGENT_ID } from "../fact-owner";
import { RECORDED_CALL_COLUMNS } from "../figures/slice-statements";

// An agent that has started and not yet done anything is as new as its start.
const LAST_ACTIVITY = "max(coalesce(last_active_at, started_at))";

/**
 * Finds the keys of the sessions that follow a place in the list. It looks at every agent, because no index knows the
 * latest activity of a session. A session without a time counts as earlier than any other.
 */
export const LIST_SESSION_KEYS = `
  SELECT session_id AS id
  FROM (SELECT session_id, coalesce(${LAST_ACTIVITY}, $noTime) AS time FROM agent GROUP BY session_id)
  WHERE (time, session_id) < ($time, $sessionKey)
  ORDER BY time DESC, session_id DESC
  LIMIT $limit
`;

/** Finds the key of a session. */
export const FIND_SESSION_KEY = "SELECT id FROM session WHERE claude_session_id = $sessionId";

/** Finds what is known about a session as a whole. */
export const FIND_SESSION_FACTS = `
  SELECT id AS sessionKey, claude_session_id AS sessionId,
    (SELECT title FROM session_title WHERE session_id = session.id AND source = 'custom') AS customTitle,
    (SELECT title FROM session_title WHERE session_id = session.id AND source = 'generated') AS generatedTitle,
    (SELECT folder_before_entering FROM session_worktree WHERE session_id = session.id ORDER BY id LIMIT 1)
      AS folderBeforeWorktree,
    (SELECT start_folder FROM agent WHERE session_id = session.id AND claude_agent_id IS NULL) AS startFolder,
    (SELECT min(started_at) FROM agent WHERE session_id = session.id) AS startedAt,
    (SELECT ${LAST_ACTIVITY} FROM agent WHERE session_id = session.id) AS lastActiveAt
  FROM session WHERE id = $sessionKey
`;

/** Counts the agents of a session that are known by their ID. */
export const COUNT_AGENTS = `
  SELECT count(*) AS count FROM agent
  WHERE session_id = $sessionKey AND claude_agent_id IS NOT NULL AND claude_agent_id <> '${UNKNOWN_AGENT_ID}'
`;

/** Finds the last call of the main conversation, from the end of the index over the agent and the time. */
export const FIND_LAST_MAIN_CALL = `
  SELECT ${RECORDED_CALL_COLUMNS}
  FROM api_call
  WHERE agent_id = (SELECT id FROM agent WHERE session_id = $sessionKey AND claude_agent_id IS NULL)
  ORDER BY answered_at DESC, id DESC
  LIMIT 1
`;

/**
 * Counts the rows of a session that were not understood. It starts from the problems, of which there are few, because no
 * index leads from an agent to its files.
 */
export const COUNT_PROBLEM_ROWS = `
  SELECT coalesce(sum(row_count), 0) AS count
  FROM reading_problem
  CROSS JOIN transcript_file ON transcript_file.file_id = reading_problem.file_id
  CROSS JOIN agent ON agent.id = transcript_file.agent_id
  WHERE kind IN ('unknownRow', 'unreadableRow') AND agent.session_id = $sessionKey
`;
