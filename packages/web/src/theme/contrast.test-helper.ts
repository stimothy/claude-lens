interface Color {
  red: number;
  green: number;
  blue: number;
}

/**
 * Works out the contrast of two colors as WCAG defines it, from 1 for equal colors to 21 for black on white.
 *
 * @throws {@link TypeError} if one of them is not written the way a browser writes a computed color.
 */
export function contrastOf(color: string, background: string): number {
  const luminances: number[] = [color, background].map((text: string): number => luminanceOf(parsed(text)));

  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

/** Works out how much light a channel of a written color gives, from 0 for none to 1 for all, out of its 0 to 255. */
export function linearShare(channel: number): number {
  const share: number = channel / 255;

  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}

function parsed(text: string): Color {
  const parts: RegExpExecArray | null = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(text);
  if (parts === null) {
    throw new TypeError(`"${text}" is not a solid color.`);
  }

  return { red: Number(parts[1]), green: Number(parts[2]), blue: Number(parts[3]) };
}

function luminanceOf({ red, green, blue }: Color): number {
  return 0.2126 * linearShare(red) + 0.7152 * linearShare(green) + 0.0722 * linearShare(blue);
}
