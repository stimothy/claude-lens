import { useSyncExternalStore } from "react";

import { Connection, LiveUpdates } from "./live-updates";

/** Shows how the page stands to the server. */
export function useConnection(live: LiveUpdates): Connection {
  return useSyncExternalStore(live.onConnection, (): Connection => live.connection);
}
