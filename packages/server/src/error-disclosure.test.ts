import { expect, test } from "vitest";

import { readSettings } from "./configuration/settings";
import { ClosedError, QuietErrorClass, textOfError } from "./disclosure";
import { discloseError, QUIET_ERRORS } from "./error-disclosure";

test("exactly these errors are known to quote nothing of a session", (): void => {
  const names: string[] = QUIET_ERRORS.map(({ name }: QuietErrorClass): string => name);

  expect(names).toEqual([
    "ConfigurationError",
    "DatabaseNewerThanCodeError",
    "HistoryRefusalError",
    "HistoryUnavailableError",
    "InvalidModelCatalogError",
    "LockFileReadOnlyError",
    "MigrationError",
    "PortTakenError",
    "ProgressMismatchError",
    "ServerAlreadyRunningError",
  ]);
});

test("settings that are no JSON are told with their file and without the words of the parser, which quote them", (): void => {
  const closed: ClosedError = discloseError(errorOf((): unknown => readSettings("SECRET", "/home/ada/settings.json")));

  expect(closed.message).toBe('/home/ada/settings.json has to hold a JSON object, such as {"port": 25367}.');
  expect(closed.causes).toMatchObject([{ errorClass: "SyntaxError", message: null }]);
  expect(textOfError(closed)).not.toContain("SECRET");
});

function errorOf(work: () => unknown): unknown {
  try {
    return work();
  } catch (error: unknown) {
    return error;
  }
}
