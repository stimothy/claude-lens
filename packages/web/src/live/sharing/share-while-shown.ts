import { bringsPageBack, SeenDocument } from "../../api";
import { SharedLiveUpdates } from "./shared-live-updates";

/**
 * Has a page share the stream from now until the user leaves it. When the browser brings the page back, it begins anew. A
 * page that is seen again, or goes on after the browser had frozen it, looks whether there still is a leader.
 */
export function shareWhileShown(
  updates: Pick<SharedLiveUpdates, "greet" | "leave" | "start">,
  document: SeenDocument,
  window: EventTarget,
): void {
  updates.start();
  document.addEventListener("visibilitychange", (): void => updates.greet());
  document.addEventListener("resume", (): void => updates.greet());
  window.addEventListener("pagehide", (): void => updates.leave());
  window.addEventListener("pageshow", (event: Event): void => {
    if (bringsPageBack(event)) {
      updates.start();
    }
  });
}
