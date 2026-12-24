import { ModelPrice } from "../model-price";
import { promptTokens, TokenCounts } from "../token-counts";
import { CatalogModel, DatedPrice, ModelCatalog, undatedModelId } from "./model-catalog";

/** Everything the price of an API call depends on, with the texts as the transcript has them. */
export interface PricedCall {
  /** The ID of the model that answered, with or without a date at its end. */
  model: string;
  /**
   * When the call was made, which decides which of the model's prices applies.
   *
   * It has to be a valid date. An invalid one is not noticed, and the call gets the oldest price.
   */
  time: Date;
  /** The tokens, because some models charge more for a long prompt. */
  tokens: TokenCounts;
  /** How fast the answer was asked for, or null if the transcript does not say. */
  speed: string | null;
  /** Where the call was allowed to be processed, or null if the transcript does not say. */
  processingPlace: string | null;
  /** The class of service that the call was billed as, or null if the transcript does not say. */
  serviceTier: string | null;
}

/** The property of a call that the catalog has no price for. */
export type UnknownProperty = "model" | "speed" | "processingPlace" | "serviceTier";

/** The price of a call, or what about the call the catalog does not know. */
export type CallPrice = { isKnown: true; price: ModelPrice } | { isKnown: false; unknown: UnknownProperty };

/** Finds what a model charged for a call at the time of the call. What the catalog does not hold is never guessed. */
export function priceCall(catalog: ModelCatalog, call: PricedCall): CallPrice {
  const modelId: string = undatedModelId(call.model);
  const model: CatalogModel | undefined = catalog.models.find((known: CatalogModel): boolean => known.id === modelId);
  if (model === undefined) {
    return { isKnown: false, unknown: "model" };
  }

  const price: DatedPrice = priceAt(model.prices, call.time);
  const { multipliers }: DatedPrice = price;
  const speed: number | undefined = multiplierFor(call.speed, "standard", "fast", multipliers.fastMode);
  if (speed === undefined) {
    return { isKnown: false, unknown: "speed" };
  }
  const place: number | undefined = placeMultiplier(call.processingPlace, multipliers.usProcessing);
  if (place === undefined) {
    return { isKnown: false, unknown: "processingPlace" };
  }
  const tier: number | undefined = multiplierFor(call.serviceTier, "standard", "batch", multipliers.batch);
  // Fast mode is not offered in a batch, so the two together have no price.
  if (tier === undefined || (call.speed === "fast" && call.serviceTier === "batch")) {
    return { isKnown: false, unknown: "serviceTier" };
  }

  const baseInputPriceInDollarsPerMillionTokens: number = basePrice(price, call.tokens) * speed * place * tier;

  return { isKnown: true, price: { baseInputPriceInDollarsPerMillionTokens, ratios: price.ratios } };
}

function priceAt(prices: DatedPrice[], time: Date): DatedPrice {
  // The prices run from the oldest to the newest, and the first one has no date, so it holds until another one applies.
  return prices.reduce((current: DatedPrice, next: DatedPrice): DatedPrice =>
    next.appliesFrom !== null && next.appliesFrom <= time ? next : current,
  );
}

function basePrice(price: DatedPrice, tokens: TokenCounts): number {
  if (price.largePrompt !== undefined && promptTokens(tokens) > price.largePrompt.abovePromptTokens) {
    return price.largePrompt.baseInputPriceInDollarsPerMillionTokens;
  }

  return price.baseInputPriceInDollarsPerMillionTokens;
}

function placeMultiplier(place: string | null, usProcessing: number | undefined): number | undefined {
  // A model that offers no choice of the place always has its standard price, whatever else the transcript says.
  if (usProcessing === undefined && place !== "us") {
    return 1;
  }

  return multiplierFor(place, "global", "us", usProcessing);
}

// Undefined stands for a value that has no price. A call that says nothing is standard only where the model offers no
// other way, because anywhere else it could have been either.
function multiplierFor(
  value: string | null,
  standard: string,
  special: string,
  multiplier: number | undefined,
): number | undefined {
  if (value === special) {
    return multiplier;
  }

  return value === standard || (value === null && multiplier === undefined) ? 1 : undefined;
}
