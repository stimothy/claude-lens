import { ReadingProgress } from "./reading-progress";
import { TranscriptSection } from "./transcript-section";

/** The port to where the history of the sessions is kept. */
export interface SessionRepository {
  /**
   * Saves what a section says together with the progress of the reading, all of it or nothing.
   *
   * Saving something again changes nothing but what the later reading knows better. A call, a request or an error stays
   * with the agent that it was first saved for, so a copy of a transcript adds none a second time.
   *
   * @throws Whatever the store reports when the section cannot be saved.
   */
  save(section: TranscriptSection): void;
  /** Finds how far a file was read, or `null` if nothing of it was. */
  progressOf(fileId: string): ReadingProgress | null;
}
