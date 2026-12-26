import { QueryKey } from "@tanstack/react-query";

import { ServerAnswers } from "./server-answers";
import { ShownAnswer, useServerAnswer } from "./use-server-answer";
import { SettingsOverview } from "@claude-lens/contract";

const SETTINGS_KEY: QueryKey = ["settings"];

/**
 * Shows what the settings of Claude Code say of auto-compact, and how large the history is. No event of the server tells of a
 * change of these, so they are asked for only when they begin to be shown and with everything else that a page shows.
 */
export function useSettings(server: ServerAnswers): ShownAnswer<SettingsOverview> {
  return useServerAnswer(server, SETTINGS_KEY, (): Promise<SettingsOverview> => server.api.settings());
}
