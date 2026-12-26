/**
 * Saves how far a file was read. It replaces the row of the file and that of the path, which a file that has taken
 * another one's place leaves behind. The problems of a replaced row go with it.
 */
export const SAVE_PROGRESS = `
  INSERT OR REPLACE INTO transcript_file (
    file_id, path, read_bytes, preceding_hash, is_inside_skipped_line, reader_version, running_turn_index,
    running_turn_agent_id, agent_id, read_rows
  )
  VALUES (
    $fileId, $path, $offset, $precedingHash, $insideSkippedLine, $readerVersion, $runningTurnIndex,
    $runningTurnAgentKey, $agentKey, $readRows
  )
`;

/** Saves a problem of a file, after its progress. One that is listed twice is added up. */
export const SAVE_PROBLEM = `
  INSERT INTO reading_problem (file_id, kind, name, row_count)
  VALUES ($fileId, $kind, $name, $rowCount)
  ON CONFLICT (file_id, kind, name) DO UPDATE SET row_count = row_count + excluded.row_count
`;

/** Finds how far a file was read, with the conversation of the turn that was running there and the prompt that started it. */
export const FIND_PROGRESS = `
  SELECT file_id AS fileId, path, read_bytes AS offset, preceding_hash AS precedingHash,
    is_inside_skipped_line AS insideSkippedLine, reader_version AS readerVersion, read_rows AS readRows,
    running_turn_index AS turnIndex, session.claude_session_id AS turnSessionId, agent.claude_agent_id AS turnAgentId,
    turn.prompt_row_uuid AS promptRowUuid, message.own_turn_index AS ownTurnIndex,
    message.follows_row_uuid AS followsRowUuid
  FROM transcript_file
  LEFT JOIN agent ON agent.id = running_turn_agent_id
  LEFT JOIN session ON session.id = agent.session_id
  LEFT JOIN turn ON turn.agent_id = running_turn_agent_id AND turn.turn_index = running_turn_index
  LEFT JOIN message ON message.row_uuid = turn.prompt_row_uuid
  WHERE file_id = $fileId
`;

/** Finds the problems of a file. */
export const FIND_PROBLEMS = `
  SELECT kind, name, row_count AS rowCount FROM reading_problem WHERE file_id = $fileId ORDER BY kind, name
`;
