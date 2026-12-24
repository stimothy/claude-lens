/** A fact that has no ID and no time, so that only its place in the file tells which of several is the newest. */
export interface PositionedFact {
  /**
   * How many line breaks stand before the row in its file, lines that were skipped or could not be read included.
   *
   * Whoever reads the file has to count them this way, so that a row has the same position each time it is read. The
   * fact with the greatest position holds, and the same one again replaces it.
   */
  position: number;
}
