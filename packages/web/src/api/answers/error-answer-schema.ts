import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { ErrorAnswer } from "@claude-lens/contract";

/** Checks why the server could not do what was asked. */
export const ERROR_ANSWER: z.ZodType<ErrorAnswer> = schemaOf<ErrorAnswer>()(
  z.object({
    error: z.enum([
      "history-unavailable",
      "internal-error",
      "json-only",
      "not-found",
      "stopping",
      "too-large",
      "too-many-streams",
    ]),
  }),
);
