---
id: "0005"
title: Pricing
description: "How BITE and the cost of a call are worked out, what the catalog of models holds, including how Claude Code runs each, how a call gets its price from it, and what is reported instead of guessed."
createdAt: 2026-12-24T08:05:05Z
updatedAt: 2026-12-26T09:05:45Z
---

# Pricing

The topic `pricing` in `packages/server/src/pricing/` tells what a call to the API cost. It holds a catalog of Claude's models with their prices, finds the price that applies to a call, and works out two figures from it: the call's BITE and its cost. The [session API](0013-session-api.md#how-the-figures-are-worked-out) prices the calls of a session with it, [Transcripts](0007-transcripts.md) uses the type of the tokens, and [Settings of Claude Code](0020-settings-of-claude-code.md) uses the models of the catalog.

The cost is what the tokens cost at the prices of the API. For somebody with a subscription it is an estimate and not what they paid.

## BITE and cost

BITE stands for Base Input Token Equivalent. The kinds of token have different prices: a model charges more for a token that it writes than for one that it reads, and less for one that it reads from the cache. BITE therefore weights each token by its price relative to the model's base input price, which is the price of a token of uncached input, and adds the results up. A call with a BITE of 3,600 costs as much as 3,600 tokens of uncached input would. This makes calls comparable whatever their model.

The cost follows from it: it is the BITE multiplied by the base input price. The following diagram shows how a call gets both figures.

```mermaid
flowchart LR
    call["The call: model, time, tokens, speed, place, tier"] --> lookup["priceCall finds the price of the call"]
    catalog["Model catalog"] --> lookup
    lookup --> ratios["Ratios"]
    lookup --> base["Base input price"]
    ratios --> bite["callCost weights the tokens and adds them up: BITE"]
    call --> bite
    bite --> cost["callCost multiplies the two: cost"]
    base --> cost
```

The cost covers tokens only. A charge that comes without tokens, such as the one for a web search, is not in it.

## The catalog

The catalog is a JSON file, [claude-models.json](../../packages/server/src/pricing/catalog/claude-models.json), so that [a script](0019-updating-the-prices.md) can write it and a person can read what changed. At its top it names the page the prices come from and the day that page was last read. Below that, it lists every model with its ID, its name, the size of its context window, [what Claude Code does with it](#what-claude-code-does-with-a-model) and its prices. This is one of them:

```json
{
  "id": "claude-haiku-5-5",
  "name": "Haiku 5.5",
  "contextWindowInTokens": 1000000,
  "claudeCode": {
    "readOn": "2026-12-26",
    "defaultAutoCompactWindowInTokens": 400000
  },
  "prices": [
    {
      "appliesFrom": null,
      "baseInputPriceInDollarsPerMillionTokens": 0.1,
      "largePrompt": {
        "abovePromptTokens": 100000,
        "baseInputPriceInDollarsPerMillionTokens": 0.5
      },
      "ratios": {
        "output": 5,
        "fiveMinuteCacheWrite": 1.25,
        "oneHourCacheWrite": 2,
        "cacheRead": 0.1
      },
      "multipliers": {
        "usProcessing": 1.1,
        "batch": 0.5
      }
    }
  ]
}
```

A price holds everything that decides what the model charges:

- **The base input price** is in dollars for a million tokens, the unit in which Claude's prices are published.
- **The ratios** say what a token of each other kind costs relative to it. The published price of a kind of token is the base price multiplied by its ratio, which is how the file is compared with the page. Only the ratio of a cache read differs between today's models.
- **The large prompt price** replaces the base price when the prompt is longer than a limit. The prompt is all the input of the call, with what was read from the cache and written to it. It replaces only the base price, so a model whose ratios also changed with the length of the prompt could not be recorded. Claude's pricing page names only Haiku 5.5 as a model whose price depends on that length, and its ratios stay the same.
- **The multipliers** raise or lower the base price for fast mode, for processing in the United States only, and for a batch. They also apply to the price for a large prompt. A multiplier that is missing means that the model does not offer this. Fast mode exists for a few models only, and the choice of the place exists from the 4.6 generation on.

The large prompt price and the multipliers change the base price and leave the ratios alone. BITE therefore stays comparable between a call in fast mode and one without it, and only the cost differs.

### What Claude Code does with a model

Claude Code compacts a conversation when its context has grown to the auto-compact window. The part `claudeCode` of a model holds the window that it uses when the user has set none, and the day this was read in [its documentation](https://code.claude.com/docs/en/model-config.md#default-auto-compact-thresholds). [D0132](../decisions/2026-12-26.md#d0132-the-catalog-of-models-holds-the-auto-compact-window-that-claude-code-uses-by-default) decides that the catalog holds it. No price depends on it.

On 2026-12-26, the documentation named three cases:

- **400,000 tokens** for the models that Claude Code runs with a million tokens of context by itself. It names "the Fable models, Sonnet 5 and later, Haiku 5.5, and Opus 4.7 and later".
- **200,000 tokens** for Opus 4.6 and Sonnet 4.6. Claude Code uses only that much of their context window, unless the ID of the model ends in `[1m]`. `contextWindowWithoutSuffixInTokens` says so, and only these two have it.
- **The whole context window** for every other model, which is 200,000 tokens for all of them.

The documentation does not name the Mythos models. They have a million tokens of context, but nothing says whether Claude Code compacts them at 400,000. They therefore have no part `claudeCode`, which means that the default is not known.

The figures have no history. When one changes, replace it and its day by hand, from the documentation of Claude Code: it says what Claude Code does now, and nothing that is past is worked out from it. The script of [Updating the prices](0019-updating-the-prices.md) keeps the figures as they are, compares them with nothing and gives none to a model that it adds.

### Prices over time

A model has a list of prices from the oldest to the newest, and a call gets the one that applied at its time. A new price begins at midnight UTC of the day in `appliesFrom` and holds until the next one begins. The first price has `null` there and reaches back as far as the model does, so a known model has a price for every moment.

Each price is complete. When only one figure changes, the new price repeats the others, so a single date says what applied. The size of the context window has no date.

The first prices are the ones that the page showed on the day the file was first written. The page does not say since when they apply, so an earlier price that nobody has added goes unnoticed.

The script of [Updating the prices](0019-updating-the-prices.md) adds a price that has just changed. Every other correction is made by hand. What to do with the list depends on what happened:

- **A price changes.** Add the new price with its date at the end of the model's list, and leave the older ones alone.
- **A change was missed, and the list holds the figures from before it.** The price that the list gives for the day before the change is then right. Insert the new figures after it, with the date of the change.
- **A change was missed, and the list lacks the figures from before it.** The price that the list gives for the day before the change then already holds the newer figures. This is the case for a change from before the file was written, as long as it is earlier than every date in the list. Insert the older figures in front of that price and give them the start that it had, which is `null` for the first price. Then give that price the date of the change, and leave its figures as they are.
- **A figure is wrong.** Correct the figure itself.

Record several missed changes of one model from the newest to the oldest. Whatever the order, every price must in the end hold the figures that applied from its date until the next one begins, so correct a neighbor that does not. The check of the file cannot find such a mistake.

BITE and cost are derived from the call and the catalog, so a late or corrected price also holds for the calls of the past.

### The rules of the file

The catalog is checked with the package zod when it is read, and a file that breaks a rule stops with an `InvalidModelCatalogError` that lists each mistake and its place. A mistake in the file would make every cost wrong without a sign, so no part of a broken file is used. The rules are:

- Every property is there and has the right type, and there is none that the catalog does not know, so a misspelled one is found.
- Every price, ratio, multiplier and number of tokens is above zero.
- Claude Code uses no more of a model than its context window, and compacts it by default within what it uses.
- Every model is listed once, under an ID without a date, and has at least one price.
- The first price has no date, and every later one has a later date than the one before it.

One mistake cannot be seen when the file is read: of a property that stands twice in one object, JSON keeps only the last. A unit test finds this in the file that ships. It compares the file with its own content written again, so the file has to be laid out as `JSON.stringify` does it, with an indentation of two spaces and a line break at the end.

The compiler copies the file into the build. The start-up code reads it once, with `claudeModelCatalog`, before it takes anything else, and passes it to what needs it.

## The price of a call

`priceCall` takes the catalog and what the price of a call depends on: its model, its time, its tokens, its speed, the place it was processed and its service tier. The last three are the texts that stand in the transcript, or `null` where it says nothing. The answer is the base price with every multiplier applied, together with the ratios, or the name of the property that the catalog does not know.

### Finding the model

A model is found by its exact ID, after a date at the end is cut off. `claude-haiku-4-5-20251001` is thus priced as `claude-haiku-4-5`. This assumes that a dated version costs what its model costs. `findModel` does this for whoever needs the name of a model. No other form of an ID is recognized. A cloud provider's name for a model, for example, is not, and its prices may differ too.

Claude's pages confirm the IDs of Fable 5.2, Mythos 5.2, Opus 5.6, 5.5 and 4.8, Sonnet 5.6, 5.5 and 4.6, and Haiku 5.5. The other IDs in the catalog are derived from the same pattern. If one of them is wrong, its calls are reported as calls of an unknown model and never get a wrong price.

### What is reported

A price that cannot be known is never guessed. Such a call has no price and so neither a BITE nor a cost. This is a normal answer and not an error, because the catalog is always a little behind: it changes only when somebody updates it. Once the catalog holds a model or a multiplier that was missing, the calls that lacked it get their price.

The table shows what each text means for a model with the multiplier in question and for one without it.

| Property | Text | The model has the multiplier | The model does not have it |
| --- | --- | --- | --- |
| Speed | `standard` | Standard price | Standard price |
| Speed | `fast` | Multiplied | Unknown |
| Place | `global` | Standard price | Standard price |
| Place | `us` | Multiplied | Unknown |
| Tier | `standard` | Standard price | Standard price |
| Tier | `batch` | Multiplied | Unknown |
| Any of them | `null` | Unknown | Standard price |
| Place | Anything else | Unknown | Standard price |
| Speed or tier | Anything else | Unknown | Unknown |

A call that says nothing could have been either where the model offers a choice, and can only have been standard where it does not.

Updating the catalog does not help every call. A call that says nothing where the model offers a choice stays without a price, and so does one with a text that `priceCall` does not know. Only a change of the rule in the code can price these. The tier shows it best: every price in the catalog has a multiplier for a batch, so a call whose transcript names no service tier is never priced. In the transcripts seen so far, every call names its speed, its place and its tier. None of them was in fast mode, so the text `fast` is an assumption that has to be checked against a real call once one appears.

The place has a rule of its own. Models before the 4.6 generation do not support the choice of a place, and Claude's pricing page says that they "always use standard pricing". An unknown text for the place of such a call therefore changes nothing about its price. Only `us` is reported, because it claims something that the model does not offer.

Fast mode and a batch cannot come together, because Claude does not offer fast mode in a batch. If a call claims both all the same, `priceCall` answers that the tier is unknown and does not multiply the two. A priority tier is reported as well, because the pricing page names no price for it.
