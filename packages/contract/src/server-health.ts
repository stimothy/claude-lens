/**
 * What the server tells about itself to whoever asks. It names no path and no user, and says nothing of a session.
 *
 * After an update, the new command asks a server of the old build. So a field may be added, but none is removed, renamed or
 * given other values, or that server counts as one that does not run.
 */
export interface ServerHealth {
  /** Always the same, so that the command line can tell this server from another program on the port. */
  name: "claude-lens";
  /** The ID of the build that runs, or `null` if the server runs from its source. */
  build: string | null;
  /** When the server started, in the form of ISO 8601. */
  startedAt: string;
  /** The ID that the operating system gave the process. */
  processId: number;
  /** Whether the server found a whole build of the web app when it started. */
  webApp: "missing" | "ready";
}
