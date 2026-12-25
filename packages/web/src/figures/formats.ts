const LEAST_DOLLARS_SHOWN = 0.01;
const DOLLARS: Intl.NumberFormatOptions = { style: "currency", currency: "USD" };
const SHORT: Intl.NumberFormatOptions = { notation: "compact", maximumSignificantDigits: 3 };
const ROUNDED_DOWN: Intl.NumberFormatOptions = { roundingMode: "floor" };
const DURATION: Intl.NumberFormatOptions = { style: "unit", unitDisplay: "short" };
const MINUTE_IN_MILLISECONDS = 60_000;
const MINUTES_IN_HOUR = 60;
const HOURS_IN_DAY = 24;
const MOMENT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };

/** How the pages write amounts, counts and times. It is the one place that decides on their look. */
export class Formats {
  private readonly dollarFormat: Intl.NumberFormat;
  private readonly leastDollarFormat: Intl.NumberFormat;
  private readonly shortFormat: Intl.NumberFormat;
  private readonly leastShortFormat: Intl.NumberFormat;
  private readonly countFormat: Intl.NumberFormat;
  private readonly momentFormat: Intl.DateTimeFormat;
  private readonly dayFormat: Intl.NumberFormat;
  private readonly hourFormat: Intl.NumberFormat;
  private readonly minuteFormat: Intl.NumberFormat;
  private readonly durationFormat: Intl.ListFormat;

  /** Takes the language and the time zone. The browser of the user has the say in each that is left out. */
  constructor(locale?: string, timeZone?: string) {
    this.dollarFormat = new Intl.NumberFormat(locale, DOLLARS);
    this.leastDollarFormat = new Intl.NumberFormat(locale, { ...DOLLARS, ...ROUNDED_DOWN });
    this.shortFormat = new Intl.NumberFormat(locale, SHORT);
    this.leastShortFormat = new Intl.NumberFormat(locale, { ...SHORT, ...ROUNDED_DOWN });
    this.countFormat = new Intl.NumberFormat(locale);
    this.momentFormat = new Intl.DateTimeFormat(locale, { ...MOMENT, timeZone });
    // Intl.DurationFormat would do this alone, but the oldest browsers that the app supports do not have it.
    this.dayFormat = new Intl.NumberFormat(locale, { ...DURATION, unit: "day" });
    this.hourFormat = new Intl.NumberFormat(locale, { ...DURATION, unit: "hour" });
    this.minuteFormat = new Intl.NumberFormat(locale, { ...DURATION, unit: "minute" });
    this.durationFormat = new Intl.ListFormat(locale, { type: "unit", style: "narrow" });
  }

  /** Writes US dollars to the cent, and says of anything between nothing and a cent that it is less than one. */
  dollars(amount: number): string {
    return amount > 0 && amount < LEAST_DOLLARS_SHOWN
      ? `< ${this.dollarFormat.format(LEAST_DOLLARS_SHOWN)}`
      : this.dollarFormat.format(amount);
  }

  /** Writes US dollars of which there are at least this many, so the text never says more. */
  dollarsRoundedDown(amount: number): string {
    return this.leastDollarFormat.format(amount);
  }

  /** Writes a large number with three digits and its unit, such as 2.51M. */
  short(amount: number): string {
    return this.shortFormat.format(amount);
  }

  /** Writes a large number of which there are at least this many, so the text never says more. */
  shortRoundedDown(amount: number): string {
    return this.leastShortFormat.format(amount);
  }

  /** Writes how many there are of something, with every digit. */
  count(amount: number): string {
    return this.countFormat.format(amount);
  }

  /** Writes the date and the time of a moment in the form of ISO 8601. */
  moment(moment: string): string {
    return this.momentFormat.format(new Date(moment));
  }

  /**
   * Writes how long something took with its largest unit and the next smaller one, such as 2 hr 53 min. The text never
   * says more than it was, and of anything below a minute it says that it is less than one.
   */
  duration(milliseconds: number): string {
    const minutes: number = Math.floor(milliseconds / MINUTE_IN_MILLISECONDS);
    if (minutes < 1) {
      return `< ${this.minuteFormat.format(1)}`;
    }

    const hours: number = Math.floor(minutes / MINUTES_IN_HOUR);
    const units: [number, Intl.NumberFormat][] = [
      [Math.floor(hours / HOURS_IN_DAY), this.dayFormat],
      [hours % HOURS_IN_DAY, this.hourFormat],
      [minutes % MINUTES_IN_HOUR, this.minuteFormat],
    ];
    const largest: number = units.findIndex(([count]: [number, Intl.NumberFormat]): boolean => count > 0);
    const shown: string[] = units
      .slice(largest, largest + 2)
      .filter(([count]: [number, Intl.NumberFormat]): boolean => count > 0)
      .map(([count, format]: [number, Intl.NumberFormat]): string => format.format(count));

    return this.durationFormat.format(shown);
  }
}
