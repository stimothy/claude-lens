import { ConfigurationError } from "./configuration";
import {
  DatabaseNewerThanCodeError,
  LockFileReadOnlyError,
  MigrationError,
  ServerAlreadyRunningError,
} from "./database";
import { disclosureOf, ErrorDisclosure, QuietErrorClass } from "./disclosure";
import { PortTakenError } from "./http-server";
import { ProgressMismatchError } from "./ingestion";
import { InvalidModelCatalogError } from "./pricing";
import { HistoryRefusalError, HistoryUnavailableError } from "./sessions";

/**
 * The errors whose message is known to quote nothing of a session: it is made of the tool's own files, settings, port,
 * versions and places in a file. This is the only such list. The message of any other error is never shown or logged.
 */
export const QUIET_ERRORS: readonly QuietErrorClass[] = [
  ConfigurationError,
  DatabaseNewerThanCodeError,
  HistoryRefusalError,
  HistoryUnavailableError,
  InvalidModelCatalogError,
  LockFileReadOnlyError,
  MigrationError,
  PortTakenError,
  ProgressMismatchError,
  ServerAlreadyRunningError,
];

/** The one function through which every error passes before it is shown or logged. */
export const discloseError: ErrorDisclosure = disclosureOf(QUIET_ERRORS);
