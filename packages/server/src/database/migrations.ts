import { Migration } from "./migration";

/**
 * Every step that leads from an empty database to the current one, in the order in which they run.
 *
 * A database remembers only how many of them it has been through. Add a step at the end, and never change, move or
 * remove one that is merged: a database that has been through it would not notice.
 */
export const MIGRATIONS: readonly Migration[] = [];
