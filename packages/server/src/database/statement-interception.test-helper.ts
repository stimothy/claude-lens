import { DatabaseSync } from "node:sqlite";
import { expect, onTestFinished } from "vitest";

/**
 * What a test does at a statement. The statement itself runs only when the test calls `runStatement`. Attempts are
 * counted from 1, and `connection` is the one that the statement was given to.
 */
export type StatementInterceptor = (runStatement: () => void, attempt: number, connection: DatabaseSync) => void;

interface WorksOnAnyConnection {
  exec: (this: DatabaseSync, sql: string) => void;
}

/**
 * Lets the running test act right before and after a statement that is passed to `exec`, so that it can play another
 * server at exactly that moment instead of depending on timing.
 *
 * Intercepts every statement that begins with the given text. Takes one connection, or `DatabaseSync.prototype` for a
 * connection that the tested code opens itself. A test may intercept several statements, with one call for each. The
 * test fails if there was no such statement, because it would then prove nothing.
 */
export function interceptStatement(database: DatabaseSync, beginning: string, interceptor: StatementInterceptor): void {
  let attempts = 0;
  const target: WorksOnAnyConnection = database;
  // An earlier interception stays in place, because this one passes on to it whatever it does not intercept itself.
  const earlierExec: WorksOnAnyConnection["exec"] = target.exec;
  target.exec = function (this: DatabaseSync, sql: string): void {
    if (!sql.startsWith(beginning)) {
      earlierExec.call(this, sql);

      return;
    }
    attempts += 1;
    interceptor((): void => earlierExec.call(this, sql), attempts, this);
  };
  onTestFinished((): void => {
    target.exec = earlierExec;
    expect(attempts).toBeGreaterThan(0);
  });
}
