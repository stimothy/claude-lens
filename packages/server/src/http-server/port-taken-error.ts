/** Says that the server cannot listen, because another program has its port. */
export class PortTakenError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "PortTakenError";

  /** Names the port and carries the error of Node.js. */
  constructor(port: number, cause: unknown) {
    super(
      `Another program already uses the port ${port}. ` +
        'Choose another one with --port, or in the settings of claude-lens, such as {"port": 25368}.',
      { cause },
    );
  }
}
