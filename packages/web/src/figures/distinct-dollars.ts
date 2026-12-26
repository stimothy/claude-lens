const LEAST_DOLLARS_SHOWN = 0.01;
const CENTS = 2;
// Of the digits after the point: with the last of them even a single token has a cost.
const FURTHER_DIGITS: number[] = [3, 4, 5, 6, 7, 8, 9];
const MOST_DIGITS = 10;

/** A total, or as much of it as is known. */
export interface KnownTotal {
  /** How much it is, or how much of it is known. */
  amount: number;
  /** Whether it is only known to be at least this much. It is then rounded down, so the text never says more. */
  isLeast: boolean;
}

type Writer = (amount: number, isRoundedDown: boolean) => string;

/** What each amount of a column reads when all of them have the same number of digits. */
type Reading = Map<number, string>;

/** Writes US dollars to the cent, and those of a column with more digits where two of them would otherwise read the same. */
export class DistinctDollars {
  private readonly toTheCent: Writer;
  private readonly withFurtherDigits: Writer[];
  private readonly withMostDigits: Writer;

  /** Takes the language. The browser of the user has the say when it is left out. */
  constructor(locale?: string) {
    this.toTheCent = writerWith(CENTS, locale);
    this.withFurtherDigits = FURTHER_DIGITS.map((digits: number): Writer => writerWith(digits, locale));
    this.withMostDigits = writerWith(MOST_DIGITS, locale);
  }

  /**
   * Writes one amount as a column of its own: to the cent, with "less than a cent" for a sure one between nothing and a cent,
   * and with the digits that tell a least one from nothing.
   */
  alone(total: KnownTotal): string {
    const [text = ""]: string[] = this.inColumn([total]);

    return text;
  }

  /**
   * Writes the amounts of a column in their order. Those of the same cents get as many further digits as tell them apart from
   * each other and from nothing. Only a single sure amount below a cent is said to be less than that. When one of the amounts
   * is a least one, all are rounded down. A greater amount then never reads as less than a smaller one or as the same.
   */
  inColumn(totals: KnownTotal[]): string[] {
    const belowCent: KnownTotal[] = totals.filter(isBelowCent);
    const isSaidToBeLess: boolean =
      !hasLeastTotal(belowCent) && new Set(belowCent.map(({ amount }: KnownTotal): number => amount)).size === 1;
    const written: KnownTotal[] = isSaidToBeLess
      ? totals.filter((total: KnownTotal): boolean => !isBelowCent(total))
      : totals;
    const amounts: number[] = [0, ...written.map(({ amount }: KnownTotal): number => amount)];
    const isRoundedDown: boolean = hasLeastTotal(totals);
    const readingOf = (write: Writer): Reading =>
      new Map(amounts.map((amount: number): [number, string] => [amount, write(amount, isRoundedDown)]));
    const inCents: Reading = readingOf(this.toTheCent);
    const exact: Reading = readingOf(this.withMostDigits);
    const readings: Reading[] = [inCents, ...this.withFurtherDigits.map(readingOf), exact];

    return totals.map((total: KnownTotal): string => {
      const text: string | undefined = inCents.get(total.amount);
      const alike: number[] = amounts.filter((amount: number): boolean => inCents.get(amount) === text);
      const fewestDigits: Reading | undefined = readings.find((reading: Reading): boolean =>
        alike.every((amount: number): boolean => readsLikeNoOther(amount, reading, exact)),
      );

      // The one that is said to be less than a cent has no reading.
      return fewestDigits?.get(total.amount) ?? `< ${this.toTheCent(LEAST_DOLLARS_SHOWN, false)}`;
    });
  }
}

/** Whether one of the totals of a column is a least one. */
export function hasLeastTotal(totals: KnownTotal[]): boolean {
  return totals.some(({ isLeast }: KnownTotal): boolean => isLeast);
}

function isBelowCent({ amount }: KnownTotal): boolean {
  return amount > 0 && amount < LEAST_DOLLARS_SHOWN;
}

// Two amounts that no digit of use tells apart count as one.
function readsLikeNoOther(amount: number, reading: Reading, exact: Reading): boolean {
  return [...reading].every(
    ([other, text]: [number, string]): boolean =>
      text !== reading.get(amount) || exact.get(other) === exact.get(amount),
  );
}

function writerWith(digits: number, locale: string | undefined): Writer {
  const options: Intl.NumberFormatOptions = {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
  };
  const nearest = new Intl.NumberFormat(locale, options);
  const roundedDown = new Intl.NumberFormat(locale, { ...options, roundingMode: "floor" });

  return (amount: number, isRoundedDown: boolean): string => (isRoundedDown ? roundedDown : nearest).format(amount);
}
