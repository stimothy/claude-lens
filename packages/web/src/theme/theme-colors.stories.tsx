import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { contrastOf } from "./contrast.test-helper";
import { COLOR_VISIONS, showChoice, Theme } from "./theme-choice";

const READ_AS_TEXT = 4.5;
const SEEN_AS_A_SHAPE = 3;

const SHOWN_THEMES: Theme[] = ["light", "dark"];
const BACKGROUNDS: string[] = ["page", "surface"];
const TEXT_COLORS: string[] = ["text", "text-muted", "action", "success", "warning", "error"];
const SHAPE_COLORS: string[] = ["border", "focus", "series-1", "series-2", "series-3", "series-4"];

const EVERY_COLOR: string[] = [...BACKGROUNDS, "action-text", ...TEXT_COLORS, ...SHAPE_COLORS];

/** Every color of the theme. Each of the eight sets has enough contrast to its backgrounds to be read or seen. */
export const EverySet: StoryObj = { render: renderSamples, play: expectContrastInEverySet };

export default {} satisfies Meta;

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

  for (const theme of SHOWN_THEMES) {
    for (const colorVision of COLOR_VISIONS) {
      showChoice(document.documentElement, { theme, colorVision });

      await expect(document.documentElement).toHaveStyle({ colorScheme: theme });
      await expect(tooWeakColors(canvasElement), `${theme}, ${colorVision}`).toEqual([]);
      sets.add([...TEXT_COLORS, ...SHAPE_COLORS].map((name: string): string => colorOf(name, canvasElement)).join());
    }
  }

  // Two equal sets would mean that one of the attributes changes nothing.
  await expect(sets.size).toBe(SHOWN_THEMES.length * COLOR_VISIONS.length);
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
  return [
    ...BACKGROUNDS.flatMap((background: string): string[] => [
      ...weakerThan(READ_AS_TEXT, TEXT_COLORS, background, canvas),
      ...weakerThan(SEEN_AS_A_SHAPE, SHAPE_COLORS, background, canvas),
    ]),
    ...weakerThan(READ_AS_TEXT, ["action-text"], "action", canvas),
  ];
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
