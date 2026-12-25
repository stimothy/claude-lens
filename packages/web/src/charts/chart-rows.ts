/** What a total had grown to at a moment. It stays the same until the next point. */
export interface TotalPoint {
  /** The moment in milliseconds. */
  time: number;
  /** The total from this moment on. */
  total: number;
  /** Whether it can have been higher. */
  isLeast: boolean;
}

/** A point as the chart draws it: on the solid line, on the dashed one, or where the one ends and the other begins. */
export interface ChartRow {
  /** The moment in milliseconds. */
  time: number;
  /** The total on the solid line, or `null` where that one is not drawn. */
  sure: number | null;
  /** The total on the dashed line, or `null` where that one is not drawn. */
  least: number | null;
}

/**
 * Divides a total between a solid line for what is sure and a dashed one for what can have been higher. The total holds
 * until the next point, so the solid line reaches to the moment of the first doubt, however long nothing happened before.
 */
export function chartRows(points: TotalPoint[]): ChartRow[] {
  return points.flatMap(({ time, total, isLeast }: TotalPoint, index: number): ChartRow[] => {
    const before: TotalPoint | undefined = points[index - 1];
    const row: ChartRow = { time, sure: isLeast ? null : total, least: isLeast ? total : null };

    return before === undefined || before.isLeast === isLeast
      ? [row]
      : [{ time, sure: before.total, least: before.total }, row];
  });
}
