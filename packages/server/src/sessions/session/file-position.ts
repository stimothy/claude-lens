/** A fact that has no ID and no time, so that only its place in the file tells which of several is the newest. */
export interface PositionedFact {
  /**
   * The byte at which the row begins in its file. It is the same each time the file is read, whatever the reader passes
   * over before it.
   *
   * The fact with the greatest position holds, and the same one again replaces it.
   */
  position: number;
}
