import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { aDetailedSession } from "../../../api/session-details.test-helper";
import { aSeries, MadeUpBucket } from "../../../api/session-series.test-helper";
import { Formats } from "../../../figures";
import { callsOverTime } from "./calls-over-time";
import { TableOverTime, TableOverTimeProps } from "./table-over-time";
import { SessionSeries } from "@claude-lens/contract";

const HOUR_IN_MILLISECONDS = 3_600_000;
// The least room in which a row stands on one line.
const LEAST_ROOM_FOR_ONE_LINE = "30rem";
const ROOM_IN_NARROW_WINDOW = "18rem";
// What a text of 24 pixels leaves in a window 320 pixels wide.
const ROOM_BESIDE_LARGE_TEXT = "10.5rem";
// Many more than a table for a quick look would have.
const STRETCHES = 40;
const PAUSE_AFTER = 25;

/**
 * The form changes at one width. On both sides of it every figure stands below its own head and inside the table, also a
 * cost of more than a million dollars in a language that writes it longer. Every part of the table names its role, because
 * a browser may forget what a row and a cell are when they are drawn in another way.
 */
export const BothForms: StoryObj<typeof TableOverTime> = { play: expectFormToFollowRoom };

/**
 * A row for every stretch of time that the server gives, with every digit, and a name that says how many they are. Two calls
 * in stretches that end at the same moment have a row each. One without a call is no stretch of the server.
 */
export const EveryStretch: StoryObj<typeof TableOverTime> = { play: expectRowForEveryStretch };

export default { component: TableOverTime } satisfies Meta<typeof TableOverTime>;

async function expectRowForEveryStretch({ canvas, mount }: StoryContext<TableOverTimeProps>): Promise<void> {
  const buckets: (MadeUpBucket | null)[] = Array.from({ length: STRETCHES }, (): MadeUpBucket => ({ bite: 1001 }));
  buckets.splice(PAUSE_AFTER, 0, null, null);
  const series: SessionSeries = aSeries(buckets);
  // The last call was answered at the very moment at which the last stretch begins, so the one before ends there too.
  const to: string = series.buckets.at(-1)?.startsAt ?? "";
  await mount(
    <TableOverTime
      session={aDetailedSession({ calls: STRETCHES })}
      calls={callsOverTime({ ...series, to })}
      formats={new Formats("en-US", "UTC")}
    />,
  );
  await expect(canvas.queryByRole("table")).toBeNull();

  await userEvent.click(canvas.getByText(`The same as a table, ${STRETCHES} rows`));

  const table: HTMLElement = await canvas.findByRole("table", { name: "Over time" });
  const rows: string[][] = [...table.querySelectorAll("tbody tr")].map((row: Element): string[] =>
    [...row.children].map(({ textContent }: Element): string => textContent),
  );
  await expect(rows).toHaveLength(STRETCHES);
  await expect(rows.map(([, , bite]: string[]): string | undefined => bite)).toEqual(
    rows.map((_: string[], index: number): string => ((index + 1) * 1001).toLocaleString("en-US")),
  );
  await expect(rows.slice(PAUSE_AFTER - 1, PAUSE_AFTER + 1)).toEqual([
    ["10:30:00 AM", "1", "25,025", "$0.125"],
    ["10:33:00 AM", "1", "26,026", "$0.13"],
  ]);
  await expect(rows.slice(-2).map(([until]: string[]): string | undefined => until)).toEqual([
    "10:46:00 AM",
    "10:46:00 AM",
  ]);
}

async function expectFormToFollowRoom({ canvas, mount }: StoryContext<TableOverTimeProps>): Promise<void> {
  const bite = 246_913_578_024;
  await mount(
    <div data-testid="place">
      <TableOverTime
        session={aDetailedSession({ isIncomplete: true })}
        calls={callsOverTime(
          aSeries(
            [
              { calls: 123_456, bite },
              { calls: 123_456, bite },
            ],
            9_999 * HOUR_IN_MILLISECONDS,
          ),
        )}
        formats={new Formats("de-DE", "UTC")}
      />
    </div>,
  );
  await userEvent.click(canvas.getByText("The same as a table, 2 rows"));
  const place: HTMLElement = canvas.getByTestId("place");
  const table: HTMLElement = await canvas.findByRole("table");
  const heads: HTMLElement[] = canvas.getAllByRole("columnheader");
  const time: HTMLElement | undefined = canvas.getAllByRole("rowheader")[0];
  const cells: HTMLElement[] = canvas.getAllByRole("cell").slice(0, 3);
  const [calls, biteSoFar, cost]: HTMLElement[] = cells;
  // The day alone would not say when in the day.
  await expect(time).toHaveTextContent(/2028, 1:05$/);
  await expect(cost).toHaveTextContent("at least 1.234.567,89 $");

  for (const [room, isOneLine] of [
    [LEAST_ROOM_FOR_ONE_LINE, true],
    [`calc(${LEAST_ROOM_FOR_ONE_LINE} - 1px)`, false],
    [ROOM_IN_NARROW_WINDOW, false],
  ] as const) {
    place.style.width = room;

    await expect(topOf(calls), room).toBe(topOf(time));
    await expect(topOf(biteSoFar) === topOf(time), room).toBe(isOneLine);
    await expect(topOf(cost), room).toBe(topOf(biteSoFar));
    for (const [index, cell] of cells.entries()) {
      await expect(rightOf(cell), room).toBeCloseTo(rightOf(heads[index + 1]));
      await expect(rightOf(cell), room).toBeLessThanOrEqual(rightOf(place) + 0.5);
      await expect(cell.scrollWidth, room).toBeLessThanOrEqual(cell.clientWidth);
    }
  }
  await expect(rightOf(cost)).toBeCloseTo(rightOf(place));

  // A total is longer than its half then. It takes a line of its own instead of being cut in two or passing the edge.
  place.style.width = ROOM_BESIDE_LARGE_TEXT;
  await expect(topOf(calls)).toBe(topOf(time));
  await expect(topOf(cost)).toBeGreaterThan(topOf(biteSoFar));
  await expect(rightOf(cost)).toBeCloseTo(rightOf(place));
  for (const cell of cells) {
    await expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth);
    await expect(rightOf(cell)).toBeLessThanOrEqual(rightOf(place) + 0.5);
  }
  await expect(table.parentElement?.querySelectorAll(":is(table, thead, tbody, tr, th, td):not([role])")).toHaveLength(
    0,
  );
}

function topOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().top ?? NaN;
}

function rightOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().right ?? NaN;
}
