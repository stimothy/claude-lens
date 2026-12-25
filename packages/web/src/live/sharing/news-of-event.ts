import { schemaOf, z } from "../../api";
import { News } from "../live-updates";
import { BareEvent, LiveEvents, SessionsEvent } from "@claude-lens/contract";

const SESSIONS_EVENT: z.ZodType<SessionsEvent> = schemaOf<SessionsEvent>()(
  z.object({ sessionIds: z.array(z.string()).nullable() }),
);
const BARE_EVENT: z.ZodType<BareEvent> = schemaOf<BareEvent>()(z.object({}));

/** Checks the data of an event and says what they tell. When they tell nothing that this page knows, anything can be meant. */
export function newsOfEvent(kind: keyof LiveEvents, data: string): News {
  try {
    const content: unknown = JSON.parse(data);

    return kind === "sessions" ? { kind, ...SESSIONS_EVENT.parse(content) } : { kind, ...BARE_EVENT.parse(content) };
  } catch {
    return { kind: "everything" };
  }
}
