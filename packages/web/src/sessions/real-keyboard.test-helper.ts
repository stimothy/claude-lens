/**
 * Presses keys on the keyboard of the test browser, as a user does. The simulated keys of Storybook do not reach what the
 * browser itself does with a key, such as unfolding a line. Only the component tests have this keyboard, and Storybook's
 * interface does not, so it is loaded only once a story presses a key.
 */
export async function pressOnRealKeyboard(keys: string): Promise<void> {
  const browser: typeof import("vitest/browser") = await import("vitest/browser");
  await browser.userEvent.keyboard(keys);
}
