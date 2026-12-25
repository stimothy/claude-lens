import { z } from "./zod";

/** Checks a moment in the form of ISO 8601. */
export const MOMENT: z.ZodType<string> = z.string().refine((text: string): boolean => !Number.isNaN(Date.parse(text)));
