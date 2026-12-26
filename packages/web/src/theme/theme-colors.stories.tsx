import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { contrastOf } from "./contrast.test-helper";
import { ThemeChoice } from "./theme-choice";
import { inEverySet, SHAPE_COLORS, TEXT_COLORS } from "./theme-colors.test-helper";

const READ_AS_TEXT = 4.5;
const SEEN_AS_A_SHAPE = 3;
// Light and dark, each with the default colors and with those for three types of color blindness.
const EVERY_SET = 8;

const RULES: ContrastRule[] = [
  { names: TEXT_COLORS, on: ["page", "surface", "tint"], least: READ_AS_TEXT },
  { names: SHAPE_COLORS, on: ["page", "surface"], least: SEEN_AS_A_SHAPE },
  { names: ["action-text"], on: ["action"], least: READ_AS_TEXT },
  { names: ["bar-text", "bar-mark"], on: ["bar"], least: READ_AS_TEXT },
];
// The line between two rows only guides the eye. Nothing is lost when it is not seen.
const HELD_TO_NO_CONTRAST: string[] = ["line"];
const EVERY_COLOR: string[] = [
  ...new Set([...RULES.flatMap(({ names, on }: ContrastRule): string[] => [...on, ...names]), ...HELD_TO_NO_CONTRAST]),
];

/** Every color of the theme. In each of the eight sets it can be read or seen on every background that it can stand on. */
export const EverySet: StoryObj = { render: renderSamples, play: expectContrastInEverySet };

export default {} satisfies Meta;

/** How much some colors have to stand out from what they stand on. */
interface ContrastRule {
  names: string[];
  on: string[];
  least: number;
}

function renderSamples(): React.ReactElement {
  return (
    <ul>
      {EVERY_COLOR.map((name: string): React.ReactElement => (
        <li key={name}>
          <span data-color={name} style={{ backgroundColor: `var(--color-${name})`, paddingInline: "1rem" }} /> {name}
        </li>
      ))}
    </ul>
  );
}

async function expectContrastInEverySet({ canvasElement }: StoryContext): Promise<void> {
  const sets = new Set<string>();
  await expect(EVERY_COLOR.toSorted()).toEqual(colorsInTheme());
  await expect(document.documentElement).toHaveStyle({ colorScheme: "light dark" });

  await inEverySet(async ({ theme, colorVision }: ThemeChoice): Promise<void> => {
    await expect(document.documentElement).toHaveStyle({ colorScheme: theme });
    await expect(tooWeakColors(canvasElement), `${theme}, ${colorVision}`).toEqual([]);
    sets.add(EVERY_COLOR.map((name: string): string => colorOf(name, canvasElement)).join());
  });

  // Two equal sets would mean that one of the attributes changes nothing.
  await expect(sets.size).toBe(EVERY_SET);
}

// Reads the names from the style sheets, so that a color which the story does not know is noticed.
function colorsInTheme(): string[] {
  const names: string[] = Array.from(document.styleSheets)
    .flatMap((sheet: CSSStyleSheet): CSSRule[] => Array.from(sheet.cssRules))
    .filter((rule: CSSRule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    .flatMap((rule: CSSStyleRule): string[] => Array.from(rule.style))
    .filter((property: string): boolean => property.startsWith("--color-"))
    .map((property: string): string => property.replace("--color-", ""));

  return [...new Set(names)].toSorted();
}

function tooWeakColors(canvas: HTMLElement): string[] {
  return RULES.flatMap(({ names, on, least }: ContrastRule): string[] =>
    on.flatMap((background: string): string[] => weakerThan(least, names, background, canvas)),
  );
}

function weakerThan(least: number, names: string[], background: string, canvas: HTMLElement): string[] {
  return names
    .filter((name: string): boolean => contrastOf(colorOf(name, canvas), colorOf(background, canvas)) < least)
    .map((name: string): string => `${name} on ${background}`);
}

// The custom property itself reads as the text light-dark(...), so the color is taken from the sample that shows it.
function colorOf(name: string, canvas: HTMLElement): string {
  const sample: Element | null = canvas.querySelector(`[data-color="${name}"]`);
  if (sample === null) {
    throw new Error(`The story shows no color named "${name}".`);
  }

  return getComputedStyle(sample).backgroundColor;
}
