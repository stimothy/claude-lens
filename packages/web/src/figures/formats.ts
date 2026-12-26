import { DistinctDollars, hasLeastTotal, KnownTotal } from "./distinct-dollars";
import { DistinctMoments } from "./distinct-moments";

const DOLLARS: Intl.NumberFormatOptions = { style: "currency", currency: "USD" };
const SHORT: Intl.NumberFormatOptions = { notation: "compact", maximumSignificantDigits: 3 };
const WHOLE: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };
const ROUNDED_DOWN: Intl.NumberFormatOptions = { roundingMode: "floor" };
const DURATION: Intl.NumberFormatOptions = { style: "unit", unitDisplay: "short" };
const MINUTE_IN_MILLISECONDS = 60_000;
const MINUTES_IN_HOUR = 60;
const HOURS_IN_DAY = 24;
const MOMENT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };
// A day without a time is the same day everywhere, so no time zone may move it.
const DAY: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeZone: "UTC" };
const FILE_SIZE_UNITS = ["kilobyte", "megabyte", "gigabyte"] as const;
const FACTOR_BETWEEN_UNITS = 1000;

/** How the pages write amounts, counts and times. It is the one place that decides on their look. */
export class Formats {
  private readonly distinctDollars: DistinctDollars;
  private readonly shortDollarFormat: Intl.NumberFormat;
  private readonly shortFormat: Intl.NumberFormat;
  private readonly leastShortFormat: Intl.NumberFormat;
  private readonly countFormat: Intl.NumberFormat;
  private readonly leastCountFormat: Intl.NumberFormat;
  private readonly momentFormat: Intl.DateTimeFormat;
  private readonly distinctMoments: DistinctMoments;
  private readonly calendarFormat: Intl.DateTimeFormat;
  private readonly percentFormat: Intl.NumberFormat;
  private readonly fileSizeFormats: Intl.NumberFormat[];
  private readonly dayFormat: Intl.NumberFormat;
  private readonly hourFormat: Intl.NumberFormat;
  private readonly minuteFormat: Intl.NumberFormat;
  private readonly durationFormat: Intl.ListFormat;

  /** Takes the language and the time zone. The browser of the user has the say in each that is left out. */
  constructor(locale?: string, timeZone?: string) {
    this.distinctDollars = new DistinctDollars(locale);
    this.shortDollarFormat = new Intl.NumberFormat(locale, { ...DOLLARS, ...SHORT });
    this.shortFormat = new Intl.NumberFormat(locale, SHORT);
    this.leastShortFormat = new Intl.NumberFormat(locale, { ...SHORT, ...ROUNDED_DOWN });
    this.countFormat = new Intl.NumberFormat(locale, WHOLE);
    this.leastCountFormat = new Intl.NumberFormat(locale, { ...WHOLE, ...ROUNDED_DOWN });
    this.momentFormat = new Intl.DateTimeFormat(locale, { ...MOMENT, timeZone });
    this.distinctMoments = new DistinctMoments(locale, timeZone);
    this.calendarFormat = new Intl.DateTimeFormat(locale, DAY);
    this.percentFormat = new Intl.NumberFormat(locale, { style: "percent" });
    this.fileSizeFormats = FILE_SIZE_UNITS.map(
      (unit: string): Intl.NumberFormat =>
        new Intl.NumberFormat(locale, { style: "unit", unit, maximumSignificantDigits: 3 }),
    );
    // Intl.DurationFormat would do this alone, but the oldest browsers that the app supports do not have it.
    this.dayFormat = new Intl.NumberFormat(locale, { ...DURATION, unit: "day" });
    this.hourFormat = new Intl.NumberFormat(locale, { ...DURATION, unit: "hour" });
    this.minuteFormat = new Intl.NumberFormat(locale, { ...DURATION, unit: "minute" });
    this.durationFormat = new Intl.ListFormat(locale, { type: "unit", style: "narrow" });
  }

