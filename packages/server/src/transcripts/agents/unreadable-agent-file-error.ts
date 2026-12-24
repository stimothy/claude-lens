/**
 * Says that the small file beside the transcript of an agent cannot be read.
 *
 * It holds the names of fields only, because the file describes the work of the user.
 */
export class UnreadableAgentFileError extends Error {
  /** The fields that are malformed. There are none when the text is no JSON object. */
  readonly fields: readonly string[];

  /** Names the malformed fields, and nothing that they hold. */
  constructor(fields: readonly string[]) {
    super(
      fields.length === 0
        ? "The file of the agent is not a JSON object."
        : `The file of the agent cannot be read: ${fields.join(", ")}.`,
    );
    this.name = "UnreadableAgentFileError";
    this.fields = fields;
  }
}
