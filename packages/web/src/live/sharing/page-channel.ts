import { PageMessage } from "./page-message";

/** The port to the other pages of the same browser. A page does not hear its own messages. */
export interface PageChannel {
  /** Tells all other pages. */
  post: (message: PageMessage) => void;
  /** Has a function called with every message of another page, which can be one of another build. */
  listen: (hear: (message: unknown) => void) => void;
}
