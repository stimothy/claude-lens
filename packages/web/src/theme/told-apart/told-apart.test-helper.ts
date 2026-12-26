import { ColorVision } from "../theme-choice";
import { ColorVisionModel, seenWith } from "./color-vision.test-helper";
import { LinearColor } from "./linear-color.test-helper";
import { distanceBetween } from "./oklab.test-helper";
import { ColorSet } from "./theme-sets.test-helper";

const LEAST_DISTANCE = 15;

const MODELS: Record<ColorVision, ColorVisionModel[]> = {
  default: [],
  protan: ["protan, Machado"],
  deutan: ["deutan, Machado"],
  // The model of Machado is less sure for this one, so another one has a say too.
  tritan: ["tritan, Machado", "tritan, Brettel"],
};

interface Look {
  name: string;
  colors: ColorSet["colors"];
}

/**
 * Finds the colors of a group that look alike in a set, and says how far apart they are. In a set for color blindness they are
 * looked at in the way of those that it is for, and also as they are, for whoever has a milder form.
 *
 * @param group - The names of the colors, without "--color-".
 * @throws {@link Error} if the set lacks one of them.
 */
export function tooClosePairs(group: string[], { colorVision, colors }: ColorSet): string[] {
  const asTheyAre: Look = { name: "without a simulation", colors };
  const simulated: Look[] = MODELS[colorVision].map((model: ColorVisionModel): Look => ({
    name: `as seen with ${model}`,
    colors: simulatedWith(model, colors),
  }));

  return [asTheyAre, ...simulated].flatMap((look: Look): string[] => tooClosePairsIn(look, group));
}

function simulatedWith(model: ColorVisionModel, colors: ColorSet["colors"]): ColorSet["colors"] {
  const simulated = new Map<string, LinearColor>();
  for (const [name, color] of colors) {
    simulated.set(name, seenWith(model, color));
  }

  return simulated;
}

function tooClosePairsIn(look: Look, group: string[]): string[] {
  const tooClose: string[] = [];
  for (const [index, first] of group.entries()) {
    for (const second of group.slice(index + 1)) {
      const distance: number = distanceBetween(colorNamed(first, look), colorNamed(second, look));
      if (distance < LEAST_DISTANCE) {
        tooClose.push(`${first} and ${second} are ${distance.toFixed(1)} apart ${look.name}`);
      }
    }
  }

  return tooClose;
}

function colorNamed(name: string, { colors }: Look): LinearColor {
  const color: LinearColor | undefined = colors.get(name);
  if (color === undefined) {
    throw new Error(`The theme has no color named "${name}".`);
  }

  return color;
}
