---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,php,py,rb,go,rs,java,kt,kts,groovy,scala,cs,fs,fsx,vb,swift,dart,c,h,cc,cpp,cxx,hh,hpp,hxx,m,mm,zig,hs,clj,ex,exs,erl,ml,lua,pl,r,jl,gd,sh,bash,zsh,ps1,sql}"
---

# File layout

The order of what is inside a source file.

## Order imports alphabetically

Order the imports of a file alphabetically, sorted by module path. Where the convention of the language puts imports into groups, keep its groups and order the imports alphabetically by module path inside each one. Where the language has no groups of its own, as in TypeScript, put the imports in two groups: packages first, and then the project's own files.

Set up the project's formatter, and any linter rule that orders imports, to sort and group imports this way. Where the tool the project picked cannot be set up that way, the tool's order wins, and this convention holds in what the tool leaves open.

In an alphabetical list, a reader can find an import or see that it is missing at a glance, and nobody has to decide where a new one goes. Keeping the groups of the language lets its usual formatters do the ordering. Where the language has no groups, the two groups show at a glance what the file takes from outside the project. A tool set up this way sorts or checks the order on every run, so nobody has to watch over it by hand. A tool that cannot be set up would undo or flag any other order every time it runs, so its order wins.

Good, in TypeScript, with a package and then the project's own files:

```typescript
import { format } from "date-fns";

import { Customer } from "./customer";
import { Invoice } from "./invoice";
import { Payment } from "./payment";
```

Good, in Python, whose convention has three groups: the standard library, installed packages and your own code:

```python
import datetime
import json

import numpy
import requests

import billing
import shipping
```

Bad, in TypeScript:

```typescript
import { Payment } from "./payment";
import { Customer } from "./customer";
import { Invoice } from "./invoice";
```

## Order the contents of a file

Order the contents of a file like this:

1. Module-level values: constants first, and then variables
2. Types, which include interfaces, type aliases and enums
3. Class properties
4. Constructors
5. Public functions
6. Protected functions
7. Private functions

Constants come first, so that the fixed values a file works with are at its top, and the variables that can change follow them.

Functions include methods. Getters and setters are functions, and go with the other functions of their visibility. Imports stay above the constants, because many languages expect them first.

A constant that belongs to a class goes at the top of that class, and the rest of the class follows in the same order, except for a type declared inside it. In a class, static members come before instance members, so static properties come before instance properties. In the same way, static methods come first among the functions of their visibility, so that a class reads the same way from its properties to its functions. Whether one file holds several classes, and where a type declared inside a class goes, is left to the custom of the language.

In a module, public means exported and private means not exported. A module has no protected members.

When every file has the same order, a reader knows where to look for each part. What the code works with and what it offers to other code come first, and the details of how it works come last. The functions run from the most visible to the least visible.

Good, in TypeScript:

```typescript
import { CartItem } from "./cart-item";

/** The order value, in cents, from which delivery is free. */
export const FREE_DELIVERY_MINIMUM = 5000;

/** Whether an order pays for its delivery. */
export type DeliveryCharge = "free" | "charged";

/** The items a customer has chosen but not yet ordered. */
export class ShoppingCart {
  /** The most items that one cart can hold. */
  static readonly MAXIMUM_ITEMS = 100;

  private items: CartItem[];

  /** Restores the cart from the items saved on the last visit. */
  constructor(savedItems: CartItem[]) {
    this.items = savedItems;
  }

  /** Starts a cart with no items, for a customer's first visit. */
  static empty(): ShoppingCart {
    return new ShoppingCart([]);
  }

  /** The number of items the customer has chosen. */
  get itemCount(): number {
    return this.items.length;
  }

  /** Tells whether the customer pays for delivery. */
  deliveryCharge(): DeliveryCharge {
    return this.totalPrice() >= FREE_DELIVERY_MINIMUM ? "free" : "charged";
  }

  private totalPrice(): number {
    // ...
  }
}
```

Good, in a TypeScript module without classes, where the exported function is public and the other one private:

```typescript
const TAX_RATE = 0.2;

/** Adds the sales tax to a price. */
export function priceWithTax(priceInCents: number): number {
  return priceInCents + taxInCents(priceInCents);
}

function taxInCents(priceInCents: number): number {
  return Math.round(priceInCents * TAX_RATE);
}
```

Bad:

```typescript
import { CartItem } from "./cart-item";

/** The items a customer has chosen but not yet ordered. */
export class ShoppingCart {
  private totalPrice(): number {
    // ...
  }

  /** Tells whether the customer pays for delivery. */
  deliveryCharge(): DeliveryCharge {
    return this.totalPrice() >= FREE_DELIVERY_MINIMUM ? "free" : "charged";
  }

  /** Restores the cart from the items saved on the last visit. */
  constructor(savedItems: CartItem[]) {
    this.items = savedItems;
  }

  private items: CartItem[];
}

/** The order value, in cents, from which delivery is free. */
export const FREE_DELIVERY_MINIMUM = 5000;

/** Whether an order pays for its delivery. */
export type DeliveryCharge = "free" | "charged";
```
