# Testing

How tests are used to write code and which tests to write. It also covers how much of the code the tests should run, and what to do when a test or another check fails. [Test structure](test-structure.md) covers how a test is laid out and uses helpers.

## Work by TDD principles

Work by the principles of test-driven development (TDD): let a test lead each piece of code. Repeat these three steps, a small piece at a time:

1. Write a test for what the code should do next, and see it fail.
2. Write just enough code to make the test pass.
3. Refactor, which means improving the code without changing what it does, and keep the tests passing.

A test written first makes you decide what the code should do before you write it. Seeing it fail shows that it can catch the mistake it is meant to catch. Small steps make the cause of a failure easy to find, and passing tests make it safe to improve the code.

## Follow the testing pyramid

Choose for each test the kind that fits what it tests, and follow the testing pyramid: more unit tests than integration tests, and more integration tests than end-to-end tests.

- **Unit test:** tests one piece of code. It uses real domain objects and DTOs, and mocks everything else that it is not trying to test. Whatever reaches an edge is still mocked, also when a domain object could reach it.
- **Integration test:** tests the [edges](architecture.md#focus-on-plug-and-play-ports) of the code, such as databases and caches, and does not mock them.
- **End-to-end test:** tests a full flow.

Where the code has a [port](architecture.md#focus-on-plug-and-play-ports), a mock can plug into it.

A unit test is quick to run, and its failure points to one piece of code, so the pyramid has the most of them. Real domain objects and DTOs, such as those that [shared helpers](test-structure.md#share-helpers-for-common-objects) create, are cheap to use, and a test that mocks its data partly tests its own mocks. A mock cannot show that the code works with the real database, so an integration test uses the real one. An end-to-end test shows that the parts work together, but it is the slowest, and its failure can come from anywhere in the flow.

The examples use the test runner [Jest](https://jestjs.io/). In the examples, the unit test is about adding up amounts, so it mocks where they come from. The integration test is about reading them from the database, so it uses a real one: `testDatabase` connects to a database that starts empty.

Good, a unit test in TypeScript:

```typescript
import { totalDueInCents } from "./total-due";
import { UnpaidInvoices } from "./unpaid-invoices";

test("the total due adds up all unpaid invoices", async (): Promise<void> => {
  const unpaidInvoices: UnpaidInvoices = {
    amountsInCents: jest.fn(async (): Promise<number[]> => [5000, 2000]),
  };

  const totalDue: number = await totalDueInCents(unpaidInvoices);

  expect(totalDue).toBe(7000);
});
```

Good, an integration test:

```typescript
import { Invoice } from "./invoice";
import { SqlUnpaidInvoices } from "./sql-unpaid-invoices";
import { testDatabase } from "./test-database";

test("the amount of an unpaid invoice is read from the database", async (): Promise<void> => {
  const unpaidInvoices = new SqlUnpaidInvoices(testDatabase);
  const invoice = new Invoice({ totalInCents: 5000 });
  await testDatabase.insertInvoice(invoice);

  const amounts: number[] = await unpaidInvoices.amountsInCents();

  expect(amounts).toEqual([5000]);
});
```

## Make every test merit its existence

Write a test only when it merits its existence. Do not create one just to create a test, especially if a test somewhere else already covers what needs to be tested.

A test that adds nothing still has to be run, read and kept up to date. When two tests cover the same thing, one change to the code can mean changing both.

This fits with [TDD](#work-by-tdd-principles): the test that leads the next piece of code checks something the code does not do yet.

## Value quality and weigh the cost of a test

Value the quality of a test: test and assert what should be tested. Focus also on the memory and CPU time that adding the test brings.

A test that does not assert what matters passes even when the code is wrong. The memory and CPU time of a test are spent again every time the tests run, so they add up.

## Focus on 80% code coverage

Focus on 80% code coverage as the mark to meet, for the project as a whole. Code coverage is the share of the code that runs when the tests run. Have a check that fails when a run of all the tests covers less than 80% of the lines of the project, or of the statements where the tool counts no lines. What is counted is the code the project wrote, set when the check is set up. Where the project has more than one coverage tool, such as one for a backend and another for a frontend in a different language, hold the count of each tool to the mark on its own. This convention gives no leave to add a coverage tool to a project: a coverage tool is a dependency, and adding one stays the decision of whoever decides on the project's dependencies.

Code that no test runs can break without a test noticing, and a mark shows when too much of the project is left untested. A check that fails stops coverage from falling unnoticed, and a named measure keeps a project from choosing the highest figure its tool reports. Each tool is held to the mark on its own, because a well-tested part would otherwise hide a part that is barely tested. Only a run of all the tests is held to the mark, because a partial run, such as the single test that test-first work runs, covers only part of the code. Coverage shows only that code ran, not that a test checked what it did. A test written only to raise the number therefore does not [merit its existence](#make-every-test-merit-its-existence).

## Never weaken a check to get past a failure

Never weaken, skip or change a test or another check to get past a failure. Change the code so that it passes. Only when the failure really lies in how the test or check itself is written, fix the test or check instead.

Never decide alone to weaken or skip a check. If you think it is needed, present it to the Commander, the human who leads the project, who gives or refuses permission. Fixing a test or check that is written wrong needs no permission, as long as the fix does not weaken or skip it.

Weakening a check includes loosening what a test asserts, turning off a lint rule, and lowering the [coverage mark](#focus-on-80-code-coverage) or changing what it counts to get past a failure. It also includes turning the type checker off for a value or a line to get past an error it reports: giving the value the type `any` or a counterpart that stops the checking, casting it to one, or adding a comment that suppresses the error, such as `@ts-ignore`. Configuring a linter to fit the conventions when the project sets it up is not weakening a check, as [Formatting and linting](formatting-and-linting.md#use-a-formatter-and-a-linter) says, and neither is leaving generated or third-party code and the tests themselves out of the count when the coverage check is set up. Giving a value whose type is really not known a type that must be checked before use, such as `unknown`, and then checking it, is not weakening either, because the type checker stays on.

Changing a test because the code should now do something else is not getting past a failure. The changed test then leads the code, as in [TDD](#work-by-tdd-principles).

The checks are there to keep the quality in the code. A check that is weakened to let a failure through leaves the problem in place and no longer catches the next one.

In the examples, a test fails because `reduce` throws an error for an empty list when it has no starting value. The good version gives it one in the code. The bad version skips the test.

Good, in TypeScript:

```typescript
/** Adds up the amounts that a customer still owes. */
export function totalOwedInCents(amountsInCents: number[]): number {
  return amountsInCents.reduce((total: number, amount: number): number => total + amount, 0);
}
```

Bad:

```typescript
test.skip("a customer without unpaid invoices owes nothing", (): void => {
  const amountsInCents: number[] = [];

  const totalOwed: number = totalOwedInCents(amountsInCents);

  expect(totalOwed).toBe(0);
});
```
