/** A program of the system that opens an address in the browser of the user. */
export interface OpeningProgram {
  /** Its name, by which the system finds it. */
  name: string;
  /** What it is told before the address. */
  words: string[];
}

/** Names the program that opens an address. Every system but macOS and Windows is taken for a Linux with a desktop. */
export function openingProgramOf(system: NodeJS.Platform): OpeningProgram {
  switch (system) {
    case "darwin":
      return { name: "open", words: [] };
    case "win32":
      return { name: "rundll32", words: ["url.dll,FileProtocolHandler"] };
    default:
      return { name: "xdg-open", words: [] };
  }
}
