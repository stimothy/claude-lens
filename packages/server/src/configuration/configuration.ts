import { Places } from "./places";

/** What the server needs to know before it can start, worked out once and handed on by the start-up code. */
export interface Configuration extends Places {
  /** The port that the server listens on. At 0, which no setting can say, the system chooses a free one. */
  port: number;
  /** What the user should hear about the settings although the server can start with them, in whole sentences. */
  warnings: string[];
}
