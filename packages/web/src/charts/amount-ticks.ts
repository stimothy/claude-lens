const MOST_STEPS = 5;
// Of these, multiplied with a power of ten, every step of an axis is one, so its labels need few digits.
const ROUND_STEPS: number[] = [1, 2, 2.5, 5, 10];
// A total that fills its last step exactly can lie above it by the last digit that the computer holds.
const TOLERANCE = 1e-9;

/** The amounts that get a label on an axis: from 0 in round steps of the same size to the first at or above the highest. */
export function amountTicks(highest: number): number[] {
  const step: number = highest > 0 ? roundStepFor(highest) : 1;
  const steps: number = Math.max(1, Math.ceil(highest / step - TOLERANCE));

  return Array.from({ length: steps + 1 }, (_: unknown, index: number): number => index * step);
}

function roundStepFor(highest: number): number {
  const least: number = highest / MOST_STEPS;
  const powerOfTen: number = 10 ** Math.floor(Math.log10(least));
  const factor: number =
    ROUND_STEPS.find((round: number): boolean => round * powerOfTen >= least * (1 - TOLERANCE)) ?? 10;

  return factor * powerOfTen;
}
