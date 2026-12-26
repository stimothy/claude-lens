import { expect, test } from "vitest";

import { readSettings } from "./configuration/settings";
import { ClosedError, textOfError } from "./disclosure";
import { discloseError, QUIET_ERRORS, QuietError, reasonAfter } from "./error-disclosure";
import { HistoryRefusalError } from "./sessions";

const SECRET = new TypeError("SECRET");

test("exactly these errors are known to quote nothing of a session", (): void => {
  const names: string[] = QUIET_ERRORS.map(({ errorClass }: QuietError): string => errorClass.name);

  expect(names).toEqual([
    "BackupError",
    "BackupNotRemovedError",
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
    "ServerFileError",
  ]);
});

test("only a failed copy, a failed migration and a file that cannot be written are told with their causes", (): void => {
  const names: string[] = QUIET_ERRORS.filter(({ needsCauses }: QuietError): boolean => needsCauses).map(
    ({ errorClass }: QuietError): string => errorClass.name,
  );

  expect(names).toEqual(["BackupError", "MigrationError", "ServerFileError"]);
});

test.each<[string, Error, RegExp]>([
  [
    "one line for an error whose message says it all",
    new HistoryRefusalError("a", "1", { cause: SECRET }),
    /^It ends\. The history refuses .*\.$/,
  ],
  ["the closed form for any other error", SECRET, /^It ends\.\nTypeError: <withheld>\n {4}at /],
])("the reason of an end is %s", (_case: string, error: Error, expected: RegExp): void => {
  const reason: string = reasonAfter("It ends.", error);

  expect(reason).toMatch(expected);
  expect(reason).not.toContain("SECRET");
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
