import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { findWhatDoesNotFit } from "../.storybook/window-fit";

const WORDS: string = "word ".repeat(300);
const LONG_WORD: string = "a".repeat(300);

// Each of these breaks only the one rule that it names, so that every rule is needed.
const DOES_NOT_FIT: [string, string][] = [
  [`<p style="overflow: hidden; white-space: nowrap">${WORDS}</p>`, "and its content"],
  [`<p style="overflow: clip; white-space: nowrap">${WORDS}</p>`, "and its content"],
  [`<p style="overflow: auto; white-space: nowrap">${WORDS}</p>`, "and its content"],
  ['<button style="width: 3rem; white-space: nowrap">A long label</button>', "and its content"],
  ['<input type="submit" style="width: 3rem" value="A long label">', "and its content"],
  ['<input type="file" style="width: 3rem">', "and its content"],
  ['<p style="margin-left: -1px">Text</p>', "past the left edge"],
  ['<p style="position: fixed; right: -1px">Text</p>', "past the right edge"],
  [`<p style="overflow: hidden; height: 1rem">${WORDS}</p>`, "hides the rest"],
  [`<p style="overflow: clip; height: 1rem">${WORDS}</p>`, "hides the rest"],
];
const FITS: string[] = [
  `<p>${WORDS}</p>`,
  `<p style="overflow-wrap: anywhere">${LONG_WORD}</p>`,
  `<p>Text with <a href="/">a link</a></p>`,
  `<p style="overflow: hidden auto; height: 1rem">${WORDS}</p>`,
  `<input style="width: 3rem" value="${LONG_WORD}">`,
  '<button style="position: absolute; clip-path: inset(50%)">Shown only with the focus</button>',
  '<p style="position: fixed; right: -0.4px; left: -0.4px">Text</p>',
];

// Kept between the two runs of a story, which share a page.
const widthsOfRuns: number[] = [];

/** The first run of a story has a wide window and the second a narrow one. */
export const BothWidths: StoryObj = { render: renderText, play: expectWideThenNarrow };

/** Every story is drawn in a wide font, and not in the font of the app, which is another one on every computer. */
export const WideFont: StoryObj = { render: renderText, play: expectWideFont };

/** What the check of the width says about made-up elements. Every other story is held to it after each of its runs. */
export const EveryRule: StoryObj = { render: renderText, play: expectEachIsJudged };

// They show nothing of the app, so Storybook's interface leaves them out.
export default { tags: ["!dev"] } satisfies Meta;

function renderText(): React.ReactElement {
  return <p>Text</p>;
}

async function expectWideThenNarrow(): Promise<void> {
  widthsOfRuns.push(window.innerWidth);

  await expect([[1200], [1200, 320]]).toContainEqual(widthsOfRuns);
}

async function expectWideFont({ canvas }: StoryContext): Promise<void> {
  await expect(getComputedStyle(canvas.getByText("Text")).fontFamily).toMatch(/^Verdana, /);
}

async function expectEachIsJudged({ canvasElement }: StoryContext): Promise<void> {
  const place: HTMLElement = document.createElement("div");
  canvasElement.append(place);

  for (const [html, problem] of DOES_NOT_FIT) {
    place.innerHTML = html;
    await expect(findWhatDoesNotFit(), html).toEqual([expect.stringContaining(problem)]);
  }
  for (const html of FITS) {
    place.innerHTML = html;
    await expect(findWhatDoesNotFit(), html).toEqual([]);
  }

  place.remove();
}
