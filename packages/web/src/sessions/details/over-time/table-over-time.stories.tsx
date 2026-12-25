import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { aDetailedSession } from "../../../api/session-details.test-helper";
import { aSeries } from "../../../api/session-series.test-helper";
import { Formats } from "../../../figures";
import { callsOverTime } from "./calls-over-time";
import { TableOverTime, TableOverTimeProps } from "./table-over-time";

const HOUR_IN_MILLISECONDS = 3_600_000;
// The least room in which a row stands on one line.
const LEAST_ROOM_FOR_ONE_LINE = "30rem";
const ROOM_IN_NARROW_WINDOW = "18rem";

/**
 * The form changes at one width. On both sides of it every figure stands below its own head and inside the table, also a
 * cost of more than a million dollars in a language that writes it longer. Every part of the table names its role, because
 * a browser may forget what a row and a cell are when they are drawn in another way.
 */
export const BothForms: StoryObj<typeof TableOverTime> = { play: expectFormToFollowRoom };

export default { component: TableOverTime } satisfies Meta<typeof TableOverTime>;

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
  await userEvent.click(canvas.getByText("The same as a table"));
  const place: HTMLElement = canvas.getByTestId("place");
  const table: HTMLElement = canvas.getByRole("table");
  const heads: HTMLElement[] = canvas.getAllByRole("columnheader");
  const time: HTMLElement | undefined = canvas.getAllByRole("rowheader")[0];
  const cells: HTMLElement[] = canvas.getAllByRole("cell").slice(0, 3);
  const [calls, biteSoFar, cost]: HTMLElement[] = cells;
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
