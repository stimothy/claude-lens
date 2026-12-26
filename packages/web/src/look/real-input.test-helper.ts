/** What the test browser itself offers to a story. Storybook's interface has none of it, so it is loaded only when used. */
type RealInput = typeof import("vitest/browser").userEvent;

/**
 * Presses keys on the keyboard of the test browser, as a user does. The simulated keys of Storybook do not reach what the
 * browser itself does with a key, such as closing a popover.
 */
export async function pressOnRealKeyboard(keys: string): Promise<void> {
  await (await realInput()).keyboard(keys);
}

/**
 * Presses an element with the mouse of the test browser, as a user does. A simulated press does not reach what the browser
 * itself does with a press, such as moving the focus to what holds the element.
 */
export async function pressWithRealMouse(element: HTMLElement): Promise<void> {
  await (await realInput()).click(element);
}

async function realInput(): Promise<RealInput> {
  const { userEvent }: typeof import("vitest/browser") = await import("vitest/browser");

  return userEvent;
}
