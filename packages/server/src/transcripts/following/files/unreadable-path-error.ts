/** Says that the operating system refused to read or to watch a file or a folder that is there. */
export class UnreadablePathError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "UnreadablePathError";
  /** What the operating system calls the failure, such as `EACCES`. */
  readonly code: string;

  /** Keeps the name of the failure, and the error itself as the cause. */
  constructor(code: string, options?: ErrorOptions) {
    super(`The operating system refused the access: ${code}.`, options);
    this.code = code;
  }
}
