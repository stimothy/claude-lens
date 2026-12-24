/** The width of the window in the first run of every story, in CSS pixels. */
export const WIDE_WINDOW = 1200;

/** The width of the window in the second run of every story: the narrowest one at which the app has to work. */
export const NARROW_WINDOW = 320;

let setWidthOfRun: (() => Promise<void>) | undefined;

/** Has every story from here on start by setting the width of its window. Only the component tests ask for this. */
export function onStartOfStory(setWidth: () => Promise<void>): void {
  setWidthOfRun = setWidth;
}

/** Gives the window the width of this run. In Storybook's interface it does nothing: there, the user sets the width. */
export async function giveWindowItsWidth(): Promise<void> {
  await setWidthOfRun?.();
}
