import { CatalogModel, ClaudeCodeFigures, ModelCatalog } from "../pricing";

/** A model that Claude Code compacts at 400,000 tokens although it holds a million. */
export const LARGE_MODEL = "claude-opus-5-6";

/** A model of which Claude Code uses 200,000 tokens, and the whole million only under the ID with the suffix. */
export const SUFFIX_MODEL = "claude-opus-4-6";

/** A model that holds no more than 200,000 tokens. */
export const SMALL_MODEL = "claude-haiku-4-5";

/** A model that holds a million, and whose default nobody knows. */
export const UNKNOWN_DEFAULT_MODEL = "claude-mythos-5";

const READ_ON = new Date("2020-06-01");

/** Makes up a catalog with one model of each kind that the settings treat in another way. It holds no prices. */
export function madeUpCatalog(): ModelCatalog {
  return {
    source: "https://example.com/prices",
    readOn: READ_ON,
    models: [
      model(LARGE_MODEL, 1_000_000, { readOn: READ_ON, defaultAutoCompactWindowInTokens: 400_000 }),
      model(SUFFIX_MODEL, 1_000_000, {
        readOn: READ_ON,
        defaultAutoCompactWindowInTokens: 200_000,
        contextWindowWithoutSuffixInTokens: 200_000,
      }),
      model(SMALL_MODEL, 200_000, { readOn: READ_ON, defaultAutoCompactWindowInTokens: 200_000 }),
      model(UNKNOWN_DEFAULT_MODEL, 1_000_000),
    ],
  };
}

function model(id: string, contextWindowInTokens: number, claudeCode?: ClaudeCodeFigures): CatalogModel {
  return { id, name: `The model ${id}`, contextWindowInTokens, claudeCode, prices: [] };
}
