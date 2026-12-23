---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,php,py,rb,go,rs,java,kt,kts,groovy,scala,cs,fs,fsx,vb,swift,dart,c,h,cc,cpp,cxx,hh,hpp,hxx,m,mm,zig,hs,clj,ex,exs,erl,ml,lua,pl,r,jl,gd,sh,bash,zsh,ps1,sql}"
---

# Types

How code states the types of its variables.

## Be explicit about types

Where possible, avoid `mixed`, `auto` and `any` types, and be explicit about the type of a variable. Variables here include parameters, properties and return values.

- **`mixed`**, as in PHP, accepts a value of every type.
- **`any`**, as in TypeScript, accepts a value of every type and turns off type checking for it.
- **`auto`**, as in C++, leaves the type for the compiler to work out.

Their counterparts in other languages count too. Turning the type checker off for a value or a line to get past an error it reports, such as with `any`, is [weakening a check](testing.md#never-weaken-a-check-to-get-past-a-failure). An `any` that gets past no error remains a matter of this convention.

A type need not be written out when the same line already shows it, as in `const total = 5` or `auto invoice = Invoice(...)`. Where the language allows it, write the type out when the line does not show it, as in `const total = calculateTotal(order)`, and always write out the types of parameters, properties and return values. That includes small inline functions, as in `(customer: Customer): boolean => customer.isActive`. Plain JavaScript has no syntax for a type, so where [Docblocks](docblocks.md#document-everything-public-with-a-docblock) asks for a docblock, the JSDoc states the types of parameters, properties and return values, because the signature cannot. Nothing here asks that a tool checks those types.

An explicit type tells the reader what a variable holds, without searching the code for where its value comes from. With `mixed` and `any`, tools also cannot tell that a value of the wrong type is passed in, so the mistake is easily missed until the code runs. A written type next to a value that already shows it only repeats it.

[Data objects](data-objects.md#use-typed-objects-not-associative-arrays) says how to give domain objects and DTOs a type.

In the good version, the signature says that `reminderDate` takes an invoice and returns a date, and `dueDate` has a written type because its line does not show one. In the bad version, a call that passes something other than an invoice goes unnoticed, and nothing shows what `dueDate` holds. `daysAfterDueDate` needs no written type in either, because its value shows that it is a number.

Good, in TypeScript:

```typescript
/** Works out when to remind a customer of an invoice that is still unpaid. */
export function reminderDate(invoice: Invoice): Date {
  const daysAfterDueDate = 14;
  const dueDate: Date = findDueDate(invoice);
  // ...
}
```

Bad:

```typescript
/** Works out when to remind a customer of an invoice that is still unpaid. */
export function reminderDate(invoice: any): any {
  const daysAfterDueDate = 14;
  const dueDate = findDueDate(invoice);
  // ...
}
```
