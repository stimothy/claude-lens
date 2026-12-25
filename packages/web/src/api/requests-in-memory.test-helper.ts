/** The requests of one kind. Each waits until the test answers it, so that a test decides the order of things. */
export class RequestsInMemory<Question, Answer> {
  /** What each request asked for, the first one first. */
  readonly asked: Question[] = [];
  private readonly waiting: PromiseWithResolvers<Answer>[] = [];

  /** How many requests have no answer yet. */
  get inFlight(): number {
    return this.waiting.length;
  }

  /** Keeps the request until it is answered. */
  ask(question: Question): Promise<Answer> {
    const answer: PromiseWithResolvers<Answer> = Promise.withResolvers();
    this.asked.push(question);
    this.waiting.push(answer);

    return answer.promise;
  }

  /**
   * Answers the request that has waited longest.
   *
   * @throws An error if none waits.
   */
  answer(answer: Answer): void {
    this.nextWaiting().resolve(answer);
  }

  /**
   * Lets the request fail that has waited longest.
   *
   * @throws An error if none waits.
   */
  fail(error: Error): void {
    this.nextWaiting().reject(error);
  }

  private nextWaiting(): PromiseWithResolvers<Answer> {
    const answer: PromiseWithResolvers<Answer> | undefined = this.waiting.shift();
    if (answer === undefined) {
      throw new Error("No request waits for an answer.");
    }

    return answer;
  }
}
