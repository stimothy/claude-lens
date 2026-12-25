import { Connection, News } from "../live-updates";
import { EventSourceListener } from "./event-source";
import { EndOfLockRequest, LockRequest } from "./leader-lock";
import { PageChannel } from "./page-channel";
import { PageMessage } from "./page-message";
import { runLater } from "./run-later";
import { SharedLiveUpdates, SharingParts } from "./shared-live-updates";

/** What is made up of the browser or the page. */
export interface PageOptions {
  /** Whether a person sees the page. */
  isVisible?: boolean;
  /** What the browser refuses to the page, or lacks. */
  without?: "channel" | "lock";
}

/** A browser that hands out one lock and carries messages at once. Its pages wait with the timers of the test. */
export class BrowserInMemory {
  /** Whether a free lock is given only when the test says so. A real browser never gives one before `request` has ended. */
  answersLater = false;
  /** The pages that have a request for the lock. The first one has the lock and the others wait. */
  readonly lockQueue: PageInMemory[] = [];
  /** All pages, also those that the user has left. */
  readonly pages: PageInMemory[] = [];

  /** The streams that are open or that their source opens again by itself, by the page that has each. */
  get pagesWithStream(): PageInMemory[] {
    return this.pages.filter(({ stream }: PageInMemory): boolean => stream !== null);
  }

  /** Opens a page, which takes part at once. */
  openPage(options: PageOptions = {}): PageInMemory {
    const page = new PageInMemory(this, options);
    this.pages.push(page);
    page.updates.start();

    return page;
  }

  /** Carries a message to every page but the one that sends it. */
  carry(message: unknown, sender?: PageInMemory): void {
    for (const page of this.pages) {
      if (page !== sender && !page.isFrozen) {
        page.hear(message);
      }
    }
  }
}

/** One page of the browser, with everything that it has heard. */
export class PageInMemory {
  /** What the test is about. */
  readonly updates: SharedLiveUpdates;
  /** All news, the first one first. */
  readonly news: News[] = [];
  /** Each new state of the connection, the first one first. */
  readonly connections: Connection[] = [];
  /** Who hears the stream, or `null` while the page has none. */
  stream: EventSourceListener | null = null;
  /** How many streams the page has opened so far. */
  openedStreams = 0;
  /** Whether a person sees the page. */
  isVisible: boolean;
  /** Whether the browser has stopped the page for now, so that it hears nothing. */
  isFrozen = false;
  /** Hears a message of another page. */
  hear: (message: unknown) => void = (): void => undefined;
  private readonly browser: BrowserInMemory;
  private lockRequest: LockRequest | null = null;

  /** Does nothing yet but listen. */
  constructor(browser: BrowserInMemory, { isVisible = true, without }: PageOptions) {
    this.browser = browser;
    this.isVisible = isVisible;
    this.updates = new SharedLiveUpdates({
      lock: { request: without === "lock" ? refuse : (request: LockRequest): (() => void) => this.askForLock(request) },
      channel: without === "channel" ? null : this.channel(),
      source: { open: (listener: EventSourceListener): (() => void) => this.openStream(listener) },
      runLater,
      isVisible: (): boolean => this.isVisible,
    } satisfies SharingParts);
    this.updates.onNews((news: News): void => void this.news.push(news));
    this.updates.onConnection((): void => void this.connections.push(this.updates.connection));
  }

  /** Lets the browser give the page the lock. */
  grantLock(): void {
    this.lockRequest?.onGranted();
  }

  /** Lets the browser drop the request of the page, or take the lock from it. */
  dropLockRequest(why: EndOfLockRequest = "interrupted"): void {
    const request: LockRequest | null = this.lockRequest;
    this.leaveLockQueue();
    request?.onEnded(why);
  }

  private askForLock(request: LockRequest): () => void {
    const { lockQueue }: BrowserInMemory = this.browser;
    if (lockQueue.includes(this)) {
      throw new Error("The page has two requests for the lock.");
    }

    this.lockRequest = request;
    const [holder]: (PageInMemory | undefined)[] = lockQueue;
    if (request.takeOver) {
      lockQueue.unshift(this);
      this.grantLock();
      if (holder?.isFrozen === false) {
        holder.dropLockRequest();
      }
    } else {
      lockQueue.push(this);
      if (holder === undefined && !this.browser.answersLater) {
        this.grantLock();
      }
    }

    return (): void => this.endLockRequest(request);
  }

  private endLockRequest(request: LockRequest): void {
    if (request !== this.lockRequest) {
      return;
    }
    const hadLock: boolean = this.browser.lockQueue[0] === this;
    this.leaveLockQueue();
    if (hadLock) {
      this.browser.lockQueue[0]?.grantLock();
    }
  }

  private leaveLockQueue(): void {
    const { lockQueue }: BrowserInMemory = this.browser;
    if (lockQueue.includes(this)) {
      lockQueue.splice(lockQueue.indexOf(this), 1);
    }
    this.lockRequest = null;
  }

  private openStream(listener: EventSourceListener): () => void {
    this.stream = listener;
    this.openedStreams += 1;

    return (): void => {
      if (this.stream === listener) {
        this.stream = null;
      }
    };
  }

  private channel(): PageChannel {
    return {
      post: (message: PageMessage): void => this.browser.carry(message, this),
      listen: (hear: (message: unknown) => void): void => {
        this.hear = hear;
      },
    };
  }
}

function refuse({ onEnded }: LockRequest): () => void {
  onEnded("refused");

  return (): void => undefined;
}
