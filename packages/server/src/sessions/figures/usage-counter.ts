import { CallCost, findModel, ModelCatalog, UnknownProperty } from "../../pricing";
import { RecordedCall } from "./ledger/recorded-call";
import { MissingPrice, SessionDetails, SessionModel, TokenUsage } from "@claude-lens/contract";

/** The part of what is told about a session that its calls alone decide, so that it holds until something is saved. */
export type SessionFigures = Pick<SessionDetails, "calls" | "missingPrices" | "models" | "usage">;

/** What a call costs, or what about it has no price. */
export type CallFigure = { isKnown: true; cost: CallCost } | { isKnown: false; unknown: UnknownProperty };

/** Adds up the calls of a session, which may come in any order. */
export class UsageCounter {
  private readonly catalog: ModelCatalog;
  private readonly callsOfModels = new Map<string, number>();
  private readonly callsWithoutPrice = new Map<UnknownProperty, number>();
  private readonly tokens: TokenUsage = {
    uncachedInput: 0,
    output: 0,
    fiveMinuteCacheWrite: 0,
    oneHourCacheWrite: 0,
    cacheRead: 0,
  };
  private bite = 0;
  private costInDollars = 0;
  private webSearches = 0;
  private callsInDoubt = 0;

  /** Takes the catalog, which has the names of the models. */
  constructor(catalog: ModelCatalog) {
    this.catalog = catalog;
  }

  /** Counts one more call. */
  add({ model, tokens, webSearches, isInDoubt }: RecordedCall, figure: CallFigure): void {
    raise(this.callsOfModels, model);
    this.tokens.uncachedInput += tokens.uncachedInput;
    this.tokens.output += tokens.output;
    this.tokens.fiveMinuteCacheWrite += tokens.fiveMinuteCacheWrite;
    this.tokens.oneHourCacheWrite += tokens.oneHourCacheWrite;
    this.tokens.cacheRead += tokens.cacheRead;
    this.webSearches += webSearches ?? 0;
    this.callsInDoubt += Number(isInDoubt);
    if (figure.isKnown) {
      this.bite += figure.cost.bite;
      this.costInDollars += figure.cost.costInDollars;
    } else {
      raise(this.callsWithoutPrice, figure.unknown);
    }
  }

  /** The figures of all calls so far. */
  soFar(): SessionFigures {
    return {
      calls: sumOf(this.callsOfModels),
      models: mostFrequentFirst(this.callsOfModels).map(([id]: [string, number]): SessionModel =>
        modelOf(id, this.catalog),
      ),
      usage: {
        bite: this.bite,
        costInDollars: this.costInDollars,
        tokens: { ...this.tokens },
        webSearches: this.webSearches,
        callsWithoutPrice: sumOf(this.callsWithoutPrice),
        callsInDoubt: this.callsInDoubt,
      },
      missingPrices: mostFrequentFirst(this.callsWithoutPrice).map(
        ([unknown, calls]: [UnknownProperty, number]): MissingPrice => ({ unknown, calls }),
      ),
    };
  }
}

/** Describes a model, whose name only the catalog knows. */
export function modelOf(id: string, catalog: ModelCatalog): SessionModel {
  return { id, name: findModel(catalog, id)?.name ?? null };
}

function raise<Name extends string>(counts: Map<Name, number>, name: Name): void {
  counts.set(name, (counts.get(name) ?? 0) + 1);
}

function sumOf(counts: ReadonlyMap<string, number>): number {
  return [...counts.values()].reduce((total: number, count: number): number => total + count, 0);
}

/** Puts names with the same count in the order of the alphabet, so that equal calls always give the same answer. */
function mostFrequentFirst<Name extends string>(counts: ReadonlyMap<Name, number>): [Name, number][] {
  return [...counts].sort(
    ([oneName, one]: [Name, number], [otherName, other]: [Name, number]): number =>
      other - one || (oneName < otherName ? -1 : 1),
  );
}
