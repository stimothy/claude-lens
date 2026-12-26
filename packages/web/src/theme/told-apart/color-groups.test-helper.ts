/**
 * The colors that have to be told apart, by their names without "--color-". Any two of a group have to look different. A new
 * color of the theme goes into a group here, or onto the list below with its reason. A color can be in more than one group.
 */
export const COLOR_GROUPS: string[][] = [
  // The lines of the charts.
  ["series-1", "series-2", "series-3", "series-4", "series-5"],
  // What stands on a page in a color that means something. "action" is the color of links and buttons.
  ["success", "warning", "error", "action"],
];

/** Every other color of the theme. */
export const COLORS_IN_NO_GROUP: UngroupedColor[] = [
  { name: "page", reason: "A background. What stands on it is held to a contrast." },
  { name: "surface", reason: "A background. What stands on it is held to a contrast." },
  { name: "tint", reason: "A background. What stands on it is held to a contrast." },
  { name: "bar", reason: "The background of the bar at the top. What stands on it is held to a contrast." },
  { name: "bar-text", reason: "Stands only on the bar, and is held to a contrast there." },
  {
    name: "bar-mark",
    reason: "Stands only on the bar, and is held to a contrast there. A line below the marked word says the same.",
  },
  {
    name: "text",
    reason: "Plain text. A word in the color of a state stays readable beside it, and loses only emphasis.",
  },
  { name: "text-muted", reason: "Plain text that matters less, and is as readable." },
  { name: "action-text", reason: "Stands only on the color of actions, and is held to a contrast there." },
  { name: "border", reason: "The edge of a thing or the axis of a chart, which its place tells and not its color." },
  { name: "line", reason: "A line that only guides the eye, which its place tells and not its color." },
  { name: "focus", reason: "The outline of what has the focus, which its shape tells and not its color." },
];

/** A color that nobody has to tell from the others by its color. */
export interface UngroupedColor {
  /** The name of the color, without "--color-". */
  name: string;
  /** Why it is in no group. */
  reason: string;
}
