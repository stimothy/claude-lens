import { expect, test, vi } from "vitest";

import { claudeModelCatalog } from "./claude-model-catalog";
import { ModelCatalog } from "./model-catalog";

test("the catalog that ships with the tool is valid", (): void => {
  expect((): ModelCatalog => claudeModelCatalog()).not.toThrow();
});

test("no object in the file of the catalog names a property twice", async (): Promise<void> => {
  const file: { default: string } = await vi.importActual<{ default: string }>("./claude-models.json?raw");

  // Reading JSON keeps only the last of two properties with one name, so writing it again would leave the other one out.
  const writtenAgain = `${JSON.stringify(JSON.parse(file.default), null, 2)}\n`;

  expect(writtenAgain).toBe(file.default);
});
