import { Connection, isCutOff, LiveUpdates, News } from "../live-updates";
import { EventSourcePort } from "./event-source";
import { EndOfLockRequest, LeaderLock } from "./leader-lock";
import { newsOfEvent } from "./news-of-event";
import { PageChannel } from "./page-channel";
import { LeadersMessage, PAGE_MESSAGE, PageMessage } from "./page-message";
import { RunLater } from "./run-later";

/** How long a page waits, in milliseconds. */
export const WAITS: Waits = { answerOfTheLeader: 2000, nextStream: 5000, nextHello: 30_000 };

/** The waits of a page, which a test can make shorter. */
export interface Waits {
  /** How long a page waits for the leader to answer before it takes its place. */
  answerOfTheLeader: number;
  /** How long after a source has given up the leader opens another one. */
  nextStream: number;
  /** How often a page looks whether there still is a leader. */
  nextHello: number;
}

/** What a page needs of its browser to share a stream. */
export interface SharingParts {
  /** Decides which page is the leader. */
  lock: LeaderLock;
  /** Reaches the other pages, or `null` if the browser has nothing for it. */
  channel: PageChannel | null;
  /** Opens the stream of the leader. */
  source: EventSourcePort;
  /** Waits. */
  runLater: RunLater;
  /** Tells whether a person can see the page. */
  isVisible: () => boolean;
}

/**
 * What a page is among the pages of its browser.
 *
 * - `leader`: it holds the lock, has the one stream and passes on what it hears.
 * - `follower`: it waits for the lock and listens to the leader.
 * - `loner`: the browser cannot share, so the page has a stream of its own.
 * - `away`: the page has not begun, or the user has left it.
 */
type Role = "away" | "follower" | "leader" | "loner";

/**
 * Shares one stream of events among all pages of a browser, which opens only six connections to one address. The page
 * that holds a lock is the leader. When it goes, the browser gives the lock to the next page.
 *
 * Asking the server too often is harmless, and a change that is missed shows old figures for good. Whenever something can
 * have been missed, it therefore tells `everything`.
 */
export class SharedLiveUpdates implements LiveUpdates {
  /** @inheritDoc */
  onConnection = (listener: () => void): (() => void) => addTo(this.connectionListeners, listener);
  /** @inheritDoc */
  onNews = (listener: (news: News) => void): (() => void) => addTo(this.newsListeners, listener);
  private readonly parts: SharingParts;
  private readonly waits: Waits;
  private readonly connectionListeners = new Set<() => void>();
  private readonly newsListeners = new Set<(news: News) => void>();
  private role: Role = "away";
  private currentConnection: Connection = "connecting";
  private endLockRequest: () => void = doNothing;
  // Closes the stream, or cancels the wait for the next one.
  private endStream: () => void = doNothing;
  private cancelNextHello: () => void = doNothing;
  private cancelTakeOver: (() => void) | null = null;

  /** Listens to the other pages at once and does nothing else until `start`. */
  constructor(parts: SharingParts, waits: Waits = WAITS) {
    this.parts = parts;
    this.waits = waits;
    parts.channel?.listen((message: unknown): void => this.hear(message));
  }

  /** @inheritDoc */
  get connection(): Connection {
    return this.currentConnection;
  }

  /** @inheritDoc */
  tellStopped(): void {
    this.changeConnection("stopped");
    this.parts.channel?.post({ kind: "stopped" });
  }

  /** Begins to take part, when the page is loaded or when the browser brings it back. */
  start(): void {
    if (this.parts.channel === null) {
      this.goAlone();
      return;
    }
    this.role = "follower";
    this.askForLock(false);
    this.greet();
    this.greetFromTimeToTime();
  }

  /** Asks whether there is a leader, if somebody sees the page, and takes its place if none answers. */
  greet(): void {
    if (this.role !== "follower" || !this.parts.isVisible()) {
      return;
    }
    this.cancelTakeOver ??= this.parts.runLater((): void => {
      this.cancelTakeOver = null;
      this.askForLock(true);
    }, this.waits.answerOfTheLeader);
    this.parts.channel?.post({ kind: "hello" });
  }

  /** Steps down, when the user leaves the page. The browser may bring it back later. */
  leave(): void {
    this.role = "away";
    this.endLockRequest();
    this.endStream();
    this.cancelNextHello();
    this.stopWaitingForLeader();
  }

  private greetFromTimeToTime(): void {
    this.cancelNextHello = this.parts.runLater((): void => {
      this.greet();
      this.greetFromTimeToTime();
    }, this.waits.nextHello);
  }

