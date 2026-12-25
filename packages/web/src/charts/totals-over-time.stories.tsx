import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { Formats } from "../figures";
import { ThemeChoice } from "../theme";
import { inEverySet, SHAPE_COLORS, shownColors, TEXT_COLORS } from "../theme/theme-colors.test-helper";
import { TotalPoint } from "./chart-rows";
import { TotalsOverTime, TotalsOverTimeProps } from "./totals-over-time";

const START: number = Date.parse("2026-12-24T10:05:00.000Z");
const MINUTE_IN_MILLISECONDS = 60_000;
// The browser places a label at a fraction of a pixel.
const UNSEEN_PIXELS = 1;
const LINE = ".recharts-line-curve";
const DASHED_LINE: string = `${LINE}[stroke-dasharray]`;
const GRID_LINE = ".recharts-cartesian-grid-horizontal line";

/**
 * Everything that a chart draws, the solid and the dashed line among it, in each of the eight sets of the theme. The browser
 * has the say on what is really shown, so a color that the library brings itself is found too. A color of the theme that is
 * made see-through is refused, because its contrast was measured without that. The lines are stairs without a gap: a total
 * does not grow during a pause.
 */
export const EverySet: StoryObj<typeof TotalsOverTime> = { play: expectOnlyColorsOfTheTheme };

/**
 * Long amounts in a language that writes them longer. No label is cut off, each amount stands beside its line, and the axes
 * of time below each other are in line although the amounts of the two charts are not of the same length.
 */
export const AnotherLanguage: StoryObj<typeof TotalsOverTime> = { play: expectLabelsInTheirPlaces };

interface Corner {
  x: number;
  y: number;
}

export default { component: TotalsOverTime } satisfies Meta<typeof TotalsOverTime>;

async function expectOnlyColorsOfTheTheme({ canvasElement, mount }: StoryContext<TotalsOverTimeProps>): Promise<void> {
  await mount(<TotalsOverTime {...chartsIn(new Formats("en-US", "UTC"), 1)} />);
  await waitForCharts(canvasElement);
  const seen: Element[] = [...canvasElement.querySelectorAll("*")].filter(isSeen);
  // Two charts with a solid and a dashed line each, and what stands around them.
  await expect(canvasElement.querySelectorAll(LINE)).toHaveLength(4);
  await expect(canvasElement.querySelectorAll(DASHED_LINE)).toHaveLength(2);
  const [solid = [], dashed = []]: Corner[][] = Array.from(canvasElement.querySelectorAll(LINE), cornersOf);
  await expect(dashed[0]).toEqual(solid.at(-1));
  await expect([...solid.slice(1).map(isStepFrom(solid)), ...dashed.slice(1).map(isStepFrom(dashed))]).not.toContain(
    false,
  );

  await inEverySet(async ({ theme, colorVision }: ThemeChoice): Promise<void> => {
    const name = `${theme}, ${colorVision}`;
    await expect(seen.flatMap(problemsOf), name).toEqual([]);
    const [first, , second]: string[] = Array.from(canvasElement.querySelectorAll(LINE), strokeOf);
    await expect([first, second], name).toEqual(shownColors(["series-1", "series-2"]));
  });
}

async function expectLabelsInTheirPlaces({ canvasElement, mount }: StoryContext<TotalsOverTimeProps>): Promise<void> {
  await mount(<TotalsOverTime {...chartsIn(new Formats("de-DE", "UTC"), 1_234_567)} />);
  await waitForCharts(canvasElement);

  const drawings: Element[] = [...canvasElement.querySelectorAll("[role=img]")];
  await expect(drawings).toHaveLength(2);
  for (const drawing of drawings) {
    const { left, right, top, bottom }: DOMRect = drawing.getBoundingClientRect();
    const labels: Element[] = [...drawing.querySelectorAll("span, text")];
    await expect(labels.length).toBeGreaterThan(5);
    for (const label of labels) {
      const box: DOMRect = label.getBoundingClientRect();
      await expect(box.left, label.textContent).toBeGreaterThanOrEqual(left - UNSEEN_PIXELS);
      await expect(box.right, label.textContent).toBeLessThanOrEqual(right + UNSEEN_PIXELS);
      await expect(box.top, label.textContent).toBeGreaterThanOrEqual(top - UNSEEN_PIXELS);
      await expect(box.bottom, label.textContent).toBeLessThanOrEqual(bottom + UNSEEN_PIXELS);
    }

    const lines: number[] = [...drawing.querySelectorAll(GRID_LINE)].map(middleOf).toSorted(byNumber);
    const amounts: number[] = [...drawing.querySelectorAll("span")].map(middleOf);
    await expect(amounts).toHaveLength(lines.length);
    // From the top, so the least one stands at the axis.
    await expect(drawing.querySelector("span:last-child")).toHaveTextContent(/^0/);
    for (const [index, amount] of amounts.entries()) {
      await expect(Math.abs(amount - (lines[index] ?? 0))).toBeLessThanOrEqual(UNSEEN_PIXELS);
    }
  }

  const [above, below]: string[][] = drawings.map(placesOfTimes);
  await expect(above?.length).toBeGreaterThanOrEqual(2);
  await expect(above).toEqual(below);
}

