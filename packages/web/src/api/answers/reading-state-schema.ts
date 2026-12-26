import { MOMENT } from "./moment";
import { schemaOf } from "./schema-of";
import { z } from "./zod";
import {
  AgentFileProblem,
  Excerpt,
  FileSetAside,
  FollowingProblem,
  ReadingFailure,
  ReadingState,
} from "@claude-lens/contract";

const FAILURE: z.ZodType<ReadingFailure> = schemaOf<ReadingFailure>()(
  z.object({ errorClass: z.string(), code: z.string().nullable(), message: z.string().nullable(), time: MOMENT }),
);
const FILES_SET_ASIDE: z.ZodType<Excerpt<FileSetAside>> = schemaOf<Excerpt<FileSetAside>>()(
  z.object({
    items: z.array(z.object({ sessionId: z.string(), agentId: z.string().nullable(), failure: FAILURE })),
    total: z.number(),
  }),
);
const PROBLEMS: z.ZodType<Excerpt<FollowingProblem>> = schemaOf<Excerpt<FollowingProblem>>()(
  z.object({
    items: z.array(
      z.object({
        kind: z.enum([
          "agentFileTooLong",
          "notAFile",
          "notWatched",
          "symbolicLink",
          "unknownFile",
          "unreadableFile",
          "unreadableFolder",
        ]),
        code: z.string().nullable(),
        sessionId: z.string().nullable(),
        since: MOMENT,
      }),
    ),
    total: z.number(),
  }),
);
const AGENT_FILE_PROBLEMS: z.ZodType<Excerpt<AgentFileProblem>> = schemaOf<Excerpt<AgentFileProblem>>()(
  z.object({
    items: z.array(
      z.object({
        kind: z.enum(["unknownPart", "unreadableFile", "unsavedFile"]),
        name: z.string().nullable(),
        files: z.number(),
      }),
    ),
    total: z.number(),
  }),
);

/** Checks how the reading of the transcripts goes. */
export const READING_STATE: z.ZodType<ReadingState> = schemaOf<ReadingState>()(
  z.object({
    activity: z.enum(["following", "paused", "reading", "stopped"]),
    pausedBy: FAILURE.nullable(),
    transcriptsFolder: z.enum(["missing", "present"]),
    filesSetAside: FILES_SET_ASIDE,
    problems: PROBLEMS,
    agentFileProblems: AGENT_FILE_PROBLEMS,
    noticeFailure: z.object({ failure: FAILURE, count: z.number() }).nullable(),
  }),
);
