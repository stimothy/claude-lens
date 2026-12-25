import { FollowingProblem } from "./following-problem";
import { FilePart, FileState, FileWatch, ListedFile, TranscriptFiles, TranscriptListing } from "./transcript-files";
import { FollowedFile, followedFileAt } from "./transcript-path";
import { UnreadablePathError } from "./unreadable-path-error";

// Many more lists than any test needs.
const MOST_LISTS = 1000;

interface MadeUpFile {
  fileId: string;
  content: Buffer;
  modifiedAt: bigint;
}

interface MadeUpWatch {
  onHint: (path: string | null) => void;
  onFailure: (error: UnreadablePathError) => void;
}

/** A folder of transcripts that exists only in memory and changes only when a test changes it. */
export class MadeUpTranscriptFiles implements TranscriptFiles {
  /** The path of every read so far, in order. */
  readonly reads: string[] = [];
  /** How many bytes each read asked for. */
  readonly readLengths: number[] = [];
  /** What every list reports as passed over. */
  problems: FollowingProblem[] = [];
  /** How often the files were listed. */
  timesListed = 0;
  /** Whether the made-up platform can watch files at all. */
  canBeWatched = true;
  /** The code with which a watch is refused, or `null` to allow it. */
  watchRefusal: string | null = null;
  /** Whether the next changes happen too soon after each other for the file system to give them different times. */
  isTimeStandingStill = false;
  /** How many bytes every read gives at most, as if the file ended there after all. */
  mostBytesPerRead: number = Infinity;
  /** Runs in the middle of every list, after the files were found. */
  duringList: () => void = (): void => undefined;
  /** Runs before every read, while the file is still as it was listed. */
  beforeRead: () => void = (): void => undefined;
  private readonly files = new Map<string, MadeUpFile>();
  private readonly refusals = new Map<string, Error>();
  private runningWatch: MadeUpWatch | null = null;
  private fileIds = 0;
  private changes = 0n;

  /** Whether a watch is running. */
  get isWatched(): boolean {
    return this.runningWatch !== null;
  }

  /**
   * Writes a file from its start. A file that is there keeps its identity, unless another one is given.
   *
   * Bytes are kept as they are and not copied, because a copy of a very long line takes long on a busy machine. A test
   * must not change them afterwards.
   */
  write(path: string, content: string | Buffer, fileId?: string): void {
    this.changes += this.isTimeStandingStill ? 0n : 1n;
    this.files.set(path, {
      fileId: fileId ?? this.files.get(path)?.fileId ?? this.newFileId(),
      content: typeof content === "string" ? Buffer.from(content) : content,
      modifiedAt: this.changes,
    });
  }

  /** Adds to the end of a file. */
  append(path: string, added: string): void {
    this.write(path, Buffer.concat([this.file(path).content, Buffer.from(added)]));
  }

  /** Puts another file in the place of one, as a rename does. */
  replace(path: string, content: string): void {
    this.write(path, content, this.newFileId());
  }

  /** Gives a file another path. */
  move(from: string, to: string): void {
    this.files.set(to, this.file(from));
    this.files.delete(from);
  }

  /** Removes a file and tells which identity it had. */
  remove(path: string): string {
    const { fileId }: MadeUpFile = this.file(path);
    this.files.delete(path);

    return fileId;
  }

  /** Lets every read of a file fail from now on. */
  refuse(path: string, error: Error): void {
    this.refusals.set(path, error);
  }

  /** Lets every read of a file fail from now on as the system refuses it. */
  refuseAccess(path: string, code: string): void {
    this.refuse(path, new UnreadablePathError(code));
  }

  /** Lets a file be read again. */
  allow(path: string): void {
    this.refusals.delete(path);
  }

  /** Says that something changed, as an event of the operating system does. */
  hint(path: string | null): void {
    this.runningWatch?.onHint(path);
  }

  /** Lets the running watch fail. */
  failWatch(code: string): void {
    this.runningWatch?.onFailure(new UnreadablePathError(code));
  }

  /**
   * Finds the files that a test has written. After very many lists it never answers again: code that lists without ever
   * waiting would otherwise keep the process busy for good, because nothing made-up lets the event loop have its turn, and
   * not even the time limit of the test could end it.
   */
  async list(): Promise<TranscriptListing> {
    this.timesListed += 1;
    if (this.timesListed > MOST_LISTS) {
      return new Promise((): void => undefined);
    }
    const files: ListedFile[] = [...this.files].map(([path, file]: [string, MadeUpFile]): ListedFile => {
      const followed: FollowedFile | null = followedFileAt(path);
      if (followed === null) {
        throw new Error(`No followed file can lie at ${path}.`);
      }

      return { file: followed, state: stateOf(file) };
    });
    this.duringList();

    return Promise.resolve({ files, problems: this.problems });
  }

  /**
   * Reads what a test has written.
   *
   * @throws the error that a test gave for the file.
   */
  async read(path: string, from: number, length: number): Promise<FilePart | null> {
    this.reads.push(path);
    this.readLengths.push(length);
    this.beforeRead();
    const refusal: Error | undefined = this.refusals.get(path);
    if (refusal !== undefined) {
      throw refusal;
    }
    const file: MadeUpFile | undefined = this.files.get(path);

    return Promise.resolve(
      file === undefined
        ? null
        : { state: stateOf(file), bytes: file.content.subarray(from, from + Math.min(length, this.mostBytesPerRead)) },
    );
  }

  /**
   * Keeps whom to call.
   *
   * @throws {@link UnreadablePathError} if a test refuses the watch.
   */
  watch(onHint: (path: string | null) => void, onFailure: (error: UnreadablePathError) => void): FileWatch | null {
    if (!this.canBeWatched) {
      return null;
    }
    if (this.watchRefusal !== null) {
      throw new UnreadablePathError(this.watchRefusal);
    }
    const started: MadeUpWatch = { onHint, onFailure };
    this.runningWatch = started;

    return {
      close: (): void => {
        this.runningWatch = null;
      },
    };
  }

  private file(path: string): MadeUpFile {
    const file: MadeUpFile | undefined = this.files.get(path);
    if (file === undefined) {
      throw new Error(`There is no file at ${path}.`);
    }

    return file;
  }

  private newFileId(): string {
    this.fileIds += 1;

    return `file-${this.fileIds}`;
  }
}

function stateOf(file: MadeUpFile): FileState {
  return { fileId: file.fileId, size: file.content.length, modifiedAt: file.modifiedAt };
}
