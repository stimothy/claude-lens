import { ConversationFact, FactOwner, RunningTurn } from "../../../sessions";
import { CallFact, ConversationFactReading, PromptFact, RowContext } from "../../../transcripts";
import { StartedTurn } from "../turns";
import { SectionFacts } from "./section-facts";

/** Where a row of the conversation stands. */
export interface ConversationPlace {
  /** Whose the row is. */
  owner: FactOwner;
  /** The turn that is running there, which is the one that the row starts if it starts one. A copied row has none. */
  turn: RunningTurn | null;
  /** The turn that the row starts and that the history keeps, or `null` when there is none. */
  startedTurn: StartedTurn | null;
  /** The byte at which the row begins in its file, or `null` for a copied row, whose place there means nothing. */
  position: number | null;
}

/** Adds what a row of the conversation says to the lists of a section. */
export function addConversationFact(
  section: SectionFacts,
  { fact, context }: ConversationFactReading,
  place: ConversationPlace,
): void {
  const { owner, turn }: ConversationPlace = place;
  const { time, uuid: rowUuid }: RowContext = context;
  const happened: ConversationFact = { owner, turn, time };
  switch (fact.kind) {
    case "call":
      addCall(section, fact, place);
      break;
    case "toolResults":
      for (const result of fact.results) {
        section.toolResults.push({ ...result, owner, time });
      }
      break;
    case "apiError":
      section.apiErrors.push({ ...happened, rowUuid, requestId: fact.requestId, errorCode: fact.errorCode });
      break;
    case "prompt":
      addPrompt(section, fact, context, place);
      break;
    case "queuedMessage":
      section.messages.push({
        ...happened,
        rowUuid,
        kind: "queuedMessage",
        origin: fact.origin,
        promptSource: null,
        rowSource: null,
        ownPosition: null,
        followsRowUuid: context.parentUuid,
      });
      break;
    case "turnEnd":
      section.turnEnds.push({ ...happened, rowUuid, durationInMilliseconds: fact.durationInMilliseconds });
      break;
    case "compaction":
      section.compactions.push({
        ...happened,
        rowUuid,
        trigger: fact.trigger,
        tokensBefore: fact.tokensBefore,
        tokensAfter: fact.tokensAfter,
        droppedTokensSoFar: fact.droppedTokensSoFar,
        durationInMilliseconds: fact.durationInMilliseconds,
        wasPrepared: fact.wasPrepared,
      });
      break;
    case "recap":
      section.recaps.push({ ...happened, rowUuid, text: fact.text });
      break;
  }
}

function addCall(section: SectionFacts, call: CallFact, { owner, turn, position }: ConversationPlace): void {
  const { messageId, agentType, toolCalls }: CallFact = call;
  section.calls.push({
    owner,
    turn,
    time: call.time,
    messageId,
    requestId: call.requestId,
    model: call.model,
    skill: call.skill,
    stopReason: call.stopReason,
    effort: call.effort,
    tokens: call.tokens,
    thinkingTokens: call.thinkingTokens,
    speed: call.speed,
    processingPlace: call.processingPlace,
    serviceTier: call.serviceTier,
    webSearches: call.webSearches,
    unknownUsageParts: call.unknownUsageParts,
  });
  for (const toolCall of toolCalls) {
    section.toolCalls.push({ ...toolCall, messageId });
  }
  if (agentType !== null && position !== null) {
    section.agentTypes.push({ owner, agentType, position });
  }
}

function addPrompt(
  section: SectionFacts,
  prompt: PromptFact,
  { uuid, parentUuid, time }: RowContext,
  { owner, turn, startedTurn }: ConversationPlace,
): void {
  const { origin, promptSource, rowSource, turnPosition }: PromptFact = prompt;
  section.messages.push({
    owner,
    turn,
    time,
    rowUuid: uuid,
    kind: prompt.isCompactionSummary ? "compactionSummary" : "prompt",
    origin,
    promptSource,
    rowSource,
    ownPosition: turnPosition,
    followsRowUuid: parentUuid,
  });
  if (startedTurn !== null) {
    section.turns.push({
      ...startedTurn,
      promptIndex: turnPosition?.promptIndex ?? null,
      promptRowUuid: uuid,
      time,
      origin,
      promptSource,
      rowSource,
      initialText: prompt.initialText,
    });
  }
}
