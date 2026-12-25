import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { aDetailedSession } from "../../api/session-details.test-helper";
import { anotherUsage } from "../../api/session-list.test-helper";
import { Formats } from "../../figures";
import { TableOfTokens, TableOfTokensProps } from "./table-of-tokens";
import { SessionDetails, TokenUsage } from "@claude-lens/contract";

const ELEVEN_DIGITS = 12_345_678_901;
// The least room in which a kind and its numbers stand beside each other: that of a window 24rem wide.
const LEAST_ROOM_FOR_ONE_LINE = "22rem";
const ROOM_IN_NARROW_WINDOW = "18rem";

/**
 * The form changes at one width. On both sides of it the numbers stand below their own heads. Every part of the table names
 * its role, because a browser may forget what a row and a cell are when they are drawn in another way.
 */
export const BothForms: StoryObj<typeof TableOfTokens> = { play: expectFormToFollowRoom };

/** Two numbers that do not fit beside each other, whatever the font. The second one goes onto a line of its own. */
export const NumbersWithoutRoom: StoryObj<typeof TableOfTokens> = { play: expectNumbersBelowEachOther };

export default { component: TableOfTokens } satisfies Meta<typeof TableOfTokens>;

async function expectFormToFollowRoom({ canvas, mount }: StoryContext<TableOfTokensProps>): Promise<void> {
  const place: HTMLElement = await showTable(mount, ELEVEN_DIGITS);
  const [headOfAll, headOfLast]: HTMLElement[] = canvas.getAllByRole("columnheader").slice(1);
  const kind: HTMLElement = canvas.getByRole("rowheader", { name: "Uncached input" });
  const [all, last]: HTMLElement[] = canvas.getAllByRole("cell");

  for (const [room, isOneLine] of [
    [LEAST_ROOM_FOR_ONE_LINE, true],
    [`calc(${LEAST_ROOM_FOR_ONE_LINE} - 1px)`, false],
    [ROOM_IN_NARROW_WINDOW, false],
  ] as const) {
    place.style.width = room;

    await expect(topOf(all) === topOf(kind), room).toBe(isOneLine);
    await expect(topOf(last), room).toBe(topOf(all));
    await expect(rightOf(all), room).toBeCloseTo(rightOf(headOfAll));
    await expect(rightOf(last), room).toBeCloseTo(rightOf(headOfLast));
  }
  await expect(rightOf(last)).toBeCloseTo(rightOf(place));
  await expect(place.querySelectorAll(":is(table, thead, tbody, tr, th, td):not([role])")).toHaveLength(0);
}

async function expectNumbersBelowEachOther({ canvas, mount }: StoryContext<TableOfTokensProps>): Promise<void> {
  const place: HTMLElement = await showTable(mount, Number.MAX_SAFE_INTEGER);
  place.style.width = ROOM_IN_NARROW_WINDOW;
  const [all, last]: HTMLElement[] = canvas.getAllByRole("cell");

  await expect(topOf(last)).toBeGreaterThan(topOf(all));
  await expect(rightOf(all)).toBeCloseTo(rightOf(place));
  await expect(rightOf(last)).toBeCloseTo(rightOf(place));
}

/** Shows the table with one number in every cell, and gives back the place that it stands in. */
async function showTable(mount: StoryContext<TableOfTokensProps>["mount"], count: number): Promise<HTMLElement> {
  const tokens: TokenUsage = {
    uncachedInput: count,
    output: count,
    fiveMinuteCacheWrite: count,
    oneHourCacheWrite: count,
    cacheRead: count,
  };
  const { context }: SessionDetails = aDetailedSession();
  const session: SessionDetails = aDetailedSession({
    usage: anotherUsage({ tokens }),
    context: context && { ...context, tokens },
  });
  const canvas: StoryContext["canvas"] = await mount(
    <div data-testid="place">
      <TableOfTokens session={session} formats={new Formats("en-US", "UTC")} />
    </div>,
  );

  return canvas.getByTestId("place");
}

function topOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().top ?? NaN;
}

function rightOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().right ?? NaN;
}
