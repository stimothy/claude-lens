import { Dirent, existsSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { createDataFolder } from "../../configuration";
import { ErrorReport } from "../../disclosure";
import { versionOf } from "../database-version";
import { BackupError } from "./backup-error";
import { BackupFolderError } from "./backup-folder-error";
import {
  confirmableBackupsAmong,
  nameOfBackup,
  olderBackupsAmong,
  otherUnconfirmedBackupsAmong,
  unconfirmedNameOf,
  unfinishedBackupsAmong,
  unfinishedNameOf,
} from "./backup-name";

/** Where the database is copied to before a migration, and who hears of it. */
export interface BackupPlan {
  /** The folder for the copies. It is made when the first copy is, with the protection of the data folder. */
  folder: string;
  /** The time that the name of the copy tells. */
  time: Date;
  /** Is called with the path of the copy once the migrations after it have succeeded. */
  onKept: (file: string) => void;
  /** Hears of a copy that cannot be removed or renamed, which stops nothing. */
  report: ErrorReport;
}

/**
 * The copy of a database from before its migrations, which one opening makes at most once.
 *
 * A copy holds texts that the history may replace or erase later, so only the newest two are kept. A copy counts as one of
 * them only once the migrations after it have succeeded, which its name tells: until then it is unconfirmed. Otherwise
 * starts that are killed on the way would fill both places with the same state. It removes nothing but files of its own
 * forms of name.
 */
export class DatabaseBackup {
  private readonly databaseFile: string;
  private readonly plan: BackupPlan;
  private name: string | null = null;

  /** Takes the file that is copied. It makes nothing yet. */
  constructor(databaseFile: string, plan: BackupPlan) {
    this.databaseFile = databaseFile;
    this.plan = plan;
  }

  /**
   * Puts in order what a server has left that was killed. Confirms the copies whose migrations had succeeded, and then
   * removes what was never finished. Comes before a new copy, which may need the room and removes unconfirmed ones.
   *
   * @param version - The version that the database has, under the lock that nobody else can change it with.
   */
  tidy(version: number): void {
    const names: string[] = this.fileNames();
    confirmableBackupsAmong(names, version).forEach((name: string): unknown => this.confirm(name));
    this.removeAll(unfinishedBackupsAmong(names));
  }

  /**
   * Copies the database and checks the copy, which has a name that marks it as unfinished until then and as unconfirmed
   * afterwards. It takes the place of any other unconfirmed copy, because the migrations after that one were undone. The
   * connection that is going to migrate holds the write lock meanwhile, so that the copy is what the migrations begin with.
   * That connection cannot make the copy itself, because SQLite allows it in no transaction.
   *
   * @param version - The version that the database has under that lock.
   * @throws {@link BackupError} if there is no copy that has passed its check. What was made of it is removed.
   */
  make(version: number): void {
    const name: string = nameOfBackup(version, this.plan.time);
    const unfinishedName: string = unfinishedNameOf(name);
    try {
      createDataFolder(this.plan.folder);
      this.refuseTakenNames(name, unfinishedName, unconfirmedNameOf(name));
      try {
        this.copyTo(unfinishedName);
        this.check(unfinishedName, version);
        renameSync(this.pathOf(unfinishedName), this.pathOf(unconfirmedNameOf(name)));
      } catch (error: unknown) {
        this.removeAll(unfinishedBackupsAmong(this.fileNames()));

        throw error;
      }
    } catch (error: unknown) {
      throw BackupError.from(error);
    }
    this.name = name;
    this.removeAll(otherUnconfirmedBackupsAmong(this.fileNames(), name));
  }

  /** Removes the copy again, if one was made, because the migrations were undone and the database is what it was. */
  withdraw(): void {
    if (this.name !== null) {
      this.remove(unconfirmedNameOf(this.name));
    }
  }

  /** Confirms the copy, if one was made, because the migrations have succeeded, and tells where it is. */
  keep(): void {
    if (this.name !== null) {
      this.plan.onKept(this.pathOf(this.confirm(this.name)));
    }
  }

  /**
   * Gives an unconfirmed copy its final name, and then removes all other confirmed ones but the newest before it. When it
   * cannot get that name, it does not count yet, so no other one goes for it.
   *
   * @returns the name that the copy has now.
   */
  private confirm(name: string): string {
    const unconfirmedName: string = unconfirmedNameOf(name);
    if (this.isTaken(name)) {
      this.plan.report(new BackupFolderError("inTheWay", name));

      return unconfirmedName;
    }
    try {
      renameSync(this.pathOf(unconfirmedName), this.pathOf(name));
    } catch (error: unknown) {
      this.plan.report(new BackupFolderError("notRenamed", unconfirmedName, { cause: error }));

      return unconfirmedName;
    }
    this.removeAll(olderBackupsAmong(this.fileNames(), name));

    return name;
  }

  /**
   * Looks before a copy is made, because SQLite writes into a file that is empty, and a renamed file replaces any.
   *
   * @throws {@link BackupError} if a file has one of the names.
   */
  private refuseTakenNames(...names: string[]): void {
    if (names.some((name: string): boolean => this.isTaken(name))) {
      throw new BackupError("nameTaken");
    }
  }

  private isTaken(name: string): boolean {
    return existsSync(this.pathOf(name));
  }

  private copyTo(name: string): void {
    const database = new DatabaseSync(this.databaseFile, { readOnly: true });
    try {
      database.prepare("VACUUM INTO ?").run(this.pathOf(name));
    } finally {
      database.close();
    }
  }

  /**
   * Looks at the database itself only when the copy does not pass, because SQLite copies many kinds of damage without an
   * error, and the user has to hear which of the two it is.
   *
   * @throws {@link BackupError} if the copy does not pass, and an error of SQLite if the database cannot be read either.
   */
  private check(name: string, version: number): void {
    let isSound = false;
    let cause: unknown;
    try {
      isSound = isSoundAt(version, this.pathOf(name));
    } catch (error: unknown) {
      cause = error;
    }
    if (!isSound) {
      throw new BackupError(isSoundAt(version, this.databaseFile) ? "failedCheck" : "damaged", { cause });
    }
  }

  private removeAll(names: string[]): void {
    names.forEach((name: string): void => this.remove(name));
  }

  private remove(name: string): void {
    try {
      rmSync(this.pathOf(name), { force: true });
    } catch (error: unknown) {
      this.plan.report(new BackupFolderError("notRemoved", name, { cause: error }));
    }
  }

  /** Lists the files in the folder. One that cannot be looked at is reported and counts as empty. */
  private fileNames(): string[] {
    try {
      return this.readFileNames();
    } catch (error: unknown) {
      this.plan.report(new BackupFolderError("notRemoved", "What is no longer needed", { cause: error }));

      return [];
    }
  }

  private readFileNames(): string[] {
    // No copy was ever made as long as there is no folder. Something else in its place holds none either.
    if (statSync(this.plan.folder, { throwIfNoEntry: false })?.isDirectory() !== true) {
      return [];
    }

    return readdirSync(this.plan.folder, { withFileTypes: true })
      .filter((entry: Dirent): boolean => entry.isFile())
      .map(({ name }: Dirent): string => name);
  }

  private pathOf(name: string): string {
    return join(this.plan.folder, name);
  }
}

/**
 * Tells whether a database has a version and passes the quick check of SQLite. That check finds a broken page and an index
 * with too many or too few entries, but not a wrong value in an index. SQLite copies the entries of an index as they are,
 * so a copy has such a value only when the history had it before.
 */
function isSoundAt(version: number, file: string): boolean {
  const database = new DatabaseSync(file, { readOnly: true });
  try {
    return database.prepare("PRAGMA quick_check").get()?.quick_check === "ok" && versionOf(database) === version;
  } finally {
    database.close();
  }
}
