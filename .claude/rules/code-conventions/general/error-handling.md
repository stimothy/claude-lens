---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,php,py,rb,go,rs,java,kt,kts,groovy,scala,cs,fs,fsx,vb,swift,dart,c,h,cc,cpp,cxx,hh,hpp,hxx,m,mm,zig,hs,clj,ex,exs,erl,ml,lua,pl,r,jl,gd,sh,bash,zsh,ps1,sql}"
---

# Error handling

How code reports a failure and where it handles one, in any language.

## Report a failure as an error

Report a failure by throwing an exception, or with the error type of the language where the language reports failures that way, such as `error` in Go or `Result` in Rust. Do not report a failure with a special value such as `null`, `-1` or `false`. An expected outcome, such as finding no invoice with a given number, is not a failure and may be a normal return value. Where a language has both exceptions and an error type, follow its custom.

A failure reported as an error cannot be taken for a result, and it carries what went wrong to the code that can handle it. A special value has to be checked by every caller, and a caller that forgets goes on with it. An expected outcome is part of what the caller asks for, so the caller handles it as a result anyway. A language's custom is what its libraries and its programmers expect. [Docblocks](docblocks.md#say-what-the-signature-cannot) asks for the errors that code can raise to be named in its docblock.

In the examples, the exchange rate service cannot be reached. The good version throws an error. The bad version returns `-1`, which a caller can take for a rate.

Good, in TypeScript:

```typescript
/**
 * Loads how many cents of a currency one euro buys today.
 *
 * @throws {@link ExchangeRateUnavailableError} if the exchange rate service cannot be reached.
 */
export async function loadExchangeRate(currency: string): Promise<number> {
  let response: Response;
  try {
    response = await fetch(`${EXCHANGE_RATE_SERVICE}/rates?currency=${encodeURIComponent(currency)}`);
  } catch (error: unknown) {
    throw new ExchangeRateUnavailableError(currency, { cause: error });
  }
  if (!response.ok) {
    throw new ExchangeRateUnavailableError(currency);
  }

  return exchangeRateFrom(await response.json());
}
```

Bad:

```typescript
/** Loads how many cents of a currency one euro buys today, or -1 if the exchange rate service cannot be reached. */
export async function loadExchangeRate(currency: string): Promise<number> {
  let response: Response;
  try {
    response = await fetch(`${EXCHANGE_RATE_SERVICE}/rates?currency=${encodeURIComponent(currency)}`);
  } catch (error: unknown) {
    return -1;
  }
  if (!response.ok) {
    return -1;
  }

  return exchangeRateFrom(await response.json());
}
```

## Catch an error only where the code can act on it

Catch an error only where the code can act on it, such as by answering the user or by trying again. Wrapping the error in another one that adds context also counts as acting on it. Everywhere else, let it pass on to the caller.

Code that cannot act on an error can only hide it or pass it on unchanged, so a catch there adds code and does nothing for the failure. The code that can act knows what the failure means for the user. Context added on the way tells that code more about what failed.

In the good version, the controller can tell the customer that prices cannot be shown, so it catches the error there. In the bad version, the service catches the error only to throw it again. The service reaches the exchange rate service through its port `ExchangeRates`, and `ConvertedPrice` is the shared data type that the controller answers with.

Good, in TypeScript, in the controller that answers the request:

```typescript
import { ConvertedPrice } from "./converted-price";
import { ExchangeRateUnavailableError } from "./exchange-rate-unavailable-error";
import { PriceListRequest } from "./price-list-request";
import { PriceListService } from "./price-list-service";

/** Answers requests for the price list. */
export class PriceListController {
  private readonly priceList: PriceListService;

  /** Takes the service that works out the prices it answers with. */
  constructor(priceList: PriceListService) {
    this.priceList = priceList;
  }

  /** Answers a request for the price list in the customer's currency. */
  async show(request: PriceListRequest): Promise<Response> {
    try {
      const prices: ConvertedPrice[] = await this.priceList.pricesIn(request.currency);

      return Response.json(prices);
    } catch (error: unknown) {
      if (error instanceof ExchangeRateUnavailableError) {
        return new Response("Prices in your currency cannot be shown right now.", { status: 503 });
      }

      throw error;
    }
  }
}
```

Bad, in the service that works out the prices:

```typescript
/** Works out the prices of the catalog in other currencies. */
export class PriceListService {
  private readonly exchangeRates: ExchangeRates;

  /** Takes the port that gives the exchange rates to convert at. */
  constructor(exchangeRates: ExchangeRates) {
    this.exchangeRates = exchangeRates;
  }

  /**
   * Works out the price list in a currency.
   *
   * @throws {@link ExchangeRateUnavailableError} if the exchange rate service cannot be reached.
   */
  async pricesIn(currency: string): Promise<ConvertedPrice[]> {
    try {
      const rate: number = await this.exchangeRates.rateIn(currency);

      return catalog.prices().map((price: Price): ConvertedPrice => price.convertedAt(rate));
    } catch (error: unknown) {
      throw error;
    }
  }
}
```

## Never swallow an error

Never swallow an error: never catch one and carry on as if nothing had failed. Logging the error and then carrying on also swallows it.

A swallowed error hides the failure. The code goes on with missing or wrong data, and when something breaks later, the cause is lost. A line in a log does not stop the code from going on, and it may never be read.

Good, in TypeScript, where the code cannot act on a failed save and lets it pass on:

```typescript
await archive.add(report);
```

Bad:

```typescript
try {
  await archive.add(report);
} catch (error: unknown) {}
```

Bad, also when the error is logged:

```typescript
try {
  await archive.add(report);
} catch (error: unknown) {
  logger.error(error);
}
```
