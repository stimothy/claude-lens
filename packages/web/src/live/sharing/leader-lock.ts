/**
 * Why a request for the lock is over although the page did not end it.
 *
 * - `interrupted`: another page has taken the lock over, or the browser has dropped the request.
 * - `refused`: the browser gives this page no lock at all.
 */
export type EndOfLockRequest = "interrupted" | "refused";

/** What a page asks for. */
export interface LockRequest {
  /** Takes the lock from the page that has it instead of waiting for it. */
  takeOver: boolean;
  /** Hears that the page has the lock. */
  onGranted: () => void;
  /** Hears that the request is over, before or after the page had the lock, and that nothing more follows. */
  onEnded: (why: EndOfLockRequest) => void;
}

/** The port to a lock that only one page of a browser has at a time. The browser takes it back from a page that is gone. */
export interface LeaderLock {
  /**
   * Asks for the lock.
   *
   * @returns What withdraws the request or gives the lock back. Nothing is heard of the request after that.
   */
  request: (request: LockRequest) => () => void;
}
