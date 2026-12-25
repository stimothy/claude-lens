import { schemaOf, z } from "../../api";
import { Connection, News } from "../live-updates";

/**
 * The name of the lock and of the channel. Raise its number whenever `PAGE_MESSAGE` changes, so that pages of two builds
 * do not listen to each other: each build then has a leader of its own.
 */
export const SHARED_NAME = "claude-lens.events.1";

/** Checks a message, because the page that sent it can be one of another build. */
export const PAGE_MESSAGE: z.ZodType<PageMessage> = schemaOf<PageMessage>()(
  z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("connection"), connection: z.enum(["connecting", "lost", "open", "stopped"]) }),
    z.object({
      kind: z.literal("news"),
      news: z.discriminatedUnion("kind", [
        z.object({ kind: z.enum(["everything", "reading", "running"]) }),
        z.object({ kind: z.literal("sessions"), sessionIds: z.array(z.string()).nullable() }),
      ]),
    }),
    z.object({ kind: z.literal("opened") }),
    z.object({ kind: z.literal("hello") }),
    z.object({ kind: z.literal("stopped") }),
  ]),
);

/**
 * What a page tells the other pages of its browser. Any page can say two things:
 *
 * - `hello`: it asks whether there is a leader.
 * - `stopped`: the server has agreed to stop at its wish.
 */
export type PageMessage = LeadersMessage | PlainMessage<"hello"> | PlainMessage<"stopped">;

/** What only the leader tells. With `opened` it says that its stream is new, so nobody knows what happened before it. */
export type LeadersMessage = ConnectionMessage | NewsMessage | PlainMessage<"opened">;

/** The leader says how it stands to the server. */
export interface ConnectionMessage {
  /** Tells the kinds of messages apart. */
  kind: "connection";
  /** How the leader stands to the server. */
  connection: Connection;
}

/** The leader passes on what it has heard. */
export interface NewsMessage {
  /** Tells the kinds of messages apart. */
  kind: "news";
  /** What has changed. */
  news: News;
}

/** A message that says nothing more than its kind. */
export interface PlainMessage<Kind extends string> {
  /** Tells the kinds of messages apart. */
  kind: Kind;
}
