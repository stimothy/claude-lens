/**
 * Gives the page another size of text, as a user can in the settings of the browser, until the story has ended. It differs from
 * the real setting in one point: a `rem` in a media query keeps its 16 pixels.
 *
 * @param size - The size of text of the root element, such as `24px`.
 * @returns What a story takes as its `beforeEach`.
 */
export function enlargeText(size: string): () => () => void {
  return (): (() => void) => {
    const { style }: HTMLElement = document.documentElement;
    style.fontSize = size;

    return (): void => {
      style.fontSize = "";
    };
  };
}
