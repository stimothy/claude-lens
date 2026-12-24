import { Linter } from "eslint";
import typescript from "typescript-eslint";
import { expect, test } from "vitest";

import { onlyTypes } from "./eslint.contract.mjs";

// The first run loads the parser and prepares the rules. It happens here and not in a test, because a test has a time
// limit that a busy machine can exceed.
messagesOf("export interface Session {}");

test.each([
  "export enum Kind { Main }",
  "export const enum Kind { Main }",
  "enum Kind { Main }",
  "export const LONGEST = 1;",
  "const LONGEST = 1;",
  "export declare const LONGEST: number;",
  "export function isRunning(): boolean { return true; }",
  "export declare function isRunning(): boolean;",
  "export class Session {}",
  "export namespace Sessions { export const LONGEST = 1; }",
  "export default interface Session {}",
  "export default 1;",
  "console.log(1);",
  'import "./session";',
  'import session = require("./session");',
  'export { Session } from "./session";',
  'export { type Session } from "./session";',
  'export * from "./session";',
  'export * as sessions from "./session";',
])("the contract may not hold: %s", (code) => {
  const messages = messagesOf(code);

  expect(messages).toEqual([expect.stringContaining("The contract package holds only types")]);
});

test.each([
  "export interface Session { id: string; }",
  "interface Session { id: string; }",
  'export type Running = "running" | "notRunning";',
  'type Running = "running" | "notRunning";',
  'import { Session } from "./session"; export type Sessions = Session[];',
  'import type { Session } from "./session"; export type Sessions = Session[];',
  'export type { Session } from "./session";',
  'export type * from "./session";',
])("the contract may hold: %s", (code) => {
  const messages = messagesOf(code);

  expect(messages).toEqual([]);
});

function messagesOf(code) {
  return new Linter()
    .verify(code, {
      languageOptions: { parser: typescript.parser },
      rules: { "no-restricted-syntax": ["error", ...onlyTypes] },
    })
    .map(({ message }) => message);
}
