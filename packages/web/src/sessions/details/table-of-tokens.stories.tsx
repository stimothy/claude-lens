import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { aDetailedSession } from "../../api/session-details.test-helper";
import { anotherUsage } from "../../api/session-list.test-helper";
import { Formats } from "../../figures";
import { TableOfTokens, TableOfTokensProps } from "./table-of-tokens";
import { SessionDetails, TokenUsage } from "@claude-lens/contract";

const ELEVEN_DIGITS = 12_345_678_901;
// Longer than half of the narrow form in any font, but not by so much that a short number would not fit beside it.
const THIRTEEN_DIGITS = 1_234_567_890_123;
// The least room in which a kind and its numbers stand beside each other.
const LEAST_ROOM_FOR_ONE_LINE = "22rem";
const ROOM_IN_NARROW_WINDOW = "18rem";

/**
 * The form changes at one width. On both sides of it the numbers stand below their own heads. Every part of the table names
 * its role, because a browser may forget what a row and a cell are when they are drawn in another way.
 */
export const BothForms: StoryObj<typeof TableOfTokens> = { play: expectFormToFollowRoom };

/**
 * Numbers that are longer than their half, whatever the font. Such a number shares its line with no other, not even with a
 * short one that would fit beside it, and each stays on its own side of the table.
 */
export const LongNumbers: StoryObj<typeof TableOfTokens> = { play: expectLinesOfTheirOwn };

export default { component: TableOfTokens } satisfies Meta<typeof TableOfTokens>;

async function expectFormToFollowRoom({ canvas, mount }: StoryContext<TableOfTokensProps>): Promise<void> {
  const place: HTMLElement = await showTable(mount, sameForEveryKind(ELEVEN_DIGITS), sameForEveryKind(ELEVEN_DIGITS));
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

async function expectLinesOfTheirOwn({ canvas, mount }: StoryContext<TableOfTokensProps>): Promise<void> {
  const place: HTMLElement = await showTable(
    mount,
    { ...sameForEveryKind(Number.MAX_SAFE_INTEGER), uncachedInput: THIRTEEN_DIGITS, output: 12 },
    { ...sameForEveryKind(Number.MAX_SAFE_INTEGER), uncachedInput: 12, output: THIRTEEN_DIGITS },
  );
  place.style.width = ROOM_IN_NARROW_WINDOW;
  const [headOfAll]: HTMLElement[] = canvas.getAllByRole("columnheader").slice(1);

  for (const kind of ["Uncached input", "Read from the cache", "Output"]) {
    const row: HTMLElement | null = canvas.getByRole("rowheader", { name: kind }).parentElement;
    const [all, last]: HTMLElement[] = [...(row?.querySelectorAll("td") ?? [])];

    await expect(topOf(last), kind).toBeGreaterThan(topOf(all));
    await expect(leftOf(all), kind).toBeCloseTo(leftOf(place));
    await expect(rightOf(last), kind).toBeCloseTo(rightOf(place));
  }
  await expect(rightOf(canvas.getByRole("row", { name: /^Output/ }).querySelector("td"))).toBeCloseTo(
    rightOf(headOfAll),
  );
}

/** Shows the table with these tokens of all calls and of the last call, and gives back the place that it stands in. */
async function showTable(
  mount: StoryContext<TableOfTokensProps>["mount"],
  ofAllCalls: TokenUsage,
  ofLastCall: TokenUsage,
): Promise<HTMLElement> {
  const { context }: SessionDetails = aDetailedSession();
  const session: SessionDetails = aDetailedSession({
    usage: anotherUsage({ tokens: ofAllCalls }),
    context: context && { ...context, tokens: ofLastCall },
  });
  const canvas: StoryContext["canvas"] = await mount(
    <div data-testid="place">
      <TableOfTokens session={session} formats={new Formats("en-US", "UTC")} />
    </div>,
  );

  return canvas.getByTestId("place");
}

function sameForEveryKind(count: number): TokenUsage {
  return {
    uncachedInput: count,
    output: count,
    fiveMinuteCacheWrite: count,
    oneHourCacheWrite: count,
    cacheRead: count,
  };
}

function topOf(element: HTMLElement | null | undefined): number {
  return element?.getBoundingClientRect().top ?? NaN;
}

function leftOf(element: HTMLElement | null | undefined): number {
  return element?.getBoundingClientRect().left ?? NaN;
}

function rightOf(element: HTMLElement | null | undefined): number {
  return element?.getBoundingClientRect().right ?? NaN;
}
