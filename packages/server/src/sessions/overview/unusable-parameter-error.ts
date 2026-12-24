/** Says that a parameter in the address of a request cannot be used. It leaves the value out, which can hold anything. */
export class UnusableParameterError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "UnusableParameterError";
  /** The name of the parameter, which is one that the server itself looks for. */
  readonly parameter: string;

  /** Takes the name of the parameter. */
  constructor(parameter: string) {
    super(`The parameter "${parameter}" cannot be used.`);
    this.parameter = parameter;
  }
}
