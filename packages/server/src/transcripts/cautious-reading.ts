import { constants } from "node:fs";

/**
 * Opens a file of Claude Code only to read it, not at all if a link has taken its place, and without waiting for a writer
 * if a named pipe has. Windows lacks the last two flags. They are undefined there, which counts as zero.
 */
export const CAUTIOUS_READING: number = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
