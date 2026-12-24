/** Says that there is no whole build of the web app, so the server has no page to show. */
export class WebAppMissingError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "WebAppMissingError";
}
