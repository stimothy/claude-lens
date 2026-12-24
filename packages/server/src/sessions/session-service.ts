import { ReadingProgress } from "./reading-progress";
import { SessionRepository } from "./session-repository";
import { AgentFile } from "./session/agent-start";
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
   * @throws `HistoryUnavailableError` if the history cannot be written for now. The same section can be saved later.
   * @throws Whatever else the store reports when it refuses what the section says, which it does each time.
   */
  save(section: TranscriptSection): void {
    this.history.save(section);
  }

  /**
   * Saves what the small files beside the transcripts of agents say, all of it or nothing. The same files can be saved any
   * number of times, before or after the transcripts of their agents.
   *
   * @throws `HistoryUnavailableError` if the history cannot be written for now. The same files can be saved later.
   * @throws Whatever else the store reports when it refuses what the files say, which it does each time.
   */
  saveAgentFiles(files: AgentFile[]): void {
    this.history.saveAgentFiles(files);
  }

  /**
   * Finds where the reading of a file has to go on, or `null` if it has to start over.
   *
   * It starts over when nothing of the file was read, and when an older reader read it, because the current one may read
   * more from the same rows.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   * @throws Whatever else the store reports when it does not understand the stored progress.
   */
  resumeFrom(fileId: string, readerVersion: number): ReadingProgress | null {
    const progress: ReadingProgress | null = this.history.progressOf(fileId);

    return progress !== null && progress.readerVersion >= readerVersion ? progress : null;
  }
}
