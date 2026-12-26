import { DatabaseSync, SQLInputValue, StatementSync } from "node:sqlite";
import { z } from "zod";

import { inWriteTransaction } from "../database";
import { ApiCall } from "./calls/api-call";
import { FIND_CALL_IN_DOUBT, SAVE_CALL, SAVE_ERROR, SAVE_REQUEST } from "./calls/call-statements";
import { ToolResult } from "./calls/tool-call";
import {
  SAVE_TOOL_CALL,
  SAVE_TOOL_RESULT,
  TAKE_OVER_TOOL_CALLS,
  TAKE_OVER_TOOL_RESULT,
} from "./calls/tool-call-statements";
import { Compaction } from "./conversation/compaction";
import { ConversationFact, RunningTurn } from "./conversation/conversation-fact";
import {
  SAVE_COMPACTION,
  SAVE_INITIAL_PROMPT,
  SAVE_MESSAGE,
  SAVE_RECAP,
  SAVE_TURN,
  SAVE_TURN_END,
} from "./conversation/conversation-statements";
import { Message } from "./conversation/message";
import { Turn } from "./conversation/turn";
import { FactOwner, RowOrigin } from "./fact-owner";
import { reachHistory } from "./history-access";
import { NumberedPrompt, ReadingProblem, ReadingProgress, StoredProgress } from "./reading-progress";
import { SessionRepository } from "./session-repository";
import { AgentFile, AgentStart } from "./session/agent-start";
import {
  ADD_AGENT,
  ADD_SESSION,
  FIND_AGENT,
  FIND_SESSION,
  SAVE_AGENT_TYPE,
  SAVE_DESCRIPTION,
  SAVE_LAST_ACTIVITY,
  SAVE_PARENT_LINK,
  SAVE_START,
  SAVE_START_OF_COPY,
} from "./session/agent-statements";
import { FIND_PROBLEMS, FIND_PROGRESS, SAVE_PROBLEM, SAVE_PROGRESS } from "./session/progress-statements";
import { CostTotal } from "./session/session-facts";
import { SAVE_COST_TOTAL, SAVE_MODEL_COST, SAVE_ORIGIN, SAVE_TITLE, SAVE_WORKTREE } from "./session/session-statements";
import { TranscriptSection } from "./transcript-section";

// No row of a transcript begins before its first byte, so every type that a transcript names holds over the small file.
const AGENT_FILE_POSITION = -1;

// A total that does not say when its count began still needs a key, and NULL is never the same as another NULL.
const NO_COUNT_START = -1;

const KEY_ROW: z.ZodType<{ id: number }> = z.object({ id: z.int() });

const PROGRESS_ROW: z.ZodType<ProgressRow> = z.object({
  fileId: z.string(),
  path: z.string(),
  offset: z.int(),
  precedingHash: z.string(),
  insideSkippedLine: z.int().transform((flag: number): boolean => flag === 1),
  readerVersion: z.int(),
  readRows: z.int(),
  turnIndex: z.int().nullable(),
  turnSessionId: z.string().nullable(),
  turnAgentId: z.string().nullable(),
  promptRowUuid: z.string().nullable(),
  ownTurnIndex: z.int().nullable(),
  followsRowUuid: z.string().nullable(),
});

const PROBLEM_ROW: z.ZodType<ReadingProblem> = z.object({
  kind: z.enum(["unknownPart", "unknownRow", "unreadableRow"]),
  name: z.string().transform((name: string): string | null => (name === "" ? null : name)),
  rowCount: z.int(),
});

type StatementValues = Record<string, SQLInputValue>;

type ProgressRow = Omit<ReadingProgress, "problems" | "runningTurn"> & {
  turnIndex: number | null;
  turnSessionId: string | null;
  turnAgentId: string | null;
  promptRowUuid: string | null;
  ownTurnIndex: number | null;
  followsRowUuid: string | null;
};

/** The rows that a fact belongs to, by their keys in the database. */
interface OwnerKeys {
  sessionKey: number;
  agentKey: number;
}

/** What is remembered while one section is saved, so that not every fact has to ask the database for it. */
interface Saving {
  owners: Map<string, OwnerKeys>;
  /** The latest time at which each agent did something, by the key of the agent. */
  lastActivity: Map<number, number>;
}

/** Keeps the history in the SQLite database. */
export class DatabaseSessionRepository implements SessionRepository {
  private readonly database: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();

  /** Takes a connection to a database whose tables are up to date, as `openDatabase` returns it. */
  constructor(database: DatabaseSync) {
    this.database = database;
  }

