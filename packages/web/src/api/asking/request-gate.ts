import { Query, QueryCacheNotifyEvent, QueryClient, QueryKey } from "@tanstack/react-query";

import { HistoryUnavailableError, NoAnswerError, ServerFailureError } from "../api-errors";

/** The key under which every answer is asked for again. */
export const EVERYTHING: QueryKey = [];

const RETRY_AFTER_MILLISECONDS = 5000;

/** What came while a request was in flight. After a failure of the server, only a doubt of the page asks once more. */
type Wish = "doubt" | "event";

/**
 * Starts every request after the first one of something that is shown, and keeps to one request in flight for each answer.
 * A reason to ask that comes during a request is a wish. It belongs to the answer and is asked once the request has ended,
 * whether that was in vain or not. No request is ever cancelled.
 *
 * It asks only for what something shows, because the library itself asks when something begins to be shown.
 */
export class RequestGate {
  private readonly client: QueryClient;
  private readonly mayAskByItself: () => boolean;
  private readonly wishes = new WeakMap<Query, Wish>();

  /**
   * Follows the requests of a client from here on.
   *
   * @param client - Holds the answers and sends the requests.
   * @param mayAskByItself - Whether the page may ask at this moment without being told to by the user, which a hidden page
   * may not. Whoever says no here calls `askAgain` when it is over.
   */
  constructor(client: QueryClient, mayAskByItself: () => boolean) {
    this.client = client;
    this.mayAskByItself = mayAskByItself;
    client.getQueryCache().subscribe((event: QueryCacheNotifyEvent): void => this.follow(event));
  }

  /**
   * Asks again because the page or the user doubts what is shown, such as when the page becomes visible.
   *
   * @param questions - How the keys of the answers begin. `EVERYTHING` reaches them all.
   */
  askAgain(questions: QueryKey): void {
    for (const query of this.queriesOf(questions)) {
      if (isInFlight(query)) {
        this.wishes.set(query, "doubt");
      } else {
        this.ask(query);
      }
    }
  }

  /**
   * Asks again because the server has told of a change. After a failure of the server it does not, because each request
   * would fail and be logged there again.
   *
   * @param questions - How the keys of the answers begin that the change is about.
   */
  askForNews(questions: QueryKey): void {
    for (const query of this.queriesOf(questions)) {
      if (isInFlight(query)) {
        this.wishes.set(query, this.wishes.get(query) ?? "event");
      } else if (this.mayAskByItself() && !hasServerFailed(query)) {
        this.ask(query);
      }
    }
  }

  private queriesOf(questions: QueryKey): Query[] {
    return this.client.getQueryCache().findAll({ queryKey: questions });
  }

  private ask({ queryKey }: Query): void {
    // Without cancelRefetch, the library would cancel a request that is in flight.
    void this.client.refetchQueries({ queryKey, exact: true, type: "active" }, { cancelRefetch: false });
  }

  private follow(event: QueryCacheNotifyEvent): void {
    // The event itself says nothing of the type of its query.
    const query: Query | undefined = this.client.getQueryCache().get(event.query.queryHash);
    if (query === undefined || event.type !== "updated") {
      return;
    }

    if (event.action.type === "fetch") {
      this.wishes.delete(query);
    } else if (event.action.type === "success" || event.action.type === "error") {
      this.goOnAfter(query);
    }
  }

  private goOnAfter(query: Query): void {
    const wish: Wish | undefined = this.wishes.get(query);
    if (wish === "doubt" || (wish === "event" && !hasServerFailed(query))) {
      this.askByItself(query);
    } else if (canSucceedLater(query)) {
      this.retryLater(query);
    }
  }

  private retryLater(query: Query): void {
    const failure: Error | null = query.state.error;

    setTimeout((): void => {
      // Another failure or an answer since then means that another request has gone out meanwhile.
      if (query.state.error === failure) {
        this.askByItself(query);
      }
    }, RETRY_AFTER_MILLISECONDS);
  }

  private askByItself(query: Query): void {
    if (this.mayAskByItself()) {
      this.ask(query);
    }
  }
}

function isInFlight(query: Query): boolean {
  return query.state.fetchStatus !== "idle";
}

function hasServerFailed(query: Query): boolean {
  return query.state.error instanceof ServerFailureError;
}

function canSucceedLater(query: Query): boolean {
  return query.state.error instanceof HistoryUnavailableError || query.state.error instanceof NoAnswerError;
}
