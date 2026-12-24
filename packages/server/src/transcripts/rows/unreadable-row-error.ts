/**
 * Says that a row cannot be read, because it is no JSON object or because a field that matters is missing or malformed.
 *
 * It holds names only. A transcript can hold secrets, so no other value of the row may reach a log or a page through an
 * error, and a name that is no short name is withheld.
 */
export class UnreadableRowError extends Error {
  /** The kind of the row, or `null` when the row does not even say that. */
  readonly rowType: string | null;
  /** The paths of the fields that could not be read, such as `message.usage.output_tokens`. */
  readonly fields: readonly string[];

  /** Names the row and its fields, and nothing that they hold. */
  constructor(rowType: string | null, fields: readonly string[]) {
    super(
      rowType === null
        ? "The row is not a JSON object with a type."
        : `The row of type ${rowType} cannot be read: ${fields.join(", ")}.`,
    );
    this.name = "UnreadableRowError";
    this.rowType = rowType;
    this.fields = fields;
  }
}
