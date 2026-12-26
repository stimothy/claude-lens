import { PriceProperty, TokenUsage } from "@claude-lens/contract";

// The texts of the app are English, whatever the language of the browser is.
const ENGLISH_LIST = new Intl.ListFormat("en-US", { type: "conjunction" });

/** Every text of the list of sessions and of the page behind each entry. This is the one place to change them. */
export const WORDING = {
  list: "Sessions",
  partsOfTheList: "Parts of the list",
  olderSessions: "Older sessions",
  newestSessions: "Newest sessions",

  untitled: (id: string): string => `Untitled session ${shortIdOf(id)}`,
  unknownProject: "Unknown project",
  unknown: "Unknown",
  running: "Running",
  perhapsRunning: "Not known whether it runs",

  cost: "Cost",
  bite: "BITE",
  meaningOfFigures: {
    line: "What BITE and Cost mean",
    bite: "BITE stands for Base Input Token Equivalent. It counts every token by its price relative to a token of uncached input, so sessions can be compared whatever their model.",
    cost: "Cost is what the tokens cost at the prices of the API, without the charge for web searches. With a subscription it is an estimate and not what you paid.",
  },
  models: "Models",
  noneYet: "None yet",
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
  allSessions: "All sessions",
  loadingSession: "Loading the session...",
  unknownSession:
    "claude-lens does not know this session. If Claude Code has only just begun it, it appears here by itself.",
  sessionFailure: "The session could not be loaded. claude-lens has written the error to its output.",

  project: "Project",
  sessionId: "Session ID",
  contextAtLastCall: "Context at the last call",
  tokensInContext: (tokens: string, isOne: boolean): string => `${tokens} ${isOne ? "token" : "tokens"}`,
  startToLastActivity: "From start to last activity",
  calls: "API calls",
  agents: "Agents",
  notInPriceList: (properties: string[]): string => `The price list does not know ${ENGLISH_LIST.format(properties)}.`,
  unknownProperty: {
    model: "the model",
    processingPlace: "the place of processing",
    serviceTier: "the service tier",
    speed: "the speed",
  } satisfies Record<PriceProperty, string>,
  propertyOfCalls: (property: string, calls: string, isOne: boolean): string =>
    `${property} of ${calls} ${isOne ? "call" : "calls"}`,
  rowsNotUnderstood: (rows: string, isOne: boolean): string =>
    isOne
      ? "1 row of the transcripts was not understood. What it says is missing here, so a figure can be too low if it is a call."
      : `${rows} rows of the transcripts were not understood. What they say is missing here, so a figure can be too low if a call is among them.`,

  overTime: "Over time",
  soFar: { bite: "BITE so far", costInDollars: "Cost so far" },
  untilTime: (figure: string, time: string): string => `${figure} until ${time}`,
  growth: (figure: string, total: string): string => `${figure}: ${total}`,
  aboutChart: (figure: string, from: string, to: string): string =>
    `${figure}, from ${from} to ${to}. The table below holds the same figures.`,
  dashed: (reasons: string[]): string => `Dashed: at least this much, because ${ENGLISH_LIST.format(reasons)}.`,
  whyDashed: {
    incomplete: "a part of this session is missing",
    unsureCalls: "calls up to there have no sure price",
    webSearches: "the charge for web searches is not known",
    uncheckedCalls: "the newest calls are not yet checked for web searches",
  },
  sameAsTable: "The same as a table",
  until: "Until",
  callsInBetween: "Calls",

  loadingChart: "Loading the chart...",
  noCallToDraw: "No call yet, so there is nothing to draw.",
  oneCallToDraw: "One call so far, so there is no growth to draw.",
  oneMomentToDraw: "All calls so far were answered at the same moment, so there is no growth to draw.",
  noPriceToDraw: "No call has a known price, so there is nothing to draw.",
  callsNotFound: "claude-lens did not find the calls of this session.",
  chartFailure: "The chart could not be loaded. claude-lens has written the error to its output.",
  newerChartFailure: "Newer charts could not be loaded. claude-lens has written the error to its output.",
  olderCharts: "The charts below are from an earlier answer.",

  tokens: "Tokens",
  kindOfToken: "Kind",
  kindsOfTokens: {
    uncachedInput: "Uncached input",
    output: "Output",
    fiveMinuteCacheWrite: "Written to the cache for 5 minutes",
    oneHourCacheWrite: "Written to the cache for 1 hour",
    cacheRead: "Read from the cache",
  } satisfies Record<keyof TokenUsage, string>,
  allCalls: "All calls",
  lastCall: "Last call",
  aboutLastCall: "The last call is that of the main conversation. All but its output is the context.",
} as const;

/** The first characters of the ID of a session, which tell most sessions apart. */
export function shortIdOf(id: string): string {
  return id.slice(0, 8);
}
