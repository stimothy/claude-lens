const LEAST_DOLLARS_SHOWN = 0.01;
// Of the digits after the point: first those of the cents, and with the last ones even a single token has a cost.
const DIGITS: number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A total, or as much of it as is known. */
export interface KnownTotal {
  /** How much it is, or how much of it is known. */
  amount: number;
  /** Whether it is only known to be at least this much. It is then rounded down, so the text never says more. */
  isLeast: boolean;
}

type Writer = (amount: number, isRoundedDown: boolean) => string;

/** Writes US dollars to the cent, and those of a column with more digits where two of them would otherwise read the same. */
export class DistinctDollars {
  private readonly writers: Writer[];

  /** Takes the language. The browser of the user has the say when it is left out. */
  constructor(locale?: string) {
    this.writers = DIGITS.map((digits: number): Writer => writerWith(digits, locale));
  }

  /** Writes one amount to the cent, and says of one between nothing and a cent that it is less than that. */
  inCents(total: KnownTotal): string {
    return this.inRoundedCents(total, total.isLeast);
  }

  /** Writes the amounts of a column in their order. When one is a least one, all are rounded down, so none seems to fall. */
  inColumn(totals: KnownTotal[]): string[] {
    const isRoundedDown: boolean = hasLeastTotal(totals);
    const inCents: string[] = totals.map((total: KnownTotal): string => this.inRoundedCents(total, isRoundedDown));

    return totals.map(({ amount }: KnownTotal, index: number): string => {
      const text: string = inCents[index] ?? "";
      const alike: number[] = totals
        .filter((_: KnownTotal, other: number): boolean => inCents[other] === text)
        .map((total: KnownTotal): number => total.amount);

      return this.writerThatDivides(alike, isRoundedDown)?.(amount, isRoundedDown) ?? text;
    });
  }

  private inRoundedCents({ amount, isLeast }: KnownTotal, isRoundedDown: boolean): string {
    const [write]: Writer[] = this.writers;
    if (write === undefined) {
      return "";
    }

    return !isLeast && amount > 0 && amount < LEAST_DOLLARS_SHOWN
      ? `< ${write(LEAST_DOLLARS_SHOWN, isRoundedDown)}`
      : write(amount, isRoundedDown);
  }

  // The one with the fewest digits, or none when the amounts are the same or no digit of use tells them apart. It never
  // makes nothing of an amount.
  private writerThatDivides(amounts: number[], isRoundedDown: boolean): Writer | undefined {
    const different = new Set(amounts);
    if (different.size === 1) {
      return undefined;
    }

    return this.writers.find((write: Writer): boolean => {
      const texts = new Set([0, ...different].map((amount: number): string => write(amount, isRoundedDown)));

      return texts.size === new Set([0, ...different]).size;
    });
  }
}

/** Whether one of the totals of a column is a least one. */
export function hasLeastTotal(totals: KnownTotal[]): boolean {
  return totals.some(({ isLeast }: KnownTotal): boolean => isLeast);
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
