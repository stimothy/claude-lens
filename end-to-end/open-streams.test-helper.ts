import { BrowserContext, expect, Page, Request } from "@playwright/test";

/** The streams of events that the pages of a browser have open at this moment. */
export class OpenStreams {
  private readonly requests = new Set<Request>();

  /** Follows the streams of every page that is opened in the context from now on. */
  constructor(context: BrowserContext) {
    context.on("request", (request: Request): void => {
      if (new URL(request.url()).pathname === "/api/events") {
        this.requests.add(request);
      }
    });
    context.on("requestfinished", (request: Request): void => void this.requests.delete(request));
    context.on("requestfailed", (request: Request): void => void this.requests.delete(request));
  }

  /** The page of each open stream. */
  pages(): Page[] {
    return [...this.requests]
      .map((request: Request): Page => request.frame().page())
      .filter((page: Page): boolean => !page.isClosed());
  }

  /**
   * Waits until exactly one stream is open, and tells which page has it. A page that hears nothing of the leader for 2
   * seconds takes its place, so on a busy computer any page can lead at any moment, and two for a short time.
   */
  async leader(): Promise<Page> {
    let pages: Page[] = [];
    await expect
      .poll((): number => {
        pages = this.pages();

        return pages.length;
      }, "the number of open streams")
      .toBe(1);

    return pages[0] as Page;
  }
}
