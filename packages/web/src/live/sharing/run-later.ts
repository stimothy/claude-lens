/** Runs a function after a while, unless the function that it gives back is called before. */
export type RunLater = (act: () => void, milliseconds: number) => () => void;

/** Waits with the clock of the browser. */
export function runLater(act: () => void, milliseconds: number): () => void {
  const timer: ReturnType<typeof setTimeout> = setTimeout(act, milliseconds);

  return (): void => clearTimeout(timer);
}
