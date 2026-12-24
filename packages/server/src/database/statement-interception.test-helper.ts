import { DatabaseSync } from "node:sqlite";
import { expect, MockInstance, onTestFinished, vi } from "vitest";

/** What a test does at a statement. The statement itself runs only when the test calls `runStatement`. */
export type StatementInterceptor = (runStatement: () => void, attempt: number) => void;

interface WorksOnAnyConnection {
  exec: (this: DatabaseSync, sql: string) => void;
}

/**
 * Lets the running test act right before and after a statement that is passed to `exec`, so that it can play another
 * server at exactly that moment instead of depending on timing.
 *
 * Intercepts every statement that begins with the given text, and counts them from 1. Takes one connection, or
 * `DatabaseSync.prototype` for a connection that the tested code opens itself. The test fails if there was no such
 * statement, because it would then prove nothing.
 */
export function interceptStatement(database: DatabaseSync, beginning: string, interceptor: StatementInterceptor): void {
  let attempts = 0;
  const original: WorksOnAnyConnection = DatabaseSync.prototype;
  const originalExec: WorksOnAnyConnection["exec"] = original.exec;
  const exec: MockInstance<DatabaseSync["exec"]> = vi.spyOn(database, "exec").mockImplementation(function (
    this: DatabaseSync,
    sql: string,
  ): void {
    if (!sql.startsWith(beginning)) {
      originalExec.call(this, sql);

      return;
    }
    attempts += 1;
    interceptor((): void => originalExec.call(this, sql), attempts);
  });
  onTestFinished((): void => {
    exec.mockRestore();
    expect(attempts).toBeGreaterThan(0);
  });
}
