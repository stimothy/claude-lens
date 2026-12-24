import { expect, test } from "vitest";

import { shortNameOrWithheld } from "./row-name";

test.each(["x", "Aa0_-.", "a".repeat(64)])("a short name is handed on: %s", (name: string): void => {
  const handedOn: string = shortNameOrWithheld(name);

  expect(handedOn).toBe(name);
});

test.each([
  ["nothing", ""],
  ["a sentence", "the oven is warm"],
  ["a path", "/home/ada/bakery"],
  ["an address", "ada@bakery.example"],
  ["two names with a colon between them", "oven:7"],
  ["a line break after a short name", "oven\nthe key is 7"],
  ["a line break before a short name", "the key is 7\noven"],
  ["more than 64 letters", "a".repeat(65)],
])("a name that is %s is withheld", (_reason: string, name: string): void => {
  const handedOn: string = shortNameOrWithheld(name);

  expect(handedOn).toBe("<withheld>");
});
