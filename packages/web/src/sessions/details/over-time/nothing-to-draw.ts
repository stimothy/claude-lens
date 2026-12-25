import { timeTicks } from "../../../charts";
import { Formats } from "../../../figures";
import { WORDING } from "../../wording";
import { CallsOverTime, callsOverTime } from "./calls-over-time";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

/** Says why the calls of a session make no chart, or gives `null` when they do. */
export function nothingToDraw(series: SessionSeries, formats: Formats): string | null {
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

  return timeTicks(calls.window, formats).length === 0 ? WORDING.oneMomentToDraw : null;
}
