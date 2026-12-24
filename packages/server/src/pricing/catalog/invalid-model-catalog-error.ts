/** Says that the content of a catalog file breaks a rule, and where, so that no call is priced with it. */
export class InvalidModelCatalogError extends Error {
  /** Takes the list of mistakes, written for a person who has to correct the file. */
  constructor(mistakes: string, options?: ErrorOptions) {
    super(`The model catalog is not valid:\n${mistakes}`, options);
    this.name = "InvalidModelCatalogError";
  }
}
