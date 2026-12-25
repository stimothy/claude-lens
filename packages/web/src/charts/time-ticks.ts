import { Formats } from "../figures";

const MOST_LABELS = 5;
const FEWEST_LABELS = 2;

/** The stretch of time that a chart shows, in milliseconds. */
export interface TimeWindow {
  /** The first moment. */
  from: number;
  /** The last moment. */
  to: number;
}

/** A label on the axis of time. */
export interface TimeTick {
  /** Where it stands, in milliseconds. */
  time: number;
  /** What it says. */
  text: string;
}

/**
 * The labels on the axis of a stretch of time, at equal distances from its first moment to its last one, no two of them
 * alike. They are fewer when the stretch is too short for the most, and only the first one when even its two ends read alike.
 */
export function timeTicks({ from, to }: TimeWindow, formats: Formats): TimeTick[] {
  for (let labels: number = MOST_LABELS; labels >= FEWEST_LABELS; labels -= 1) {
    const times: number[] = Array.from(
      { length: labels },
      (_: unknown, index: number): number => from + ((to - from) * index) / (labels - 1),
    );
    const texts: string[] = formats.timeLabels(times);
    if (new Set(texts).size === labels) {
      return times.map((time: number, index: number): TimeTick => ({ time, text: texts[index] ?? "" }));
    }
  }

  return [{ time: from, text: formats.times([from, to])[0] ?? "" }];
}
