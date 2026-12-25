import { Formats } from "../../../figures";
import { CallsOverTime, TotalsAt } from "./calls-over-time";

const MOST_ROWS = 12;

/** A row of the table that says in words what the charts show. */
export interface RowOverTime extends TotalsAt {
  /** The moment of the totals, written so that no other row reads the same. */
  until: string;
}

/**
 * Gathers the calls of a session into a few stretches of time of the same length, and leaves out those without a call. The
 * stretches are fewer when the session is too short to tell the times of the most apart.
 */
export function rowsOverTime(calls: CallsOverTime, formats: Formats): RowOverTime[] {
  let stretches: number = MOST_ROWS;
  let rows: TotalsAt[];
  let texts: string[];
  do {
    rows = gathered(calls, stretches);
    texts = formats.times(rows.map(({ time }: TotalsAt): number => time));
    stretches -= 1;
  } while (new Set(texts).size < rows.length);

  return rows.map((row: TotalsAt, index: number): RowOverTime => ({ ...row, until: texts[index] ?? "" }));
}

function gathered({ window, totals }: CallsOverTime, stretches: number): TotalsAt[] {
  const rows = new Map<number, TotalsAt>();
  const length: number = (window.to - window.from) / stretches;

  // The first of the totals is that of the start, which no call belongs to.
  for (const end of totals.slice(1)) {
    const stretch: number = Math.ceil((end.time - window.from) / length);
    rows.set(stretch, { ...end, calls: (rows.get(stretch)?.calls ?? 0) + end.calls });
  }

  return [...rows.values()];
}
