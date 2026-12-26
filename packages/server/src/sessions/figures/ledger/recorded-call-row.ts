import { z } from "zod";

import { shortNameOrWithheld } from "../../../disclosure";
import { RecordedCall } from "./recorded-call";

const COUNT: z.ZodType<number> = z.int();
const NAME: z.ZodType<string | null> = z.string().nullable();

const COLUMNS: z.ZodType<RecordedCallColumns> = z.object({
  callKey: COUNT,
  time: COUNT,
  // The reader stores it as it stands in the transcript, where any text can take its place.
  model: z.string().transform(shortNameOrWithheld),
  uncachedInput: COUNT,
  output: COUNT,
  fiveMinuteCacheWrite: COUNT,
  oneHourCacheWrite: COUNT,
  cacheRead: COUNT,
  speed: NAME,
  processingPlace: NAME,
  serviceTier: NAME,
  webSearches: COUNT.nullable(),
  isInDoubt: z.literal([0, 1]),
});

/** Checks a row that has the columns of `RECORDED_CALL_COLUMNS` and makes a call of it. */
export const RECORDED_CALL_ROW: z.ZodType<RecordedCallRow> = COLUMNS.transform(recordedCallOf);

/** A call as a query gives it. */
export interface RecordedCallRow {
  /** The key by which the history knows the call. */
  callKey: number;
  /** What the figures need of it. */
  call: RecordedCall;
}

type RecordedCallColumns = Omit<RecordedCall, "isInDoubt" | "time" | "tokens"> &
  RecordedCall["tokens"] & { callKey: number; time: number; isInDoubt: 0 | 1 };

function recordedCallOf(row: RecordedCallColumns): RecordedCallRow {
  const {
    callKey,
    time,
    model,
    speed,
    processingPlace,
    serviceTier,
    webSearches,
    isInDoubt,
    ...tokens
  }: RecordedCallColumns = row;
  const call: RecordedCall = {
    time: new Date(time),
    model,
    tokens,
    speed,
    processingPlace,
    serviceTier,
    webSearches,
    isInDoubt: isInDoubt === 1,
  };

  return { callKey, call };
}
