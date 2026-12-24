/** Says that the server cannot start with the configuration it was given. */
export class ConfigurationError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "ConfigurationError";
}
