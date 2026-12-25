import { TotalPoint, TotalsChart, TotalsOverTime } from "../../../charts";
import { Formats } from "../../../figures";
import { GrowingFigure, hasUnsurePrice, textOfTotal } from "../../session-figures";
import { WORDING } from "../../wording";
import { CallsOverTime, TotalsAt } from "./calls-over-time";
import { CountedCalls, doubtsOfTotal } from "./doubts-over-time";
import { TableOverTime } from "./table-over-time";
import { SessionDetails } from "@claude-lens/contract";

/** What the charts of a session need. */
export interface GrowthChartsProps {
  /** The session as a whole, which knows of doubts that no single call shows. */
  session: SessionDetails;
  /** What the calls had added up to over time, or `null` to lay out everything around the lines and draw none. */
  calls: CallsOverTime | null;
  /**
   * Whether a newer answer can be missing, because a request has failed since or the page is cut off. The totals are then only
   * known up to the last call that is drawn.
   */
  isOlder: boolean;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** How the BITE and the cost of a session grew, as two charts over the same time and as a table that can be unfolded. */
export function GrowthCharts(props: GrowthChartsProps): React.ReactElement {
  const { session, calls, formats }: GrowthChartsProps = props;

  return (
    <>
      <TotalsOverTime
        window={calls?.window ?? { from: 0, to: 0 }}
        charts={[
          {
            ...chartOf("bite", props),
            series: 1,
            writeAmount: (amount: number): string => formats.short(amount),
          },
          {
            ...chartOf("costInDollars", props),
            series: 2,
            writeAmount: (amount: number): string => formats.shortDollars(amount),
          },
        ]}
        formats={formats}
      />
      <TableOverTime session={session} calls={calls} formats={formats} />
    </>
  );
}

function chartOf(
  figure: GrowingFigure,
  { session, calls, isOlder, formats }: GrowthChartsProps,
): Omit<TotalsChart, "series" | "writeAmount"> {
  const { usage }: SessionDetails = session;
  const last: TotalsAt | undefined = calls?.totals.at(-1);
  const counted: CountedCalls = last ?? { callsSoFar: session.calls, isUnsure: hasUnsurePrice(usage) };
  const doubts: string[] = doubtsOfTotal(figure, session, counted);
  const total: string = textOfTotal(figure, last?.[figure] ?? usage[figure], doubts.length > 0, formats);
  const [from = "", to = ""]: string[] = calls === null ? [] : formats.times([calls.window.from, calls.window.to]);
  const plainName: string = figure === "bite" ? WORDING.bite : WORDING.cost;

  return {
    caption: WORDING.growth(isOlder ? WORDING.untilTime(plainName, to) : WORDING.soFar[figure], total),
    name: WORDING.aboutChart(isOlder ? plainName : WORDING.soFar[figure], from, to),
    note: doubts.length > 0 ? WORDING.dashed(doubts) : null,
    points: (calls?.totals ?? []).map((at: TotalsAt): TotalPoint => ({
      time: at.time,
      total: at[figure],
      isLeast: doubtsOfTotal(figure, session, at).length > 0,
    })),
  };
}
