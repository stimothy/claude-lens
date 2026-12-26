// The whole form of a name, so that a file that is not of the tool's own making is never taken for a copy.
const BACKUP = /^history-at-version-(?<version>\d+)-(?<time>\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z)\.db$/;
const UNFINISHED_ENDING = ".unfinished";
// What SQLite adds to the name of a database that it writes to.
const JOURNAL_ENDING = "-journal";

/** What the name of a copy says. */
interface NamedBackup {
  name: string;
  version: number;
  /** The time in the form of the name, in which a later one also comes later in the alphabet. */
  time: string;
}

/** Names a copy after the version that the database had and the time, without a colon, which Windows does not allow. */
export function nameOfBackup(version: number, time: Date): string {
  const seconds: string = time.toISOString().replace(/\.\d+Z$/, "Z");

  return `history-at-version-${version}-${seconds.replaceAll(":", "-")}.db`;
}

/** The name that a copy has until it has passed its check. */
export function unfinishedNameOf(name: string): string {
  return `${name}${UNFINISHED_ENDING}`;
}

/** Finds what copies that were never finished have left, with the journals of SQLite beside them. */
export function unfinishedBackupsAmong(names: readonly string[]): string[] {
  return names.filter((name: string): boolean => {
    const unfinished: string = withoutEnding(name, JOURNAL_ENDING);

    return unfinished.endsWith(UNFINISHED_ENDING) && BACKUP.test(withoutEnding(unfinished, UNFINISHED_ENDING));
  });
}

/** Finds the copies that a new one makes superfluous: all but the new one itself and the newest one before it. */
export function olderBackupsAmong(names: readonly string[], newCopy: string): string[] {
  return names
    .filter((name: string): boolean => name !== newCopy)
    .flatMap(readName)
    .sort(newestFirst)
    .slice(1)
    .map(({ name }: NamedBackup): string => name);
}

function readName(name: string): NamedBackup[] {
  const { version, time }: Record<string, string | undefined> = BACKUP.exec(name)?.groups ?? {};

  return version === undefined || time === undefined ? [] : [{ name, version: Number(version), time }];
}

function newestFirst(one: NamedBackup, other: NamedBackup): number {
  return one.time === other.time ? other.version - one.version : one.time < other.time ? 1 : -1;
}

function withoutEnding(name: string, ending: string): string {
  return name.endsWith(ending) ? name.slice(0, -ending.length) : name;
}
