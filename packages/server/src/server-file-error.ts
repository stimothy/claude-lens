/** Says that a server cannot tell where it is found, so that no command could stop it. */
export class ServerFileError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "ServerFileError";

  /** Names the file and carries the error of the system. */
  constructor(file: string, cause: unknown) {
    super(`${file} cannot be written, so claude-lens stop and claude-lens status would not find the server.`, {
      cause,
    });
  }
}