  /** @inheritDoc */
  save(section: TranscriptSection): void {
    this.saveTogether((): void => {
      const saving: Saving = { owners: new Map(), lastActivity: new Map() };
      this.saveConversation(section, saving);
      this.saveCalls(section, saving);
      this.saveSessionFacts(section, saving);
      for (const [agentKey, time] of saving.lastActivity) {
        this.write(SAVE_LAST_ACTIVITY, { agentKey, time });
      }
      this.saveProgress(section, saving);
    });
  }

  /** @inheritDoc */
  saveAgentFiles(files: AgentFile[]): void {
    this.saveTogether((): void => {
      for (const { sessionId, agentId, agentType, description, toolUseId, depth } of files) {
        const { agentKey }: OwnerKeys = this.keysOf(sessionId, agentId);
        if (agentType !== null) {
          this.write(SAVE_AGENT_TYPE, { agentKey, agentType, position: AGENT_FILE_POSITION });
        }
        if (description !== undefined) {
          this.write(SAVE_DESCRIPTION, { agentKey, description });
        }
        this.write(SAVE_PARENT_LINK, { agentKey, toolUseId, depth });
      }
    });
  }

  /** @inheritDoc */
  progressOf(fileId: string): StoredProgress | null {
    return reachHistory((): StoredProgress | null => this.findProgress(fileId));
  }

  private saveTogether(work: () => void): void {
    reachHistory((): void => inWriteTransaction(this.database, work));
  }

  private findProgress(fileId: string): StoredProgress | null {
    const row: unknown = this.statement(FIND_PROGRESS).get({ fileId });
    if (row === undefined) {
      return null;
    }
    const {
      turnIndex,
      turnSessionId,
      turnAgentId,
      promptRowUuid: rowUuid,
      ownTurnIndex: ownIndex,
      followsRowUuid,
      ...progress
    }: ProgressRow = PROGRESS_ROW.parse(row);
    const runningPrompt: NumberedPrompt | null =
      rowUuid === null || ownIndex === null ? null : { rowUuid, ownIndex, followsRowUuid };

    return {
      ...progress,
      runningTurn:
        turnIndex === null || turnSessionId === null ? null : runningTurn(turnIndex, turnSessionId, turnAgentId),
      runningPrompt,
      problems: PROBLEM_ROW.array().parse(this.statement(FIND_PROBLEMS).all({ fileId })),
    };
  }

  private saveConversation(section: TranscriptSection, saving: Saving): void {
    for (const start of section.starts) {
      this.saveStart(start, saving);
    }
    // The turns come first, because everything after them can refer to one.
    for (const turn of section.turns) {
      this.saveTurn(turn, saving);
    }
    for (const message of section.messages) {
      this.saveMessage(message, saving);
    }
    for (const { owner, turn, time, ...turnEnd } of section.turnEnds) {
      this.saveActivity(SAVE_TURN_END, { owner, turn, time }, turnEnd, saving);
    }
    for (const compaction of section.compactions) {
      this.saveCompaction(compaction, saving);
    }
    for (const { owner, turn, time, ...recap } of section.recaps) {
      this.saveFact(SAVE_RECAP, { owner, turn, time }, recap, saving);
    }
  }

  private saveCalls(section: TranscriptSection, saving: Saving): void {
    const sessionsWithTakeover = new Set<number>();
    for (const call of section.calls) {
      if (this.isTakeover(call, saving)) {
        sessionsWithTakeover.add(this.ownerKeys(call.owner, saving).sessionKey);
      }
      this.saveCall(call, saving);
    }
    // The tool calls follow the calls, whose owners they take: first those that were saved earlier, then the new ones.
    for (const sessionKey of sessionsWithTakeover) {
      this.write(TAKE_OVER_TOOL_CALLS, { sessionKey });
    }
    for (const { toolUseId, messageId, name, skill, inputSize } of section.toolCalls) {
      this.write(SAVE_TOOL_CALL, { toolUseId, messageId, name, skill, inputSize });
    }
    for (const result of section.toolResults) {
      this.saveToolResult(result, saving);
    }
    for (const { owner, turn, time, ...request } of section.requests) {
      this.saveActivity(SAVE_REQUEST, { owner, turn, time }, request, saving);
    }
    for (const { owner, turn, time, ...error } of section.apiErrors) {
      this.saveActivity(SAVE_ERROR, { owner, turn, time }, error, saving);
    }
  }

