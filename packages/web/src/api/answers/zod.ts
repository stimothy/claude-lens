import { config } from "zod";

/** Zod as the web app uses it. Nothing else in the web app imports the package itself, which the linter holds. */
export { z } from "zod";

// The content security policy of the page refuses code that is made while it runs. Zod makes such code to be faster, and
// tries whether it can when the first schema is made. Whoever makes a schema imports this file, so the setting comes first.
config({ jitless: true });
