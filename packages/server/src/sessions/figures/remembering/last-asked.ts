/** Keeps the values that were asked for last, as many as fit together. */
export class LastAsked<Value> {
  private readonly capacity: number;
  private readonly sizeOf: (value: Value) => number;
  private readonly values = new Map<string, Value>();
  private size = 0;

  /** Takes how much the values may measure together, and how to measure one. */
  constructor(capacity: number, sizeOf: (value: Value) => number) {
    this.capacity = capacity;
    this.sizeOf = sizeOf;
  }

  /** Finds a value, which counts as asking for it. */
  get(name: string): Value | undefined {
    const value: Value | undefined = this.values.get(name);
    if (value !== undefined) {
      this.values.delete(name);
      this.values.set(name, value);
    }

    return value;
  }

  /**
   * Keeps a value in place of the one that had its name, and lets go of those that nobody asked for the longest until all
   * fit. A value that is too large by itself is not kept, and pushes no other one out.
   */
  put(name: string, value: Value): void {
    this.remove(name);
    if (this.sizeOf(value) > this.capacity) {
      return;
    }

    this.values.set(name, value);
    this.size += this.sizeOf(value);
    for (const longestUnasked of this.values.keys()) {
      if (this.size <= this.capacity) {
        break;
      }
      this.remove(longestUnasked);
    }
  }

  private remove(name: string): void {
    const value: Value | undefined = this.values.get(name);
    if (value !== undefined) {
      this.values.delete(name);
      this.size -= this.sizeOf(value);
    }
  }
}
