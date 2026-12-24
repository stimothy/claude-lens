import { expect, test } from "vitest";

import { claudeModelCatalog } from "./claude-model-catalog";
import { ModelCatalog } from "./model-catalog";

test("the catalog that ships with the tool is valid", (): void => {
  expect((): ModelCatalog => claudeModelCatalog()).not.toThrow();
});
