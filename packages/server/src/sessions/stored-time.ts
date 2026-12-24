import { z } from "zod";

/** Reads a time as the history keeps it, in milliseconds since 1970, which can be missing. */
export const STORED_TIME: z.ZodType<Date | null> = z
  .int()
  .nullable()
  .transform((time: number | null): Date | null => (time === null ? null : new Date(time)));
