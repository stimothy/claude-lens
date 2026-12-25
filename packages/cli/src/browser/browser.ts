/** Opens pages in the browser that the user has chosen for the system. */
export interface Browser {
  /**
   * Opens a page.
   *
   * @throws {@link BrowserNotOpenedError} if the system has nothing that opens it, or if that fails.
   */
  open(address: string): Promise<void>;
}

/** Says that a page could not be opened, so that the user has to open it. */
export class BrowserNotOpenedError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "BrowserNotOpenedError";

  /** Carries the error of the system when there is one. */
  constructor(options?: ErrorOptions) {
    super("The browser could not be opened.", options);
  }
}
