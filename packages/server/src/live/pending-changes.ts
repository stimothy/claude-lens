import { LiveEvents } from "@claude-lens/contract";

// Above this, a page asks again for all that it shows. It also bounds what a page that reads nothing can cost.
const MOST_SESSIONS = 100;

/** Something that the pages should hear of. */
export type Change = { kind: "reading" } | { kind: "running" } | { kind: "sessions"; sessionIds: readonly string[] };

/** What one page has not been told yet: each thing once, however often it changed. */
export class PendingChanges {
  private readonly sessionIds = new Set<string>();
  private areTooMany = false;
  private hasReadingChanged = false;
  private hasRunningChanged = false;

  /** Whether there is nothing to tell. */
  get isEmpty(): boolean {
    return this.sessionIds.size === 0 && !this.areTooMany && !this.hasReadingChanged && !this.hasRunningChanged;
  }

  /** Adds a change to the others. */
  add(change: Change): void {
    switch (change.kind) {
      case "reading":
        this.hasReadingChanged = true;
        break;
      case "running":
        this.hasRunningChanged = true;
        break;
      case "sessions":
        this.addSessions(change.sessionIds);
        break;
    }
  }

  /** Hands everything over in the form of server-sent events, and is empty then. */
  take(): string {
    const events: string[] = [
      ...(this.sessionIds.size > 0 || this.areTooMany
        ? [eventOf("sessions", { sessionIds: this.areTooMany ? null : [...this.sessionIds] })]
        : []),
      ...(this.hasReadingChanged ? [eventOf("reading", {})] : []),
      ...(this.hasRunningChanged ? [eventOf("running", {})] : []),
    ];
    this.sessionIds.clear();
    this.areTooMany = false;
    this.hasReadingChanged = false;
    this.hasRunningChanged = false;

    return events.join("");
  }

  private addSessions(sessionIds: readonly string[]): void {
    for (const sessionId of this.areTooMany ? [] : sessionIds) {
      this.sessionIds.add(sessionId);
    }
    if (this.sessionIds.size > MOST_SESSIONS) {
      this.areTooMany = true;
      this.sessionIds.clear();
    }
  }
}

/** Writes one event. JSON has no line break outside of an escape, and a line break would end the data. */
function eventOf<Name extends keyof LiveEvents>(name: Name, data: LiveEvents[Name]): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}
