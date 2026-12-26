import { findModel, ModelCatalog, UnknownProperty } from "../../pricing";
import { LedgerCall } from "./ledger/ledger-call";
import { MissingPrice, SessionDetails, SessionModel, TokenUsage } from "@claude-lens/contract";

/** The part of what is told about a session that its calls alone decide, so that it holds until something is saved. */
export type SessionFigures = Pick<SessionDetails, "calls" | "missingPrices" | "models" | "usage">;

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
  add(call: LedgerCall): void {
    raise(this.callsOfModels, call.model);
    this.tokens.uncachedInput += call.uncachedInput;
    this.tokens.output += call.output;
    this.tokens.fiveMinuteCacheWrite += call.fiveMinuteCacheWrite;
    this.tokens.oneHourCacheWrite += call.oneHourCacheWrite;
    this.tokens.cacheRead += call.cacheRead;
    this.bite += call.bite;
    this.costInDollars += call.costInDollars;
    this.webSearches += call.webSearches;
    this.callsInDoubt += Number(call.isInDoubt);
    if (call.unknown !== null) {
      raise(this.callsWithoutPrice, call.unknown);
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
