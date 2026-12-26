// What may hold more than it shows. Every other element fails, a box that scrolls sideways inside the page too. Another
// exception has to be decided first. It is then added here with its reason, for the review to see.
const MAY_HOLD_MORE_THAN_IT_SHOWS: string[] = [
  // A text that the user writes scrolls inside its field by nature. A button written as an input holds a label instead, and
  // so does the field for a file.
  "input:not([type=button], [type=file], [type=reset], [type=submit])",
];
// Browsers place an element at a fraction of a pixel, and less than this is not seen.
const UNSEEN_PIXELS = 0.5;

/**
 * Finds what does not fit into the window as it is now: an element whose content is wider than itself, one that reaches
 * past the left or the right edge, and one that hides the lower part of its content. An empty list means that there is none
 * of these. Something can still be cut off in another way, and docs/design/0018-stories-and-component-tests.md lists how.
 */
export function findWhatDoesNotFit(): string[] {
  return Array.from(document.querySelectorAll("*")).flatMap(problemsOf);
}

function problemsOf(element: Element): string[] {
  const { left, right }: DOMRect = element.getBoundingClientRect();
  const windowWidth: number = document.documentElement.clientWidth;
  const problems: string[] = [];

  if (element.scrollWidth > element.clientWidth && !element.matches(MAY_HOLD_MORE_THAN_IT_SHOWS.join())) {
    problems.push(`is ${element.clientWidth} pixels wide and its content ${element.scrollWidth}`);
  }
  if (left < -UNSEEN_PIXELS) {
    problems.push("reaches past the left edge of the window");
  }
  if (right > windowWidth + UNSEEN_PIXELS) {
    problems.push("reaches past the right edge of the window");
  }
  if (element.scrollHeight > element.clientHeight && hidesWhatIsBelow(element)) {
    problems.push(`is ${element.clientHeight} pixels high and hides the rest of its content`);
  }

  return problems.map((problem: string): string => `${openingTagOf(element)} ${problem}`);
}

function hidesWhatIsBelow(element: Element): boolean {
  return ["hidden", "clip"].includes(getComputedStyle(element).overflowY);
}

function openingTagOf(element: Element): string {
  return (element.cloneNode(false) as Element).outerHTML.replace(/<\/[^>]*>$/, "");
}
