import { Clock } from "./clock";

/** The clock of the computer. */
export const SYSTEM_CLOCK: Clock = { after: ringAfter, giveWay: waitForTheNextTurn };

function ringAfter(milliseconds: number, ring: () => void): () => void {
  const timer: NodeJS.Timeout = setTimeout(ring, milliseconds);

  return (): void => clearTimeout(timer);
}

function waitForTheNextTurn(): Promise<void> {
  return new Promise((resolve: () => void): void => {
    setImmediate(resolve);
  });
}
