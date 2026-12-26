import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";
import { expect } from "storybook/test";

import { aSession, anotherUsage } from "../../api/session-list.test-helper";
import { Formats } from "../../figures";
import { TableOfSessions, TableOfSessionsProps } from "./table-of-sessions";
import { RunningState, SessionSummary } from "@claude-lens/contract";

// The least room in which the sessions stand in columns.
const LEAST_ROOM_FOR_COLUMNS = "60rem";
const ROOM_IN_NARROW_WINDOW = "17rem";
const LONG_NAME: string = "A model with a long name ".repeat(40);
const LONG_WORD: string = "a".repeat(200);
const LONG_TITLE: string = "Why is the search slow on large catalogs? ".repeat(6);

/**
 * The form changes at one width. In the wide form the figures of the sessions stand below each other, and nothing is wider than
 * the place even in the least room for it. In the narrow form each figure stands beside its name, because the heads of the
 * columns are gone. Every part of the table names its role, because a browser may forget what a row and a cell are when they are
 * drawn in another way.
 */
export const BothForms: StoryObj<typeof TableOfSessions> = { play: expectFormToFollowRoom };

/** Names of models that are far longer than the title. They leave the title enough room to be read. */
export const LongModels: StoryObj<typeof TableOfSessions> = { play: expectRoomForTheTitle };

/**
 * Two sessions without an address of their own, whose names are no links, above an ordinary one. In a narrow window a long
 * name without a link breaks as one with a link does.
 */
export const WithoutAddress: StoryObj<typeof TableOfSessions> = { play: expectNamesWithoutLinks };

export default { component: TableOfSessions } satisfies Meta<typeof TableOfSessions>;

async function expectFormToFollowRoom({ canvas, mount }: StoryContext<TableOfSessionsProps>): Promise<void> {
  await mount(
    tableOf([
      aSession({
        id: "a",
        title: LONG_TITLE,
        usage: anotherUsage({ costInDollars: 2148.93, bite: 432_770_106 }),
      }),
      aSession({ id: "b", title: "Short", isIncomplete: true }),
    ]),
  );
  const place: HTMLElement = canvas.getByTestId("place");
  const cells: HTMLElement[] = canvas.getAllByRole("cell");
  const [cost, bite, started, lastActive]: HTMLElement[] = cells.slice(1);
  const costBelow: HTMLElement | undefined = cells[6];
  const heads: HTMLElement[] = [...place.querySelectorAll("th[scope=col]")] as HTMLElement[];

  place.style.width = LEAST_ROOM_FOR_COLUMNS;
  await expect(place.scrollWidth).toBe(place.clientWidth);
  await expect(heads.map(({ innerText }: HTMLElement): string => innerText)).toEqual([
    "Session",
    "Models",
    "Cost",
    "BITE",
    "Started",
    "Last active",
  ]);
  await expect(rightOf(cost)).toBeCloseTo(rightOf(heads[2]));
  await expect(rightOf(costBelow)).toBeCloseTo(rightOf(cost));
  // Beside a long figure, the browser would squeeze a column whose text breaks anywhere to a few letters.
  await expect(widthOf(cells[0])).toBeGreaterThan(widthOf(cost));
  await expect(cells.filter((cell: HTMLElement): boolean => nameBefore(cell) !== "none")).toEqual([]);

  for (const room of [`calc(${LEAST_ROOM_FOR_COLUMNS} - 1px)`, ROOM_IN_NARROW_WINDOW]) {
    place.style.width = room;

    await expect(heads[0], room).not.toBeVisible();
    await expect([cost, bite, started, lastActive].map(nameBefore), room).toEqual([
      '"Cost"',
      '"BITE"',
      '"Started"',
      '"Last active"',
    ]);
    await expect(topOf(bite), room).toBe(topOf(cost));
    await expect(topOf(costBelow), room).toBeGreaterThan(topOf(lastActive));
  }
  await expect(place.querySelectorAll(":is(table, thead, tbody, tr, th, td):not([role])")).toHaveLength(0);
}

async function expectRoomForTheTitle({ canvas, mount }: StoryContext<TableOfSessionsProps>): Promise<void> {
  await mount(tableOf([aSession({ models: [{ id: "claude-made-up", name: LONG_NAME }] })]));

  const { style }: HTMLElement = canvas.getByTestId("place");
  style.width = LEAST_ROOM_FOR_COLUMNS;
  await expect(widthOf(canvas.getByRole("rowheader"))).toBeGreaterThan(widthOf(canvas.getAllByRole("cell")[3]));

  // The check that follows would find this place too wide for the narrow window.
  style.width = "";
}

async function expectNamesWithoutLinks({ canvas, mount }: StoryContext<TableOfSessionsProps>): Promise<void> {
  await mount(
    tableOf([
      aSession({ id: "..", title: LONG_WORD, project: "/made-up/a" }),
      aSession({ id: ".", title: null, project: "/made-up/b", isIncomplete: true }),
      aSession({ id: "c", title: "With a page", project: "/made-up/c" }),
    ]),
  );

  const links: [string, string | null][] = canvas
    .getAllByRole("link")
    .map((link: HTMLElement): [string, string | null] => [link.textContent, link.getAttribute("href")]);
  await expect(links).toEqual([["With a page", "/sessions/c"]]);
  await expect(canvas.getByRole("rowheader", { name: `${LONG_WORD} /made-up/a` })).toBeVisible();
  await expect(
    canvas.getByRole("rowheader", { name: /^Untitled session \. Incomplete .*\/made-up\/b$/ }),
  ).toBeVisible();
  await expect(canvas.getByRole("rowheader", { name: "With a page /made-up/c" })).toBeVisible();
}

function tableOf(sessions: SessionSummary[]): React.ReactElement {
  return (
    <MemoryRouter>
      <div data-testid="place">
        <TableOfSessions
          sessions={sessions}
          runningNow={({ running }: SessionSummary): RunningState => running}
          formats={new Formats("en-US", "UTC")}
        />
      </div>
    </MemoryRouter>
  );
}

function nameBefore(cell: HTMLElement | undefined): string {
  return cell === undefined ? "" : getComputedStyle(cell, "::before").content;
}

function topOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().top ?? NaN;
}

function widthOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().width ?? NaN;
}

function rightOf(element: HTMLElement | undefined): number {
  return element?.getBoundingClientRect().right ?? NaN;
}
