/** Every text of the page that says what the two main figures mean, and of the link to it. */
export const WORDING = {
  title: "What BITE and Cost mean",

  bite: "BITE",
  aboutBite:
    "BITE stands for Base Input Token Equivalent. It counts every token by its price relative to a token of uncached input, so sessions can be compared whatever their model.",
  cost: "Cost",
  aboutCost:
    "Cost is what the tokens cost at the prices of the API, without the charge for web searches. With a subscription it is an estimate and not what you paid.",
  calls: "Which calls count",
  branchedSession:
    "A session that was branched in Claude Code shows only the calls that were made in it. The calls from before count for the session that it was branched from.",
  rewoundTurns:
    "After a rewind, the calls of the turns that were rewound away still count, because their tokens were used all the same.",
  leastSign: "The sign ≥",
  aboutLeastSign:
    "A figure with ≥ before it is at least that much. It can be higher, and the page of the session says why.",
} as const;
