import { BrowserContext, expect, Page, Request, Response } from "@playwright/test";

/** The streams of events that the pages of a browser have at this moment. */
export class OpenStreams {
  private readonly requests = new Set<Request>();
  private readonly answered = new Set<Request>();

  /** Follows the streams of every page that is opened in the context from now on. */
  constructor(context: BrowserContext) {
    context.on("request", (request: Request): void => {
      if (new URL(request.url()).pathname === "/api/events") {
        this.requests.add(request);
      }
    });
    context.on("response", (response: Response): void => {
      if (response.status() === 200) {
        this.answered.add(response.request());
      }
    });
    context.on("requestfinished", (request: Request): void => void this.requests.delete(request));
    context.on("requestfailed", (request: Request): void => void this.requests.delete(request));
  }

  /** The page of each stream that was asked for and has not ended, also of one that the server has not answered yet. */
  pages(): Page[] {
    return this.pagesOf([...this.requests]);
  }

  /** The page of each of these streams that the server has opened. */
  openPages(): Page[] {
    return this.pagesOf([...this.requests].filter((request: Request): boolean => this.answered.has(request)));
  }

  /**
   * Waits until there is exactly one stream and it is open, and tells which page has it. A page that hears nothing of the
   * leader for 2 seconds takes its place, so on a busy computer any page can lead at any moment, and two for a short time.
   */
  async leader(): Promise<Page> {
    let open: Page[] = [];
    await expect
      .poll((): number[] => {
        open = this.openPages();

        return [this.pages().length, open.length];
      }, "the number of streams, and how many of them are open")
      .toEqual([1, 1]);

    return open[0] as Page;
  }

  private pagesOf(requests: Request[]): Page[] {
    return requests
      .map((request: Request): Page => request.frame().page())
      .filter((page: Page): boolean => !page.isClosed());
  }
}
