import claudeModels from "./claude-models.json";
import { ModelCatalog } from "./model-catalog";
import { parseModelCatalog } from "./parse-model-catalog";

/**
 * Reads the catalog that ships with the tool. Read it once, when the program starts, and pass it to what needs it.
 *
 * @throws {@link InvalidModelCatalogError} if the file breaks a rule of the catalog.
 */
export function claudeModelCatalog(): ModelCatalog {
  return parseModelCatalog(claudeModels);
}
