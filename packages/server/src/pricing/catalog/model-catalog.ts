import { ModelPrice } from "../model-price";

/** The higher price that some models charge for the whole call once its prompt is long. */
export interface LargePromptPrice {
  /** The longest prompt that still gets the normal price, with cache reads and writes counted. */
  abovePromptTokens: number;
  /** The price of a million tokens of uncached input for a call with a longer prompt. */
  baseInputPriceInDollarsPerMillionTokens: number;
}

/** What the base input price is multiplied by for a way of running a call. One that is missing is not offered. */
export interface PriceMultipliers {
  /** For a call that asks for faster answers. */
  fastMode?: number | undefined;
  /** For a call that may be processed only in the United States. */
  usProcessing?: number | undefined;
  /** For a call that is sent in a batch and answered later. */
  batch?: number | undefined;
}

/** Everything that decides what a model charges, from one date until the next one that the catalog holds. */
export interface DatedPrice extends ModelPrice {
  /** The moment the price starts to apply, or null for the first price, which reaches back as far as the model does. */
  appliesFrom: Date | null;
  /** Missing for a model that charges the same whatever the length of the prompt. */
  largePrompt?: LargePromptPrice | undefined;
  /** How the base input price changes with the way a call is run. The ratios stay as they are. */
  multipliers: PriceMultipliers;
}

/** One of Claude's models, with its prices over time. */
export interface CatalogModel {
  /** The model's ID as the API uses it, without the date that some IDs end in. */
  id: string;
  /** What people call the model. */
  name: string;
  /** How much the model can take in at once. */
  contextWindowInTokens: number;
  /** Every known price, from the oldest to the newest. There is always at least one. */
  prices: DatedPrice[];
}

/** Claude's models and what they charge. */
export interface ModelCatalog {
  /** The page that the prices were read from. */
  source: string;
  /** The day the page was last read. */
  readOn: Date;
  /** Every model whose calls can be priced. */
  models: CatalogModel[];
}

/** Cuts off the date that the ID of one version of a model can end in, which leaves the ID that the catalog uses. */
export function undatedModelId(modelId: string): string {
  return modelId.replace(/-\d{8}$/, "");
}
