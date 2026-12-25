import { Connection, LiveUpdates, News } from "./live-updates";

/** Stands in for the stream of the server and for the other pages. The test says what the page hears. */
export class LiveUpdatesInMemory implements LiveUpdates {
  /** How the page stands to the server now. */
  connection: Connection = "open";
  private readonly connectionListeners = new Set<() => void>();
  private readonly newsListeners = new Set<(news: News) => void>();

  /** Keeps the listener until it is called off. */
  onConnection = (listener: () => void): (() => void) => {
    this.connectionListeners.add(listener);

    return (): void => void this.connectionListeners.delete(listener);
  };

  /** Keeps the listener until it is called off. */
  onNews = (listener: (news: News) => void): (() => void) => {
    this.newsListeners.add(listener);

    return (): void => void this.newsListeners.delete(listener);
  };

  /** Changes this page as the real one does. There is no other page. */
  tellStopped = (): void => this.become("stopped");

  /** Changes how the page stands to the server. */
  become(connection: Connection): void {
    this.connection = connection;
    this.connectionListeners.forEach((listener: () => void): void => listener());
  }

  /** Lets the page hear that something has changed. */
  send(news: News): void {
    this.newsListeners.forEach((listener: (news: News) => void): void => listener(news));
  }
}
