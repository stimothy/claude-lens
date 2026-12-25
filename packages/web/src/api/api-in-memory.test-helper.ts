import { Api, SessionListPlace } from "./api";
import { SessionList } from "@claude-lens/contract";

/** Stands in for the server. Every request waits until the test answers it, so that a test decides the order of things. */
export class ApiInMemory implements Api {
  /** The place that each request asked for, the first one first. */
  readonly asked: SessionListPlace[] = [];
  private readonly waiting: PromiseWithResolvers<SessionList>[] = [];

  /** How many requests have no answer yet. */
  get inFlight(): number {
    return this.waiting.length;
  }

  /** Keeps the request until it is answered. */
  sessions(place: SessionListPlace): Promise<SessionList> {
    const answer: PromiseWithResolvers<SessionList> = Promise.withResolvers();
    this.asked.push(place);
    this.waiting.push(answer);

    return answer.promise;
  }

  /**
   * Answers the request that has waited longest.
   *
   * @throws An error if none waits.
   */
  answer(list: SessionList): void {
    this.nextWaiting().resolve(list);
  }

  /**
   * Lets the request fail that has waited longest.
   *
   * @throws An error if none waits.
   */
  fail(error: Error): void {
    this.nextWaiting().reject(error);
  }

  private nextWaiting(): PromiseWithResolvers<SessionList> {
    const answer: PromiseWithResolvers<SessionList> | undefined = this.waiting.shift();
    if (answer === undefined) {
      throw new Error("No request waits for an answer.");
    }

    return answer;
  }
}
