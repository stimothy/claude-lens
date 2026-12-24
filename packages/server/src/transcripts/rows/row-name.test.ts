import { expect, test } from "vitest";

import { qualifiedNameOrWithheld, shortNameOrWithheld } from "./row-name";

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

test.each(["baker", "bakery:baker", "bakery:rolls:rye-7", `${"a".repeat(64)}:b`])(
  "the name of a skill or a type of agent is handed on with up to three parts: %s",
  (name: string): void => {
    const handedOn: string = qualifiedNameOrWithheld(name);

    expect(handedOn).toBe(name);
  },
);

test.each([
  ["nothing", ""],
  ["four parts", "a:b:c:d"],
  ["an empty part in front", ":baker"],
  ["an empty part at the end", "baker:"],
  ["an empty part in the middle", "bakery::baker"],
  ["a part with a space", "bakery:the baker"],
  ["a part with a slash", "bakery/rolls:baker"],
  ["a line break at the end", "bakery:baker\n"],
  ["a part of more than 64 letters", `bakery:${"a".repeat(65)}`],
])("a name of a skill or a type of agent that has %s is withheld", (_reason: string, name: string): void => {
  const handedOn: string = qualifiedNameOrWithheld(name);

  expect(handedOn).toBe("<withheld>");
});
