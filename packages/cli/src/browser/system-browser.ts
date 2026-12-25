import { ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";

import { Browser, BrowserNotOpenedError } from "./browser";
import { OpeningProgram } from "./opening-program";

const LONGEST_OPENING_IN_MILLISECONDS = 3000;

/** Opens a page with a program of the system, which gets the address as it is, without a shell that could read more in it. */
export class SystemBrowser implements Browser {
  private readonly longestOpening: number;
  private readonly program: OpeningProgram;

  /** Takes the program, and how many milliseconds it has to fail. */
  constructor(program: OpeningProgram, longestOpening: number = LONGEST_OPENING_IN_MILLISECONDS) {
    this.program = program;
    this.longestOpening = longestOpening;
  }

  /**
   * Starts the program and waits until it ends. One that goes on after the limit is taken for the browser itself, or for
   * something that waits for it, and is left alone. It keeps no hold on this process and its terminal.
   *
   * @throws {@link BrowserNotOpenedError} if the program is not there or fails before the limit.
   */
  async open(address: string): Promise<void> {
    const limit: AbortSignal = AbortSignal.timeout(this.longestOpening);
    const { name, words }: OpeningProgram = this.program;
    const opening: ChildProcess = spawn(name, [...words, address], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    let code: unknown;
    try {
      [code] = (await once(opening, "exit", { signal: limit })) as unknown[];
    } catch (error: unknown) {
      if (limit.aborted) {
        opening.unref();

        return;
      }

      throw new BrowserNotOpenedError({ cause: error });
    }
    if (code !== 0) {
      throw new BrowserNotOpenedError();
    }
  }
}
