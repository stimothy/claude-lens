import { LinearColor, Matrix, transformed, Triple, weighed } from "./linear-color.test-helper";

// Gustavo M. Machado, Manuel M. Oliveira and Leandro A. F. Fernandes, "A Physiologically-based Model for Simulation of
// Color Vision Deficiency", IEEE Transactions on Visualization and Computer Graphics 15 (2009), number 6, pages 1291-1298.
// The values for severity 1.0, the full form, from
// https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html. That page does not say whether they are
// meant for linear or for encoded RGB. They are applied to linear RGB here, as the open implementations do.
const MACHADO_PROTAN: Matrix = [
  [0.152286, 1.052583, -0.204868],
  [0.114503, 0.786281, 0.099216],
  [-0.003882, -0.048116, 1.051998],
];
const MACHADO_DEUTAN: Matrix = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.01182, 0.04294, 0.968881],
];
const MACHADO_TRITAN: Matrix = [
  [1.255528, -0.076749, -0.178779],
  [-0.078411, 0.930809, 0.147602],
  [0.004733, 0.691367, 0.3039],
];

// The model of Hans Brettel, Françoise Viénot and John D. Mollon from 1997, which has one matrix for each side of a plane.
// The paper gives no values for sRGB. These are derived for it in libDaltonLens by Nicolas Burrus, in libDaltonLens.c, which
// is in the public domain: https://github.com/DaltonLens/libDaltonLens.
const BRETTEL_TRITAN_PLANE: Triple = [0.03901, -0.02788, -0.01113];
const BRETTEL_TRITAN_ABOVE: Matrix = [
  [1.01277, 0.13548, -0.14826],
  [-0.01243, 0.86812, 0.14431],
  [0.07589, 0.805, 0.11911],
];
const BRETTEL_TRITAN_BELOW: Matrix = [
  [0.93678, 0.18979, -0.12657],
  [0.06154, 0.81526, 0.1232],
  [-0.37562, 1.12767, 0.24796],
];

/** The full form of a type of color blindness, and whose model of it. */
export type ColorVisionModel = "deutan, Machado" | "protan, Machado" | "tritan, Brettel" | "tritan, Machado";

/** Works out how a color looks to somebody with a type of color blindness, as a color that everybody else sees so. */
export function seenWith(model: ColorVisionModel, color: LinearColor): LinearColor {
  const [red, green, blue]: Triple = transformed(matrixOf(model, color), color);

  return [clamped(red), clamped(green), clamped(blue)];
}

function matrixOf(model: ColorVisionModel, color: LinearColor): Matrix {
  switch (model) {
    case "protan, Machado":
      return MACHADO_PROTAN;
    case "deutan, Machado":
      return MACHADO_DEUTAN;
    case "tritan, Machado":
      return MACHADO_TRITAN;
    case "tritan, Brettel":
      return weighed(BRETTEL_TRITAN_PLANE, color) >= 0 ? BRETTEL_TRITAN_ABOVE : BRETTEL_TRITAN_BELOW;
  }
}

// A screen shows no light below none and none above its full one.
function clamped(part: number): number {
  return Math.min(1, Math.max(0, part));
}