  private saveSessionFacts(section: TranscriptSection, saving: Saving): void {
    for (const { owner, agentType, position } of section.agentTypes) {
      this.write(SAVE_AGENT_TYPE, { ...this.ownerKeys(owner, saving), agentType, position });
    }
    for (const { sessionId, agentType, position } of section.mainAgentTypes) {
      this.write(SAVE_AGENT_TYPE, { ...this.rememberedKeys(sessionId, null, saving), agentType, position });
    }
    for (const { sessionId, ...worktree } of section.worktrees) {
      this.write(SAVE_WORKTREE, { ...worktree, ...this.rememberedKeys(sessionId, null, saving) });
    }
    for (const { sessionId, ...title } of section.titles) {
      this.write(SAVE_TITLE, { ...title, ...this.rememberedKeys(sessionId, null, saving) });
    }
    for (const { sessionId, ...origin } of section.origins) {
      this.write(SAVE_ORIGIN, { ...origin, ...this.rememberedKeys(sessionId, null, saving) });
    }
    for (const total of section.costTotals) {
      this.saveCostTotal(total, saving);
    }
  }

  private saveStart({ owner, isFromCopy, time, ...start }: AgentStart, saving: Saving): void {
    this.write(isFromCopy ? SAVE_START_OF_COPY : SAVE_START, {
      ...start,
      ...this.ownerKeys(owner, saving),
      time: time.getTime(),
    });
  }

  private saveTurn({ owner, time, initialText, ...turn }: Turn, saving: Saving): void {
    // Nobody knows which conversation of the session it would be a turn of.
    if (!owner.isKnown) {
      return;
    }
    const running: RunningTurn = { owner, turnIndex: turn.turnIndex };
    const startsTheTurn: boolean = this.saveActivity(SAVE_TURN, { owner, turn: running, time }, turn, saving);
    if (startsTheTurn && owner.agentId === null && turn.turnIndex === 1) {
      this.write(SAVE_INITIAL_PROMPT, { ...this.ownerKeys(owner, saving), initialText });
    }
  }

  private saveMessage({ owner, turn, time, ownPosition, ...message }: Message, saving: Saving): void {
    const values: StatementValues = {
      ...message,
      ownTurnIndex: ownPosition?.turnIndex ?? null,
      ownPromptIndex: ownPosition?.promptIndex ?? null,
    };
    this.saveFact(SAVE_MESSAGE, { owner, turn, time }, values, saving);
  }

  private saveCompaction({ owner, turn, time, wasPrepared, ...compaction }: Compaction, saving: Saving): void {
    const values: StatementValues = { ...compaction, wasPrepared: asNumber(wasPrepared) };
    this.saveActivity(SAVE_COMPACTION, { owner, turn, time }, values, saving);
  }

  private saveCall({ owner, turn, time, tokens, unknownUsageParts, ...call }: ApiCall, saving: Saving): void {
    const values: StatementValues = { ...call, ...tokens, unknownUsageParts: JSON.stringify(unknownUsageParts) };
    this.saveActivity(SAVE_CALL, { owner, turn, time }, values, saving);
  }

  /** Tells whether a call belongs to the unknown agent so far and goes over to its owner once it is saved. */
  private isTakeover({ owner, messageId }: ApiCall, saving: Saving): boolean {
    const { sessionKey }: OwnerKeys = this.ownerKeys(owner, saving);

    return owner.isKnown && this.statement(FIND_CALL_IN_DOUBT).get({ messageId, sessionKey }) !== undefined;
  }

  private saveToolResult({ owner, time, isError, otherParts, ...result }: ToolResult, saving: Saving): void {
    const keys: OwnerKeys = this.ownerKeys(owner, saving);
    const values: StatementValues = {
      ...result,
      ...keys,
      time: time.getTime(),
      isError: asNumber(isError),
      otherParts: JSON.stringify(otherParts),
    };
    const isTaken: boolean = this.write(SAVE_TOOL_RESULT, values);
    const isTakenOver: boolean = this.write(TAKE_OVER_TOOL_RESULT, values);
    // It is what this conversation did, even when the tool call belongs to another one of the session.
    if (isTaken || isTakenOver) {
      rememberActivity(keys, time, saving);
    }
  }

  private saveCostTotal(
    { sessionId, countedSince, isCostIncomplete, models, costInDollars }: CostTotal,
    saving: Saving,
  ): void {
    const { sessionKey }: OwnerKeys = this.rememberedKeys(sessionId, null, saving);
    const count: StatementValues = { sessionKey, countedSince: countedSince?.getTime() ?? NO_COUNT_START };
    this.write(SAVE_COST_TOTAL, { ...count, costInDollars, isCostIncomplete: asNumber(isCostIncomplete) });
    for (const { tokens, ...model } of models) {
      this.write(SAVE_MODEL_COST, { ...model, ...tokens, ...count });
    }
  }

