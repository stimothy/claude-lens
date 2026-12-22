# Configuration

How code keeps its secrets and reads its configuration, in any language.

## Keep secrets out of the repository

Never put a secret in the repository, in any file. A secret is anything that grants access, such as a password, an API key, a token or a private key. Keep it in the environment, in a secret manager or in a local file that Git ignores. A template that names the settings without their values, such as `.env.example`, may be committed, and so may made-up secrets for tests. Replace a secret that was committed.

Everyone who can read the repository, now or later, can read a secret in it, and the secret stays in the history after it is deleted from the files. Deleting it does not take it back, so only a new secret closes the access. The environment, a secret manager and a file that Git ignores let the software read a secret that the repository never holds. A template and a made-up secret grant no access, and the template shows which settings have to be set.

Bad, in a committed `config.yaml`:

```yaml
payment:
  apiKey: "a1b2c3d4e5f6"
```

Good, a committed `.env.example` that names the setting without its value, while the key itself is kept in a `.env` file that Git ignores:

```text
PAYMENT_API_KEY=
```

## Read configuration in one place

Read the configuration in one place, and turn it there into a typed object for the rest of the code. Configuration comes from outside the code, so it is checked as it is turned into that object, as [Data objects](data-objects.md#use-typed-objects-not-associative-arrays) says. Have the start-up code pass that object in to the code that needs it, instead of letting that code import it. Settings that are not secret may be committed.

One place shows every setting the software needs and the type of each. A missing or malformed setting is found where it is read, not where some code first uses it, and a renamed setting changes in one place. Code that is handed its configuration can be given another one in a test, and only the start-up code knows where the settings come from. A setting that is not secret grants no access, so the repository can keep it with the code that reads it.

In the good version, `readConfiguration` is the only code that reads the environment, and the start-up code passes the object it returns to the code that needs it. In the bad version, two files read the same setting, one without a check and one with a default of its own.

Good, in TypeScript:

```typescript
/** The settings the shop reads when it starts. */
export interface ShopConfiguration {
  /** The address the database is reached at. */
  databaseUrl: string;
  /** How long a user can be idle before they have to sign in again. */
  sessionTimeoutMinutes: number;
}

/**
 * Reads the settings of the shop from its environment.
 *
 * @throws {@link ConfigurationError} if a setting is missing or malformed.
 */
export function readConfiguration(environment: Record<string, string | undefined>): ShopConfiguration {
  const databaseUrl: string | undefined = environment.DATABASE_URL;
  const sessionTimeoutMinutes: number = Number(environment.SESSION_TIMEOUT_MINUTES);
  if (!databaseUrl || !Number.isInteger(sessionTimeoutMinutes) || sessionTimeoutMinutes < 1) {
    throw new ConfigurationError("DATABASE_URL must be set, and SESSION_TIMEOUT_MINUTES must be a whole number above zero.");
  }

  return { databaseUrl, sessionTimeoutMinutes };
}
```

The start-up code, in TypeScript:

```typescript
import { readConfiguration, ShopConfiguration } from "./configuration";
import { SessionStore } from "./session-store";

const configuration: ShopConfiguration = readConfiguration(process.env);
const sessions: SessionStore = new SessionStore(configuration);
```

Bad:

```typescript
// session.ts
const timeoutMinutes: number = Number(process.env.SESSION_TIMEOUT_MINUTES);

// invoice-reminder.ts
const idleMinutes: number = parseInt(process.env.SESSION_TIMEOUT_MINUTES ?? "30");
```
