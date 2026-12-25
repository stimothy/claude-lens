import { QueryKey } from "@tanstack/react-query";

import { ServerAnswers } from "./server-answers";
import { ShownAnswer, useServerAnswer } from "./use-server-answer";
import { ReadingState } from "@claude-lens/contract";

/** The key of the state of the reading, for whoever learns that it has changed. */
export const READING_STATE_KEY: QueryKey = ["reading"];

/** Shows how the reading of the transcripts goes. */
export function useReadingState(server: ServerAnswers): ShownAnswer<ReadingState> {
  return useServerAnswer(server, READING_STATE_KEY, (): Promise<ReadingState> => server.api.reading());
}