  /** Writes US dollars to the cent, and says of anything between nothing and a cent that it is less than one. */
  dollars(amount: number): string {
    return this.distinctDollars.alone({ amount, isLeast: false });
  }

  /**
   * Writes US dollars of which there are at least this many, so the text never says more. Below a cent it has as many digits
   * as tell it from nothing, because "at least nothing" is true of everything.
   */
  dollarsRoundedDown(amount: number): string {
    return this.distinctDollars.alone({ amount, isLeast: true });
  }

  /**
   * Writes the US dollars of a column, each to the cent. Those of the same cents that differ, and least ones below a cent, get
   * as many further digits as they need. When one is a least one, all are rounded down, so that none seems to fall.
   */
  dollarsInColumn(totals: KnownTotal[]): string[] {
    return this.distinctDollars.inColumn(totals);
  }

  /** Writes US dollars with three digits, so that small amounts beside each other can be told apart, such as $0.00025. */
  shortDollars(amount: number): string {
    return this.shortDollarFormat.format(amount);
  }

  /** Writes a large number with three digits and its unit, such as 2.51M. */
  short(amount: number): string {
    return this.shortFormat.format(amount);
  }

  /** Writes how many there are at least of something, with every digit, so the text never says more. */
  countRoundedDown(amount: number): string {
    return this.leastCountFormat.format(amount);
  }

  /** Writes a large number of which there are at least this many, so the text never says more. */
  shortRoundedDown(amount: number): string {
    return this.leastShortFormat.format(amount);
  }

  /**
   * Writes the counts of a column, each with every digit. When one is a least one, all are rounded down, so that none seems to
   * fall.
   */
  countsInColumn(totals: KnownTotal[]): string[] {
    const format: Intl.NumberFormat = hasLeastTotal(totals) ? this.leastCountFormat : this.countFormat;

    return totals.map(({ amount }: KnownTotal): string => format.format(amount));
  }

  /** Writes how many there are of something, with every digit. A part of one is rounded. */
  count(amount: number): string {
    return this.countFormat.format(amount);
  }

  /** Writes a percentage, such as 80 as 80%. */
  percentage(percentage: number): string {
    return this.percentFormat.format(percentage / 100);
  }

  /** Writes how large a file is with three digits, in the largest unit of which it holds one, such as 48.2 MB. */
  fileSize(bytes: number): string {
    const largest: number = this.fileSizeFormats.length - 1;
    let unit = 0;
    let amount: number = bytes / FACTOR_BETWEEN_UNITS;
    while (amount >= FACTOR_BETWEEN_UNITS && unit < largest) {
      amount /= FACTOR_BETWEEN_UNITS;
      unit += 1;
    }

    return this.fileSizeFormats[unit]?.format(amount) ?? "";
  }

  /**
   * Writes the stretch from one day to another, or the one day when they are the same.
   *
   * @param first - The earlier day, such as `2026-12-20`.
   * @param last - The later one.
   */
  days(first: string, last: string): string {
    return this.calendarFormat.formatRange(new Date(first), new Date(last));
  }

  /** Writes the date and the time of a moment in the form of ISO 8601. */
  moment(moment: string): string {
    return this.momentFormat.format(new Date(moment));
  }

  /**
   * Writes several times that stand near each other, each with the time of day and with no more than tells them apart. In an
   * hour that comes twice because the clocks go back, that is also the name of the time zone.
   *
   * @param moments - The times in milliseconds, from the earliest to the latest.
   * @returns Their texts. Two of them are alike only when they fall into the same second.
   */
  times(moments: number[]): string[] {
    return this.distinctMoments.times(moments);
  }

  /**
   * Writes the labels of an axis of time, each with no more than tells them apart: the day alone when they are days apart.
   *
   * @param moments - The times in milliseconds, from the earliest to the latest.
   * @returns Their texts. Two of them are alike only when they fall into the same second.
   */
  timeLabels(moments: number[]): string[] {
    return this.distinctMoments.labels(moments);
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
