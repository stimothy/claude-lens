/** Every text of the list of sessions and of the page behind each entry. This is the one place to change them. */
export const WORDING = {
  list: "Sessions",
  partsOfTheList: "Parts of the list",
  olderSessions: "Older sessions",
  newestSessions: "Newest sessions",

  untitled: (id: string): string => `Untitled session ${id.slice(0, 8)}`,
  unknownProject: "Unknown project",
  unknown: "Unknown",
  running: "Running",
  perhapsRunning: "Not known whether it runs",

  cost: "Cost",
  bite: "BITE",
  models: "Models",
  noModels: "None yet",
  started: "Started",
  lastActive: "Last active",
  atLeast: (figure: string): string => `at least ${figure}`,
  incomplete: "Incomplete: a part of this session could not be read or saved, so its figures can be too low.",
  someWithoutPrice: (calls: string, isOne: boolean): string =>
    `${calls} ${isOne ? "call has" : "calls have"} no known price, so the cost and the BITE are higher than shown.`,
  allWithoutPrice: (calls: string, isOne: boolean): string =>
    `${calls} ${isOne ? "call has" : "calls have"} no known price.`,
  notUnderstood: (calls: string, isOne: boolean): string =>
    `The usage of ${calls} ${isOne ? "call" : "calls"} is not fully understood.`,
  searchesNotInCost: (searches: string, isOne: boolean): string =>
    `The charge for ${searches} web ${isOne ? "search" : "searches"} is not in the cost.`,

  loading: "Loading the sessions...",
  noSessions: "No sessions yet. They appear here by themselves once Claude Code has written one.",
  noOlderSessions: "There are no older sessions.",
  noAnswer:
    "claude-lens gives no answer at the moment, so what is shown can be out of date. This page tries again by itself.",
  historyUnavailable: "The history of the sessions cannot be read at the moment. This page tries again by itself.",
  serverFailure: "The sessions could not be loaded. claude-lens has written the error to its output.",
  tryAgain: "Try again",
  unknownPlace: "The address of this page names a place in the list that does not exist.",
  unexpectedAnswer: "This page and claude-lens do not fit together, as after an update.",
  loadAnew: "Load this page anew",

  session: "Session",
  sessionNotBuilt: "The page of a session is not built yet.",
  backToList: "Go to the list of sessions",
} as const;
