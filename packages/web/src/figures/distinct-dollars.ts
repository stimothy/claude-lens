const LEAST_DOLLARS_SHOWN = 0.01;
// Of the digits after the point: first those of the cents, and with the last ones even a single token has a cost.
const DIGITS: number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A cost in US dollars. */
export interface DollarTotal {
  /** How much it is, or how much of it is known. */
  amount: number;
  /** Whether it is only known to be at least this much. It is then rounded down, so the text never says more. */
  isLeast: boolean;
}

type Writer = (total: DollarTotal) => string;

/** Writes US dollars to the cent, and those of a column with more digits where two of them would otherwise read the same. */
export class DistinctDollars {
  private readonly writers: Writer[];

  /** Takes the language. The browser of the user has the say when it is left out. */
  constructor(locale?: string) {
    this.writers = DIGITS.map((digits: number): Writer => writerWith(digits, locale));
  }

  /** Writes one amount to the cent, and says of one between nothing and a cent that it is less than that. */
  inCents({ amount, isLeast }: DollarTotal): string {
    const [write]: Writer[] = this.writers;
    if (write === undefined) {
      return "";
    }

    return !isLeast && amount > 0 && amount < LEAST_DOLLARS_SHOWN
      ? `< ${write({ amount: LEAST_DOLLARS_SHOWN, isLeast })}`
      : write({ amount, isLeast });
  }

  /** Writes the amounts of a column in their order. */
  inColumn(totals: DollarTotal[]): string[] {
    const inCents: string[] = totals.map((total: DollarTotal): string => this.inCents(total));

    return totals.map((total: DollarTotal, index: number): string => {
      const text: string = inCents[index] ?? "";
      const alike: DollarTotal[] = totals.filter((_: DollarTotal, other: number): boolean => inCents[other] === text);

      return this.writerThatDivides(alike)?.(total) ?? text;
    });
  }

  // The one with the fewest digits, or none when the amounts are the same or no digit of use tells them apart.
  private writerThatDivides(alike: DollarTotal[]): Writer | undefined {
    const amounts: number = new Set(alike.map(({ amount }: DollarTotal): number => amount)).size;

    return amounts === 1
      ? undefined
      : this.writers.find((write: Writer): boolean => new Set(alike.map(write)).size >= amounts);
  }
}

function writerWith(digits: number, locale: string | undefined): Writer {
  const options: Intl.NumberFormatOptions = {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
  };
  const nearest = new Intl.NumberFormat(locale, options);
  const roundedDown = new Intl.NumberFormat(locale, { ...options, roundingMode: "floor" });

  return ({ amount, isLeast }: DollarTotal): string => (isLeast ? roundedDown : nearest).format(amount);
}
