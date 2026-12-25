import { WORDING } from "../../wording";
import { CallsOverTime, callsOverTime } from "./calls-over-time";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

const SECOND_IN_MILLISECONDS = 1000;

/** Says why the calls of a session make no chart, or gives `null` when they do. */
export function nothingToDraw(series: SessionSeries): string | null {
  const calls: CallsOverTime | null = callsOverTime(series);
  if (calls === null) {
    return WORDING.noCallToDraw;
  }
  if (series.buckets.length === 1 && series.buckets[0]?.calls === 1) {
    return WORDING.oneCallToDraw;
  }
  // The figures of the session say "Unknown" then, and a line at 0 would say that the calls cost nothing.
  if (series.buckets.every((bucket: SeriesBucket): boolean => bucket.callsWithoutPrice === bucket.calls)) {
    return WORDING.noPriceToDraw;
  }

  return secondOf(calls.window.from) === secondOf(calls.window.to) ? WORDING.oneMomentToDraw : null;
}

function secondOf(moment: number): number {
  return Math.floor(moment / SECOND_IN_MILLISECONDS);
}
