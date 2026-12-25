import { z } from "zod";

import { FORM_OF_ID } from "./build/build-id";
import { ServerHealth } from "@claude-lens/contract";

const SERVER_HEALTH: z.ZodType<ServerHealth> = z.object({
  name: z.literal("claude-lens"),
  // Is shown in a terminal, where another text could do more than be read.
  build: z.string().regex(FORM_OF_ID).nullable(),
  startedAt: z.string(),
  processId: z.number(),
  webApp: z.enum(["missing", "ready"]),
});

/** Reads what a server answered about its health, or gives `null` when the answer is not that of claude-lens. */
export function readServerHealth(text: string): ServerHealth | null {
  try {
    return SERVER_HEALTH.parse(JSON.parse(text));
  } catch {
    // Any program can listen on a port, so an answer in another form is nothing unusual.
    return null;
  }
}
