import { MOMENT } from "./moment";
import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { SeriesFigure, SessionSeries } from "@claude-lens/contract";

const SERIES_FIGURE: z.ZodType<SeriesFigure> = schemaOf<SeriesFigure>()(
  z.object({ sum: z.number(), highest: z.number(), runningTotal: z.number() }),
);

/** Checks what the server tells about the calls of one session over time. */
export const SESSION_SERIES: z.ZodType<SessionSeries> = schemaOf<SessionSeries>()(
  z.object({
    axis: z.literal("time"),
    from: MOMENT.nullable(),
    to: MOMENT.nullable(),
    bucketLengthInMilliseconds: z.number().nullable(),
    doubtsBefore: z.object({ callsWithoutPrice: z.number(), callsInDoubt: z.number() }),
    buckets: z.array(
      z.object({
        startsAt: MOMENT,
        calls: z.number(),
        callsWithoutPrice: z.number(),
        callsInDoubt: z.number(),
        bite: SERIES_FIGURE,
        costInDollars: SERIES_FIGURE,
      }),
    ),
  }),
);