  private saveProgress({ sessionId, agentId, progress }: TranscriptSection, saving: Saving): void {
    const { problems, runningTurn: turn, insideSkippedLine, ...values }: ReadingProgress = progress;
    const isTurnKnown: boolean = turn !== null && turn.owner.isKnown;
    this.write(SAVE_PROGRESS, {
      ...values,
      insideSkippedLine: asNumber(insideSkippedLine),
      agentKey: this.rememberedKeys(sessionId, agentId, saving).agentKey,
      runningTurnIndex: turn !== null && isTurnKnown ? turn.turnIndex : null,
      runningTurnAgentKey: turn !== null && isTurnKnown ? this.ownerKeys(turn.owner, saving).agentKey : null,
    });
    // Replacing the progress took the problems of the file away, so they are written after it.
    for (const { kind, name, rowCount } of problems) {
      this.write(SAVE_PROBLEM, { fileId: progress.fileId, kind, name: name ?? "", rowCount });
    }
  }

  /** Saves something that an agent did, and tells whether it was taken, which that of another one is not. */
  private saveActivity(sql: string, fact: ConversationFact, values: StatementValues, saving: Saving): boolean {
    const isTaken: boolean = this.saveFact(sql, fact, values, saving);
    if (isTaken) {
      rememberActivity(this.ownerKeys(fact.owner, saving), fact.time, saving);
    }

    return isTaken;
  }

  /** Saves something that happened in a conversation, and tells whether it was taken. */
  private saveFact(sql: string, fact: ConversationFact, values: StatementValues, saving: Saving): boolean {
    return this.write(sql, {
      ...values,
      ...this.ownerKeys(fact.owner, saving),
      time: fact.time.getTime(),
      turnIndex: turnIndexOf(fact),
    });
  }

  private ownerKeys(owner: FactOwner, saving: Saving): OwnerKeys {
    return this.rememberedKeys(owner.sessionId, owner.agentId, saving);
  }

  private rememberedKeys(sessionId: string, agentId: string | null, { owners }: Saving): OwnerKeys {
    const owner: string = JSON.stringify([sessionId, agentId]);
    const known: OwnerKeys | undefined = owners.get(owner);
    if (known !== undefined) {
      return known;
    }

    const keys: OwnerKeys = this.keysOf(sessionId, agentId);
    owners.set(owner, keys);

    return keys;
  }

  private keysOf(sessionId: string, agentId: string | null): OwnerKeys {
    this.write(ADD_SESSION, { sessionId });
    const sessionKey: number = this.key(FIND_SESSION, { sessionId });
    this.write(ADD_AGENT, { sessionKey, agentId });

    return { sessionKey, agentKey: this.key(FIND_AGENT, { sessionKey, agentId }) };
  }

  private key(sql: string, values: StatementValues): number {
    return KEY_ROW.parse(this.statement(sql).get(values)).id;
  }

  /** Runs a statement and tells whether it wrote a row. */
  private write(sql: string, values: StatementValues): boolean {
    return this.statement(sql).run(values).changes !== 0;
  }

  private statement(sql: string): StatementSync {
    const known: StatementSync | undefined = this.statements.get(sql);
    if (known !== undefined) {
      return known;
    }

    const prepared: StatementSync = this.database.prepare(sql);
    // What is saved may have more properties than the history keeps, such as the fact that a call was made from.
    prepared.setAllowUnknownNamedParameters(true);
    this.statements.set(sql, prepared);

    return prepared;
  }
}

// A turn belongs to the conversation that started it. Another one has no turn of this number, and the whole section
// could then not be saved.
function turnIndexOf({ owner, turn }: ConversationFact): number | null {
  return turn !== null && owner.isKnown && turn.owner.equals(owner) ? turn.turnIndex : null;
}

// Only the turn of a conversation that is known was saved, so its agent is certain here.
function runningTurn(turnIndex: number, sessionId: string, agentId: string | null): RunningTurn {
  const row: RowOrigin = { sessionId, agentId, isSidechain: agentId !== null, isAgentInDoubt: false };

  return { owner: FactOwner.ofConversationRow(row, { sessionId, agentId }), turnIndex };
}

function rememberActivity({ agentKey }: OwnerKeys, date: Date, { lastActivity }: Saving): void {
  const time: number = date.getTime();
  lastActivity.set(agentKey, Math.max(time, lastActivity.get(agentKey) ?? time));
}

function asNumber(flag: boolean | null): number | null {
  return flag === null ? null : Number(flag);
}
