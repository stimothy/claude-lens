/** The part of a line that the library draws. It keeps an empty path for a line without a point. */
export const LINE = ".recharts-line-curve[d]";
/** The same for a line that is dashed. */
export const DASHED_LINE: string = `${LINE}[stroke-dasharray]`;
/** What holds all lines behind a chart. */
export const GRID = ".recharts-cartesian-grid";
/** The lines behind a chart, one at each amount of its axis. */
export const GRID_LINE = ".recharts-cartesian-grid-horizontal line";

/** Where a line of a chart turns, as shares of the room between its axes. */
export interface Corner {
  /** From 0 at the first moment of the chart to 1 at the last one. */
  x: number;
  /** From 0 at the axis of time to 1 at the highest amount of the axis. */
  y: number;
}

/** The corners of a line in their order, measured by the lines behind the chart. */
export function cornersOf(line: Element): Corner[] {
  const grid: SVGLineElement[] = [...(line.closest("svg")?.querySelectorAll<SVGLineElement>(GRID_LINE) ?? [])];
  const heights: number[] = grid.map(({ y1 }: SVGLineElement): number => y1.baseVal.value);
  const left: number = grid[0]?.x1.baseVal.value ?? Number.NaN;
  const right: number = grid[0]?.x2.baseVal.value ?? Number.NaN;
  const top: number = Math.min(...heights);
  const bottom: number = Math.max(...heights);
  const numbers: number[] = (line.getAttribute("d")?.match(/[\d.]+/g) ?? []).map(Number);

  return numbers.flatMap((number: number, index: number): Corner[] =>
    index % 2 === 0
      ? [
          {
            x: (number - left) / (right - left),
            y: (bottom - (numbers[index + 1] ?? Number.NaN)) / (bottom - top),
          },
        ]
      : [],
  );
}
