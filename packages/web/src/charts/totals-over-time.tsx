import { CartesianGrid, Line, LineChart, LineProps, XAxis, XAxisTickContentProps, YAxis } from "recharts";

import { Formats } from "../figures";
import { amountTicks } from "./amount-ticks";
import { ChartRow, chartRows, TotalPoint } from "./chart-rows";
import { TimeTick, timeTicks, TimeWindow } from "./time-ticks";
import styles from "./totals-over-time.module.css";

// In pixels. The style sheet puts the amounts beside the lines with them.
const SPACE_ABOVE = 8;
const TIME_AXIS = 30;
// Less than the width of a letter. With more, the first time would go in a narrow window although it fits beside the last one.
const ROOM_BETWEEN_TIMES = 6;
const SIZES: Record<string, string> = { "--space-above": `${SPACE_ABOVE}px`, "--time-axis": `${TIME_AXIS}px` };

const AXIS_COLOR = "var(--color-border)";
const GRID_COLOR = "var(--color-line)";
const LINE_WIDTH = 2;
// Under this name the library looks for a label, to learn how large its letters are and which labels have room.
const LABEL_OF_LIBRARY = "recharts-cartesian-axis-tick-value";
const DASHES = "5 4";

/** One total that grows over time. */
export interface TotalsChart {
  /** Says above the chart what grows and how much it is by now. */
  caption: string;
  /** Says to somebody who cannot see the chart what it shows. */
  name: string;
  /** Says below the chart why its line is dashed, or `null` when it is not. */
  note: string | null;
  /** What the total had grown to and when, from the start of the window on. Without a point, only the space is kept. */
  points: TotalPoint[];
  /** Which of the colors for series the line has. */
  series: 1 | 2;
  /** Writes an amount beside the axis. */
  writeAmount: (amount: number) => string;
}

/** What the charts need. */
export interface TotalsOverTimeProps {
  /** The stretch of time that all of them show. */
  window: TimeWindow;
  /** The charts from the top. */
  charts: TotalsChart[];
  /** Writes the times. */
  formats: Formats;
}

interface TotalOverTimeProps {
  window: TimeWindow;
  chart: TotalsChart;
  timeLabels: TimeTick[];
}

interface TimeLabelProps {
  tick: XAxisTickContentProps;
  text: string;
  window: TimeWindow;
}

type LineLook = Pick<LineProps, "type" | "stroke" | "strokeWidth" | "dot" | "activeDot" | "isAnimationActive">;

/**
 * Charts of totals below each other over the same stretch of time. Each line rises only where the total does. It is solid
 * as far as the total is sure, and dashed from the moment on at which it can have been higher.
 */
export function TotalsOverTime({ window, charts, formats }: TotalsOverTimeProps): React.ReactElement {
  const timeLabels: TimeTick[] = timeTicks(window, formats);

  return (
    <div className={styles.charts} style={SIZES}>
      {charts.map((chart: TotalsChart): React.ReactElement => (
        <figure key={chart.series} className={styles.chart}>
          <figcaption className={styles.caption}>{chart.caption}</figcaption>
          {chart.points.length === 0 ? (
            <div className={styles.drawing} />
          ) : (
            <TotalOverTime window={window} chart={chart} timeLabels={timeLabels} />
          )}
          {chart.note !== null && <p className={styles.note}>{chart.note}</p>}
        </figure>
      ))}
    </div>
  );
}

function TotalOverTime({ window, chart, timeLabels }: TotalOverTimeProps): React.ReactElement {
  const { name, points, series, writeAmount }: TotalsChart = chart;
  const rows: ChartRow[] = chartRows(points);
  const amounts: number[] = amountTicks(Math.max(...points.map(({ total }: TotalPoint): number => total)));
  const color = `var(--color-series-${series})`;
  const textAt = new Map(timeLabels.map(({ time, text }: TimeTick): [number, string] => [time, text]));
  const textOf = (time: number): string => textAt.get(time) ?? "";

  return (
    <div role="img" aria-label={name} className={styles.drawing}>
      <div className={styles.amounts}>
        {amounts.toReversed().map((amount: number): React.ReactElement => (
          <span key={amount}>{writeAmount(amount)}</span>
        ))}
      </div>
      <div className={styles.plot}>
        {/* The layer for the keyboard would make the chart an application of 500 stops that reads out every point. */}
        <LineChart
          responsive
          data={rows}
          style={{ width: "100%", height: "100%" }}
          // At the sides, half of the line would be cut off where it rises at the first or the last moment.
          margin={{ top: SPACE_ABOVE, right: LINE_WIDTH / 2, bottom: 0, left: LINE_WIDTH / 2 }}
          accessibilityLayer={false}
        >
          <CartesianGrid verticalValues={[window.from]} stroke={GRID_COLOR} />
          <XAxis
            dataKey="time"
            type="number"
            domain={[window.from, window.to]}
            ticks={timeLabels.map(({ time }: TimeTick): number => time)}
            tickFormatter={textOf}
            interval="preserveStartEnd"
            minTickGap={ROOM_BETWEEN_TIMES}
            height={TIME_AXIS}
            stroke={AXIS_COLOR}
            tick={(tick: XAxisTickContentProps): React.ReactElement => (
              <TimeLabel tick={tick} text={textOf(Number(tick.payload.value))} window={window} />
            )}
          />
          {/* The amounts stand outside the drawing, where the style sheet makes them equally wide in every chart. */}
          <YAxis hide domain={[0, amounts.at(-1) ?? 0]} ticks={amounts} interval={0} />
          <Line dataKey="sure" {...lineOf(color)} />
          <Line dataKey="least" {...lineOf(color)} strokeDasharray={DASHES} />
        </LineChart>
      </div>
    </div>
  );
}

// The first and the last label begin and end with the axis, because half of each would stand outside of the drawing.
function TimeLabel({ tick, text, window }: TimeLabelProps): React.ReactElement {
  const time: number = Number(tick.payload.value);
  const anchorAtTheEnds: "start" | "end" = time === window.from ? "start" : "end";

  return (
    <text
      x={tick.payload.coordinate}
      y={tick.y}
      dy="0.71em"
      textAnchor={time > window.from && time < window.to ? "middle" : anchorAtTheEnds}
      className={`${LABEL_OF_LIBRARY} ${styles.time}`}
    >
      {text}
    </text>
  );
}

// It grows without an animation: one that starts anew at every news of a running session would never rest.
function lineOf(color: string): LineLook {
  return {
    type: "stepAfter",
    stroke: color,
    strokeWidth: LINE_WIDTH,
    dot: false,
    activeDot: false,
    isAnimationActive: false,
  };
}
