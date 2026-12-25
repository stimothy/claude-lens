import { LeaderLock, LockRequest } from "../sharing/leader-lock";

/** Decides who leads with a lock of the browser, which only one page has at a time. */
export class BrowserLeaderLock implements LeaderLock {
  private readonly name: string;

  /** Takes the name of the lock. The pages that use the same one have one leader. */
  constructor(name: string) {
    this.name = name;
  }

  /** @inheritDoc */
  request({ takeOver, onGranted, onEnded }: LockRequest): () => void {
    if (!("locks" in navigator)) {
      onEnded("refused");
      return doNothing;
    }

    const withdrawal = new AbortController();
    let isWithdrawn = false;
    let giveBack: () => void = doNothing;
    // The browser accepts no signal for a request that takes the lock over, which has nothing to wait for either.
    const options: LockOptions = takeOver ? { steal: true } : { signal: withdrawal.signal };
    navigator.locks
      .request(this.name, options, async (): Promise<void> => {
        if (isWithdrawn) {
          return;
        }
        const isGivenBack = new Promise<void>((resolve: () => void): void => {
          giveBack = resolve;
        });
        onGranted();
        await isGivenBack;
      })
      .catch((error: unknown): void => {
        if (!isWithdrawn) {
          onEnded(error instanceof DOMException && error.name === "AbortError" ? "interrupted" : "refused");
        }
      });

    return (): void => {
      isWithdrawn = true;
      withdrawal.abort();
      giveBack();
    };
  }
}

function doNothing(): void {
  // The page has no lock that it could give back.
}
