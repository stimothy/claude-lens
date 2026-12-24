import { ReadingProgress } from "./reading-progress";
import { AgentFile } from "./session/agent-start";
import { TranscriptSection } from "./transcript-section";

/** The port to where the history of the sessions is kept. */
export interface SessionRepository {
  /**
   * Saves what a section says together with the progress of the reading, all of it or nothing.
   *
   * Saving something again changes nothing but what the later reading knows better. What has an ID stays with the agent
   * that it was first saved for, so a copy of a transcript adds nothing a second time. Only what was saved for the unknown
   * agent of a session goes over to an agent of the same session that is known.
   *
   * @throws Whatever the store reports when the section cannot be saved.
   */
  save(section: TranscriptSection): void;
  /**
   * Saves what the small files beside the transcripts of agents say, all of it or nothing. An agent need not be known.
   *
   * @throws Whatever the store reports when the files cannot be saved.
   */
  saveAgentFiles(files: AgentFile[]): void;
  /** Finds how far a file was read, or `null` if nothing of it was. */
  progressOf(fileId: string): ReadingProgress | null;
}
