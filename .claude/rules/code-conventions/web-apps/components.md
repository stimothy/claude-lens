---
paths:
  - "**/*.{jsx,tsx,vue,svelte,astro}"
  - "**/*.component.{ts,js,html}"
  - "**/components/**"
  - "**/*.html"
---

# Components

How the parts of a web app are built in React, Angular and similar frameworks.

## Focus on reusable components

Focus on reusable components instead of custom building every part of a web app.

Building every part anew leads to duplication. [Focus on DRY](../general/design-principles.md#focus-on-dry) says why duplication is a problem, and when code that looks similar is better left alone.

The examples are in React with TypeScript. The convention applies to Angular and similar frameworks in the same way. In the good version, both forms use one text field, so a change to it reaches both. In the bad version, each form builds its own.

Good, with the component in `text-field.tsx`:

```tsx
/** What a form sets on each of its text fields. */
export interface TextFieldProps {
  /** Tells the user what to enter. */
  label: string;
  /** The key of the value in the submitted form data. */
  name: string;
  /** Tells the user what the value is used for. */
  hint: string;
}

/** A single-line text field, with its label and hint, for use in any form. */
export function TextField({ label, name, hint }: TextFieldProps): React.ReactElement {
  return (
    <label>
      {label}
      <input type="text" name={name} />
      <small>{hint}</small>
    </label>
  );
}
```

The forms then use it:

```tsx
import { TextField } from "./text-field";

/** Collects what is needed to open an account. */
export function AccountForm(): React.ReactElement {
  return (
    <form>
      <TextField label="Full name" name="fullName" hint="Shown on your invoices." />
      <button type="submit">Open account</button>
    </form>
  );
}

/** Collects where an order is delivered. */
export function DeliveryForm(): React.ReactElement {
  return (
    <form>
      <TextField label="City" name="city" hint="Used to plan the delivery." />
      <button type="submit">Save address</button>
    </form>
  );
}
```

Bad:

```tsx
/** Collects what is needed to open an account. */
export function AccountForm(): React.ReactElement {
  return (
    <form>
      <label>
        Full name
        <input type="text" name="fullName" />
        <small>Shown on your invoices.</small>
      </label>
      <button type="submit">Open account</button>
    </form>
  );
}

/** Collects where an order is delivered. */
export function DeliveryForm(): React.ReactElement {
  return (
    <form>
      <label>
        City
        <input type="text" name="city" />
        <small>Used to plan the delivery.</small>
      </label>
      <button type="submit">Save address</button>
    </form>
  );
}
```
