import { expect, test } from "vitest";

import {
  readShownChoice,
  showChoice,
  showSavedChoice,
  ThemeChoice,
  ThemedElement,
  toThemeChoice,
} from "./theme-choice";
import { ThemeChoicesInMemory } from "./theme-choices.test-helper";

const NO_CHOICE: ThemeChoice = { theme: "system", colorVision: "default" };

test.each<[ThemeChoice, DOMStringMap]>([
  [NO_CHOICE, {}],
  [
    { theme: "light", colorVision: "protan" },
    { theme: "light", colorVision: "protan" },
  ],
  [
    { theme: "dark", colorVision: "deutan" },
    { theme: "dark", colorVision: "deutan" },
  ],
  [{ theme: "system", colorVision: "tritan" }, { colorVision: "tritan" }],
])("%o is shown by the attributes %o and read back from them", (choice: ThemeChoice, shown: DOMStringMap): void => {
  const page: ThemedElement = { dataset: { theme: "dark", colorVision: "tritan" } };

  showChoice(page, choice);

  expect(page.dataset).toEqual(shown);
  expect(readShownChoice(page)).toEqual(choice);
});

test("the page starts with the choice of an earlier visit", (): void => {
  const page: ThemedElement = { dataset: {} };

  showSavedChoice(page, new ThemeChoicesInMemory({ theme: "dark", colorVision: "tritan" }));

  expect(page.dataset).toEqual({ theme: "dark", colorVision: "tritan" });
});

test.each([null, undefined, "", "blue", "Dark", "dark\n"])(
  "a value of %j from outside counts as no choice",
  (value: string | null | undefined): void => {
    const choice: ThemeChoice = toThemeChoice(value, value);

    expect(choice).toEqual(NO_CHOICE);
  },
);
