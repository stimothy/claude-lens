import { ConfigurationError } from "./configuration";
import {
  BackupError,
  BackupNotRemovedError,
  DatabaseNewerThanCodeError,
  LockFileReadOnlyError,
  MigrationError,
  ServerAlreadyRunningError,
} from "./database";
import { ClosedError, disclosureOf, ErrorDisclosure, QuietErrorClass, textOfError, textsOfCauses } from "./disclosure";
import { PortTakenError } from "./http-server";
import { ProgressMismatchError } from "./ingestion";
import { InvalidModelCatalogError } from "./pricing";
import { ServerFileError } from "./server-file-error";
import { HistoryRefusalError, HistoryUnavailableError } from "./sessions";

/**
 * The errors whose message is known to quote nothing of a session: it is made of the tool's own files, settings, port,
 * versions and places in a file. This is the only such list. The message of any other error is never shown or logged.
 */
export const QUIET_ERRORS: readonly QuietError[] = [
  { errorClass: BackupError, needsCauses: true },
  { errorClass: BackupNotRemovedError, needsCauses: false },
  { errorClass: ConfigurationError, needsCauses: false },
  { errorClass: DatabaseNewerThanCodeError, needsCauses: false },
  { errorClass: HistoryRefusalError, needsCauses: false },
  { errorClass: HistoryUnavailableError, needsCauses: false },
  { errorClass: InvalidModelCatalogError, needsCauses: false },
  { errorClass: LockFileReadOnlyError, needsCauses: false },
  { errorClass: MigrationError, needsCauses: true },
  { errorClass: PortTakenError, needsCauses: false },
  { errorClass: ProgressMismatchError, needsCauses: false },
  { errorClass: ServerAlreadyRunningError, needsCauses: false },
  { errorClass: ServerFileError, needsCauses: true },
];

/** The one function through which every error passes before it is shown or logged. */
export const discloseError: ErrorDisclosure = disclosureOf(
  QUIET_ERRORS.map(({ errorClass }: QuietError): QuietErrorClass => errorClass),
);

/** A class of errors on the list. */
export interface QuietError {
  /** The class itself. */
  errorClass: QuietErrorClass;
  /**
   * Whether its message says too little without the causes, which are then told in the closed form. The message of any
   * other class says all that a person needs who reads why the program ended.
   */
  needsCauses: boolean;
}

/** Tells a person why the program ends, after a sentence that says so. It never throws. */
export function reasonAfter(sentence: string, error: unknown): string {
  const closed: ClosedError = discloseError(error);
  if (closed.message === null) {
    return `${sentence}\n${textOfError(closed)}`;
  }
  const needsCauses: boolean = QUIET_ERRORS.some(
    (quiet: QuietError): boolean => quiet.needsCauses && error instanceof quiet.errorClass,
  );

  return [`${sentence} ${closed.message}`, ...(needsCauses ? textsOfCauses(closed) : [])].join("\n");
}
