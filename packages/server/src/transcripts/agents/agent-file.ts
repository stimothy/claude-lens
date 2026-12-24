import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../rows/known-fields";
import { malformedFields, missingFields, OPTIONAL_COUNT, OPTIONAL_TEXT } from "../rows/raw-row";
import { isWithheld, qualifiedNameOrWithheld } from "../rows/row-name";
import { UnreadableAgentFileError } from "./unreadable-agent-file-error";

const AGENT_FILE_FIELDS: KnownFields = knownByName(
  "agentType",
  "description",
  "effort",
  "finished",
  "isBuiltIn",
  "launchedOnNamedModel",
  "model",
  "modelNotNamed",
  "pickedEffortModel",
  "requestNonInteractive",
  "requestShape",
  "revivedAt",
  "skillDenies",
  "spawnDepth",
  "spawnMode",
  "spawnedWithWorktree",
  "toolUseId",
  "worktreeBranch",
  "worktreePath",
);

const REPORTED_WHEN_MISSING = ["agentType", "toolUseId", "spawnDepth"] as const;

const AGENT_FILE: z.ZodType<AgentFile> = z.looseObject({
  agentType: OPTIONAL_TEXT,
  toolUseId: OPTIONAL_TEXT,
  spawnDepth: OPTIONAL_COUNT,
});

/** What the small file beside the transcript of an agent says about how the agent was started. */
export interface AgentFileReading {
  /** The type of the agent, or `<withheld>` when it does not look like the name of one. */
  agentType: string | null;
  /** The `toolUseId` of the tool call that started the agent. The agent that made this call is the parent. */
  toolUseId: string | null;
  /** How many agents deep it was started: 1 for an agent of the main conversation. */
  depth: number | null;
  /** The fields that are not known, and those above that the file lacks, each by its name. */
  unknownParts: string[];
}

interface AgentFile {
  agentType: string | null;
  toolUseId: string | null;
  spawnDepth: number | null;
}

/**
 * Reads the text of the small file that Claude Code keeps beside the transcript of an agent.
 *
 * It opens no file. The file names neither its agent nor its session, which only its path does. Claude Code describes the
 * task of the agent in it too, and that text is not handed on.
 *
 * @throws {@link UnreadableAgentFileError} if the text is no JSON object or if a field is malformed.
 */
export function readAgentFile(content: string): AgentFileReading {
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    // The error of JSON.parse quotes the text, which describes the work of the user, so it is not handed on as the cause.
    throw new UnreadableAgentFileError([]);
  }
  const file: z.ZodSafeParseResult<AgentFile> = AGENT_FILE.safeParse(json);
  if (!file.success) {
    throw new UnreadableAgentFileError(malformedFields(file.error).filter((field: string): boolean => field !== ""));
  }
  const { spawnDepth, toolUseId }: AgentFile = file.data;
  const agentType: string | null = file.data.agentType === null ? null : qualifiedNameOrWithheld(file.data.agentType);

  return {
    agentType,
    toolUseId,
    depth: spawnDepth,
    unknownParts: [
      ...missingFields(file.data, REPORTED_WHEN_MISSING),
      ...(isWithheld(agentType) ? ["agentType"] : []),
      ...unknownFields(file.data, AGENT_FILE_FIELDS),
    ],
  };
}
