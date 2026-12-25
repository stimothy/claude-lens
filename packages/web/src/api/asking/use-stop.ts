import { MutationKey, useMutation, UseMutationResult } from "@tanstack/react-query";

import { ServerAnswers } from "./server-answers";
import { StopAnswer } from "@claude-lens/contract";

const STOP: MutationKey = ["stop"];

/** The wish to stop the server, as the page that offers it shows it. */
export interface StopWish {
  /** Why the server did not agree to the last wish, or `null` as long as nothing went wrong. */
  failure: Error | null;
  /** Asks the server to stop, unless a wish still waits for its answer. */
  stop: () => void;
  /** Forgets a failure, for when the wish is offered anew. One that still waits for its answer is not forgotten. */
  forgetFailure: () => void;
}

/**
 * Lets the user stop the server.
 *
 * @param server - Sends the wish.
 * @param onAgreed - Hears that the server has agreed. It stops right after that.
 */
export function useStop(server: ServerAnswers, onAgreed: () => void): StopWish {
  const { api, client }: ServerAnswers = server;
  const { error, mutate, reset }: UseMutationResult<StopAnswer, Error, undefined> = useMutation(
    { mutationKey: STOP, mutationFn: (): Promise<StopAnswer> => api.stop(), onSuccess: onAgreed },
    client,
  );

  // The last rendering can be older than a wish, so only the client knows whether one waits.
  function isWaiting(): boolean {
    return client.isMutating({ mutationKey: STOP }) > 0;
  }

  function stop(): void {
    if (!isWaiting()) {
      mutate(undefined);
    }
  }

  function forgetFailure(): void {
    if (!isWaiting()) {
      reset();
    }
  }

  return { failure: error, stop, forgetFailure };
}