  // Ends the request before it, so that the page never has two.
  private askForLock(takeOver: boolean): void {
    this.endLockRequest();
    this.endLockRequest = this.parts.lock.request({
      takeOver,
      onGranted: (): void => this.lead(),
      onEnded: (why: EndOfLockRequest): void => this.goOnWithoutLock(why),
    });
  }

  private lead(): void {
    this.role = "leader";
    this.stopWaitingForLeader();
    // The others hear from their leader before its stream is open, so that no second one takes the lock over.
    this.passOn({ kind: "connection", connection: this.currentConnection });
    this.openStream();
  }

  private goOnWithoutLock(why: EndOfLockRequest): void {
    if (why === "refused") {
      this.goAlone();
      return;
    }
    this.endStream();
    this.role = "follower";
    this.askForLock(false);
    // What this page knows of the stream is as old as its own one, and it may have told the others of it. The answer of
    // the leader sets all of them right, so also a page that nobody sees says this hello. It takes nobody's place after it.
    this.parts.channel?.post({ kind: "hello" });
    this.tell({ kind: "everything" });
  }

  private goAlone(): void {
    this.role = "loner";
    this.stopWaitingForLeader();
    this.openStream();
  }

  private openStream(): void {
    this.endStream = this.parts.source.open({
      onOpen: (): void => {
        this.passOn({ kind: "opened" });
        this.goOnWithOpenStream();
      },
      onLoss: (hasGivenUp: boolean): void => {
        this.goOnWithoutStream();
        this.passOn({ kind: "connection", connection: this.currentConnection });
        if (hasGivenUp) {
          this.endStream = this.parts.runLater((): void => this.openStream(), this.waits.nextStream);
        }
      },
      onEvent: (...event: Parameters<typeof newsOfEvent>): void => {
        const news: News = newsOfEvent(...event);
        this.passOn({ kind: "news", news });
        this.tell(news);
      },
    });
  }

  private passOn(message: LeadersMessage): void {
    if (this.role === "leader") {
      this.parts.channel?.post(message);
    }
  }

  private hear(received: unknown): void {
    if (this.role === "away") {
      return;
    }
    const { data: message }: { data?: PageMessage } = PAGE_MESSAGE.safeParse(received);
    if (message === undefined) {
      this.tell({ kind: "everything" });
    } else if (message.kind === "hello") {
      this.answerHello();
    } else if (message.kind === "stopped") {
      this.changeConnection("stopped");
    } else if (this.role === "follower") {
      this.stopWaitingForLeader();
      this.follow(message);
    }
  }

  // A page that has just been loaded comes from a server that runs, so a leader that is cut off does not wait any longer.
  private answerHello(): void {
    if (this.role !== "leader") {
      return;
    }
    this.passOn({ kind: "connection", connection: this.currentConnection });
    if (isCutOff(this.currentConnection)) {
      this.endStream();
      this.openStream();
    }
  }

  private follow(message: LeadersMessage): void {
    if (message.kind === "news") {
      this.tell(message.news);
    } else if (message.kind === "opened") {
      this.goOnWithOpenStream();
    } else if (message.connection === "open" && this.currentConnection !== "open") {
      // This page has not heard when the stream was opened, and so perhaps not what came after.
      this.goOnWithOpenStream();
    } else if (message.connection === "lost") {
      this.goOnWithoutStream();
    } else if (message.connection === "stopped") {
      this.changeConnection("stopped");
    }
  }

  private goOnWithOpenStream(): void {
    this.changeConnection("open");
    this.tell({ kind: "everything" });
  }

  // After a stop, it is no news that the stream is gone too.
  private goOnWithoutStream(): void {
    if (this.currentConnection !== "stopped") {
      this.changeConnection("lost");
    }
  }

  private stopWaitingForLeader(): void {
    this.cancelTakeOver?.();
    this.cancelTakeOver = null;
  }

  private changeConnection(connection: Connection): void {
    if (connection !== this.currentConnection) {
      this.currentConnection = connection;
      this.connectionListeners.forEach((listener: () => void): void => listener());
    }
  }

  private tell(news: News): void {
    this.newsListeners.forEach((listener: (news: News) => void): void => listener(news));
  }
}

function addTo<Listener>(listeners: Set<Listener>, listener: Listener): () => void {
  listeners.add(listener);

  return (): void => {
    listeners.delete(listener);
  };
}

function doNothing(): void {
  // Nothing is there yet that would have to end.
}
