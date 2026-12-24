import { ReadingProgress } from "./reading-progress";
import { SessionRepository } from "./session-repository";
import { TranscriptSection } from "./transcript-section";

/** Keeps the history of the sessions, for those who read it from the transcripts. */
export class SessionService {
  private readonly history: SessionRepository;

  /** Takes the port to where the history is kept. */
  constructor(history: SessionRepository) {
    this.history = history;
  }

  /**
   * Saves what was read of a transcript and how far the reading came, all of it or nothing. The same section can be
   * saved any number of times.
   *
   * @throws Whatever the store reports when the section cannot be saved.
   */
  save(section: TranscriptSection): void {
    this.history.save(section);
  }

  /**
   * Finds where the reading of a file has to go on, or `null` if it has to start over.
   *
   * It starts over when nothing of the file was read, and when an older reader read it, because the current one may read
   * more from the same rows.
   */
  resumeFrom(fileId: string, readerVersion: number): ReadingProgress | null {
    const progress: ReadingProgress | null = this.history.progressOf(fileId);

    return progress !== null && progress.readerVersion >= readerVersion ? progress : null;
  }
}
