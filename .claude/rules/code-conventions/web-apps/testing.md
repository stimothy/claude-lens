---
paths:
  - "**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}"
  - "**/__tests__/**"
  - "**/*.{jsx,tsx,vue,svelte,astro}"
  - "**/*.component.{ts,js,html}"
  - "**/*.cy.{js,jsx,ts,tsx,mjs,cjs}"
  - "**/cypress/**"
  - "**/playwright/**"
  - "**/test/system/**"
  - "**/spec/system/**"
  - "**/spec/features/**"
  - "**/tests/Browser/**"
---

# Testing

How tests render the DOM, in every test that renders it, whatever the web app is built with. [Testing](../general/testing.md) and [Test structure](../general/test-structure.md) in the general conventions cover tests of every kind.

## Group DOM rendering in tests

Think about the time and memory that rendering the DOM takes in tests. Group DOM rendering where possible, without sacrificing the quality of the tests: render once per test, and put every check on that rendered state in the same test. In a browser test of a flow, a page that a step of the flow loads counts as no render of its own, as the state after a click in a component test counts as none. Do not share one render between tests.

Every DOM that a test renders takes time to build and memory to hold, so grouping the rendering saves both. A render of its own keeps each test independent of the others. [Value quality and weigh the cost of a test](../general/testing.md#value-quality-and-weigh-the-cost-of-a-test) asks for the same care with every test.

The examples are in React with TypeScript, and use the test runner [Jest](https://jestjs.io/) with [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) and [jest-dom](https://github.com/testing-library/jest-dom). The component renders from the [shared DTO](../general/architecture.md#reach-the-backend-from-the-frontend-through-its-api) `InvoiceSummary`, written as a plain object. In the bad version, two tests render the same state to check one thing each.

Good:

```tsx
import { render, screen } from "@testing-library/react";

import { InvoiceSummary } from "../invoice-summary";
import { InvoiceSummaryCard } from "./invoice-summary-card";

test("an unpaid invoice shows the amount due and can be paid", (): void => {
  const summary: InvoiceSummary = { invoiceNumber: "INV-1001", amountDueInCents: 5000 };

  render(<InvoiceSummaryCard summary={summary} />);

  expect(screen.getByText("Amount due: $50.00")).toBeVisible();
  expect(screen.getByRole("button", { name: "Pay" })).toBeEnabled();
});
```

Bad:

```tsx
import { render, screen } from "@testing-library/react";

import { InvoiceSummary } from "../invoice-summary";
import { InvoiceSummaryCard } from "./invoice-summary-card";

test("an unpaid invoice shows the amount due", (): void => {
  const summary: InvoiceSummary = { invoiceNumber: "INV-1001", amountDueInCents: 5000 };

  render(<InvoiceSummaryCard summary={summary} />);

  expect(screen.getByText("Amount due: $50.00")).toBeVisible();
});

test("an unpaid invoice can be paid", (): void => {
  const summary: InvoiceSummary = { invoiceNumber: "INV-1001", amountDueInCents: 5000 };

  render(<InvoiceSummaryCard summary={summary} />);

  expect(screen.getByRole("button", { name: "Pay" })).toBeEnabled();
});
```
