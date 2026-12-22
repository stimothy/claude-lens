---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,php,py,rb,go,rs,java,kt,kts,groovy,scala,cs,fs,fsx,vb,swift,dart,c,h,cc,cpp,cxx,hh,hpp,hxx,m,mm,zig,hs,clj,ex,exs,erl,ml,lua,pl,r,jl,gd,sh,bash,zsh,ps1,sql}"
---

# Test structure

How a test is laid out in the arrange, act, assert (AAA) format and uses private and shared helpers. [Testing](testing.md) covers how tests are used to write code and which tests to write.

## Write tests in the AAA format

Write each test in the arrange, act, assert (AAA) format, with its three parts in this order:

1. **Arrange:** set up what the test needs.
2. **Act:** run the behavior being tested.
3. **Assert:** check that the result is what it should be.

Separate the parts with a blank line, and do not mark them with comments. A blank line may also appear inside a part.

Only in a test that expects an error may act and assert be one step. Arrange is still separated from it by a blank line.

When every test has the same shape, a reader sees at once what it starts from, what it does and what it expects. That also makes it easier to tell what went wrong when it fails. Blank lines between the parts show them, and comments would only repeat the same three words in every test. For an expected error, most test tools run the behavior inside the check, so that they can catch the error.

The examples use the `test` and `expect` functions of the test runner [Jest](https://jestjs.io/). In the bad version, the test asserts before it acts, goes back to arranging after that, and does not separate its parts.

Good, in TypeScript:

```typescript
import { Invoice } from "./invoice";
import { Payment } from "./payment";

test("a payment lowers the amount due on an invoice", (): void => {
  const invoice = new Invoice({ totalInCents: 5000 });
  const payment = new Payment({ amountInCents: 2000 });

  invoice.recordPayment(payment);

  expect(invoice.amountDueInCents()).toBe(3000);
});
```

Good, in a test that expects an error:

```typescript
import { Invoice } from "./invoice";
import { OverpaymentError } from "./overpayment-error";
import { Payment } from "./payment";

test("a payment above the amount due is refused", (): void => {
  const invoice = new Invoice({ totalInCents: 5000 });
  const oversizedPayment = new Payment({ amountInCents: 6000 });

  expect((): void => invoice.recordPayment(oversizedPayment)).toThrow(OverpaymentError);
});
```

Bad:

```typescript
import { Invoice } from "./invoice";
import { Payment } from "./payment";

test("a payment lowers the amount due on an invoice", (): void => {
  const invoice = new Invoice({ totalInCents: 5000 });
  expect(invoice.amountDueInCents()).toBe(5000);
  const payment = new Payment({ amountInCents: 2000 });
  invoice.recordPayment(payment);
  expect(invoice.amountDueInCents()).toBe(3000);
});
```

## Lean on well-named private helpers

Lean on private helpers where possible to take the noise out of a test, and name them very well. A private helper belongs to one test file.

A reader of the test then sees at once what it is about. The name of a helper tells what it does, so the reader need not go through all the setup to know.

[Naming](naming.md#let-code-carry-its-own-meaning) says how a name carries meaning, and [File layout](file-layout.md#order-the-contents-of-a-file) puts private functions last in the file.

In the good version, the name of the helper says the one thing about the customer that matters to the test. In the bad version, that is lost among the details of the setup.

Good, in TypeScript:

```typescript
import { Address } from "./address";
import { Customer } from "./customer";
import { Invoice } from "./invoice";

test("a customer with an overdue invoice cannot order on credit", (): void => {
  const customer: Customer = customerWithOverdueInvoice();

  const canOrder: boolean = customer.canOrderOnCredit();

  expect(canOrder).toBe(false);
});

function customerWithOverdueInvoice(): Customer {
  const address = new Address({ street: "1 Main Street", city: "Springfield" });
  const customer = new Customer({ name: "Alex Smith", address });
  const invoice = new Invoice({ totalInCents: 5000 });
  invoice.setDueDate(new Date("2020-01-31"));
  customer.addInvoice(invoice);

  return customer;
}
```

Bad:

```typescript
import { Address } from "./address";
import { Customer } from "./customer";
import { Invoice } from "./invoice";

test("a customer with an overdue invoice cannot order on credit", (): void => {
  const address = new Address({ street: "1 Main Street", city: "Springfield" });
  const customer = new Customer({ name: "Alex Smith", address });
  const invoice = new Invoice({ totalInCents: 5000 });
  invoice.setDueDate(new Date("2020-01-31"));
  customer.addInvoice(invoice);

  const canOrder: boolean = customer.canOrderOnCredit();

  expect(canOrder).toBe(false);
});
```

## Share helpers for common objects

Create shared test helpers for common objects that are used throughout many tests, such as a product with a name and a price.

Put a shared helper with the tests of its topic, such as with the tests for products, and not in a grab bag such as `helpers/`, as [Directories](directories.md#organize-directories-by-major-topic) says.

A shared helper saves each test the overhead of creating common objects. It is found by the topic of the objects it creates, as the code is.