/** Two totals that are sure for two hours and can have been higher in the third one. */
function chartsIn(formats: Formats, scale: number): TotalsOverTimeProps {
  const points: TotalPoint[] = [
    { time: START, total: 0, isLeast: false },
    { time: START + 120 * MINUTE_IN_MILLISECONDS, total: 1.1 * scale, isLeast: false },
    { time: START + 180 * MINUTE_IN_MILLISECONDS, total: 1.4 * scale, isLeast: true },
  ];

  return {
    window: { from: START, to: START + 180 * MINUTE_IN_MILLISECONDS },
    formats,
    charts: [
      {
        caption: "Tokens so far",
        name: "Tokens so far, over three hours",
        note: "Dashed: at least this much.",
        points,
        series: 1,
        writeAmount: (amount: number): string => formats.short(amount),
      },
      {
        caption: "Dollars so far",
        name: "Dollars so far, over three hours",
        note: null,
        points,
        series: 2,
        writeAmount: (amount: number): string => formats.shortDollars(amount),
      },
    ],
  };
}

// The library draws once it knows how wide the page is.
async function waitForCharts(canvas: HTMLElement): Promise<void> {
  await waitFor((): Promise<void> => expect(canvas.querySelectorAll(LINE)).toHaveLength(4));
}

// What stands in the definitions of an image is only used by its shapes.
function isSeen(element: Element): boolean {
  return element.closest("defs") === null;
}

function problemsOf(element: Element): string[] {
  const { color, fill, stroke, opacity, fillOpacity, strokeOpacity }: CSSStyleDeclaration = getComputedStyle(element);
  const problems: string[] = [];

  if ([opacity, fillOpacity, strokeOpacity].some((share: string): boolean => share !== "1")) {
    problems.push("can be seen through");
  }
  if (element instanceof SVGGeometryElement) {
    const colors: string[] = [fill, stroke].filter((shown: string): boolean => shown !== "none");
    problems.push(...foreignColors(colors, SHAPE_COLORS));
  } else if (hasTextOfItsOwn(element)) {
    problems.push(...foreignColors([element instanceof SVGElement ? fill : color], TEXT_COLORS));
  }

  return problems.map((problem: string): string => `${element.tagName} ${element.textContent}: ${problem}`);
}

function foreignColors(colors: string[], names: string[]): string[] {
  const known: string[] = shownColors(names);

  return colors.filter((color: string): boolean => !known.includes(color));
}

function hasTextOfItsOwn(element: Element): boolean {
  return [...element.childNodes].some((node: ChildNode): boolean => node instanceof Text && node.data.trim() !== "");
}

function strokeOf(line: Element): string {
  return getComputedStyle(line).stroke;
}

function cornersOf(line: Element): Corner[] {
  const numbers: number[] = (line.getAttribute("d")?.match(/[\d.]+/g) ?? []).map(Number);

  return numbers.flatMap((x: number, index: number): Corner[] =>
    index % 2 === 0 ? [{ x, y: numbers[index + 1] ?? Number.NaN }] : [],
  );
}

function isStepFrom(corners: Corner[]): (corner: Corner, index: number) => boolean {
  return ({ x, y }: Corner, index: number): boolean => x === corners[index]?.x || y === corners[index]?.y;
}

function middleOf(element: Element): number {
  const { top, bottom }: DOMRect = element.getBoundingClientRect();

  return (top + bottom) / 2;
}

function byNumber(first: number, second: number): number {
  return first - second;
}

function placesOfTimes(drawing: Element): string[] {
  return [...drawing.querySelectorAll("text")].map(
    (label: Element): string => `${label.textContent} at ${label.getBoundingClientRect().left}`,
  );
}
