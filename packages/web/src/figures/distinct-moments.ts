const DAY_IN_MILLISECONDS = 86_400_000;
const YEAR_IN_MILLISECONDS: number = 365 * DAY_IN_MILLISECONDS;
const TIME: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
const SECOND: Intl.DateTimeFormatOptions = { second: "2-digit" };
const DAY: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
const YEAR: Intl.DateTimeFormatOptions = { year: "numeric" };

/** Writes several moments so that a reader can tell them apart, and with no more than that takes. */
export class DistinctMoments {
  private readonly day: Intl.DateTimeFormat;
  private readonly dayOfYear: Intl.DateTimeFormat;
  private readonly onOneDay: Intl.DateTimeFormat[];
  private readonly onSeveralDays: Intl.DateTimeFormat[];
  private readonly overAYear: Intl.DateTimeFormat[];

  /** Takes the language and the time zone. The browser of the user has the say in each that is left out. */
  constructor(locale?: string, timeZone?: string) {
    const formatOf = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat =>
      new Intl.DateTimeFormat(locale, { ...options, timeZone });

    this.day = formatOf(DAY);
    this.dayOfYear = formatOf({ ...DAY, ...YEAR });
    this.onOneDay = [formatOf(TIME), formatOf({ ...TIME, ...SECOND })];
    this.onSeveralDays = [formatOf({ ...DAY, ...TIME }), formatOf({ ...DAY, ...TIME, ...SECOND })];
    this.overAYear = [formatOf({ ...DAY, ...YEAR, ...TIME }), formatOf({ ...DAY, ...YEAR, ...TIME, ...SECOND })];
  }

  /** Writes moments in their order, each with the time of day, and with the seconds, the day and the year as needed. */
  times(moments: number[]): string[] {
    return firstDistinct(moments, this.formatsWithTime(moments));
  }

  /** Writes moments in their order in the same way, but with the day alone when each is at least a day after the last. */
  labels(moments: number[]): string[] {
    if (shortestGapOf(moments) < DAY_IN_MILLISECONDS) {
      return this.times(moments);
    }

    return firstDistinct(moments, isOverAYear(moments) ? [this.dayOfYear] : [this.day, this.dayOfYear]);
  }

  private formatsWithTime(moments: number[]): Intl.DateTimeFormat[] {
    if (isOverAYear(moments)) {
      return this.overAYear;
    }

    return new Set(textsOf(moments, this.day)).size > 1 ? this.onSeveralDays : this.onOneDay;
  }
}

/** Writes the moments with the first format that tells them apart, or with the last one when none does. */
function firstDistinct(moments: number[], formats: Intl.DateTimeFormat[]): string[] {
  const texts: string[][] = formats.map((format: Intl.DateTimeFormat): string[] => textsOf(moments, format));

  return texts.find((written: string[]): boolean => new Set(written).size === moments.length) ?? texts.at(-1) ?? [];
}

function textsOf(moments: number[], format: Intl.DateTimeFormat): string[] {
  return moments.map((moment: number): string => format.format(moment));
}

function isOverAYear(moments: number[]): boolean {
  return (moments.at(-1) ?? 0) - (moments[0] ?? 0) >= YEAR_IN_MILLISECONDS;
}

function shortestGapOf(moments: number[]): number {
  return Math.min(...moments.slice(1).map((moment: number, index: number): number => moment - (moments[index] ?? 0)));
}
