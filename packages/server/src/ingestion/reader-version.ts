/**
 * The version of the reading, which is stored with the progress of each file. A file that a lower one has read is read
 * again from its start.
 *
 * Raise it whenever the same row would lead to something else in the history: when the reader of the rows understands more
 * of it, and when the ingestion makes something else of its fact. A reading that counts fewer turns of an agent needs more
 * than that, as docs/design/0011-ingestion.md says.
 */
export const READER_VERSION = 2;
