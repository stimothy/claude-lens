const DAY_IN_MILLISECONDS = 86_400_000;
const YEAR_IN_MILLISECONDS: number = 365 * DAY_IN_MILLISECONDS;
const HOUR_IN_MILLISECONDS = 3_600_000;
// By how much the clocks of any time zone have gone back since the year 2000: by an hour nearly everywhere, by half of one on
// Lord Howe Island, and by two or three at stations in the Antarctic.
const STEPS_BACK: number[] = [0.5, 1, 2, 3].map((hours: number): number => hours * HOUR_IN_MILLISECONDS);
const TIME: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
const SECOND: Intl.DateTimeFormatOptions = { second: "2-digit" };
const DAY: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
const YEAR: Intl.DateTimeFormatOptions = { year: "numeric" };

const ZONE: Intl.DateTimeFormatOptions = { timeZoneName: "short" };

/** The ways to write moments with their time of day, each from the shortest to the longest. */
interface FormatsWithTime {
  /** Without the time zone. */
  plain: Intl.DateTimeFormat[];
  /** With the short name of the time zone, which changes when the clocks go back. */
  withZone: Intl.DateTimeFormat[];
}

/** Writes several moments so that a reader can tell them apart, and with no more than that takes. */
export class DistinctMoments {
  private readonly day: Intl.DateTimeFormat;
  private readonly dayOfYear: Intl.DateTimeFormat;
  private readonly wholeMoment: Intl.DateTimeFormat;
  private readonly onOneDay: FormatsWithTime;
  private readonly onSeveralDays: FormatsWithTime;
  private readonly overAYear: FormatsWithTime;

  /** Takes the language and the time zone. The browser of the user has the say in each that is left out. */
  constructor(locale?: string, timeZone?: string) {
    const formatOf = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat =>
      new Intl.DateTimeFormat(locale, { ...options, timeZone });
    const formatsWithTime = (options: Intl.DateTimeFormatOptions): FormatsWithTime => ({
      plain: [formatOf({ ...options, ...TIME }), formatOf({ ...options, ...TIME, ...SECOND })],
      withZone: [formatOf({ ...options, ...TIME, ...ZONE }), formatOf({ ...options, ...TIME, ...SECOND, ...ZONE })],
    });

    this.day = formatOf(DAY);
    this.dayOfYear = formatOf({ ...DAY, ...YEAR });
    this.wholeMoment = formatOf({ ...DAY, ...YEAR, ...TIME, ...SECOND });
    this.onOneDay = formatsWithTime({});
    this.onSeveralDays = formatsWithTime(DAY);
    this.overAYear = formatsWithTime({ ...DAY, ...YEAR });
  }

  /**
   * Writes moments in their order, each with the time of day, and with the seconds, the day and the year as needed. All of
   * them name the time zone when the clock shows the time of one of them twice, because it goes back.
   */
  times(moments: number[]): string[] {
    const { plain, withZone }: FormatsWithTime = this.formatsWithTime(moments);
    const isTimeShownTwice: boolean = moments.some((moment: number): boolean => this.isShownTwice(moment));

    return firstDistinct(moments, isTimeShownTwice ? withZone : plain);
  }

  /** Writes moments in their order in the same way, but with the day alone when each is at least a day after the last. */
  labels(moments: number[]): string[] {
    if (shortestGapOf(moments) < DAY_IN_MILLISECONDS) {
      return this.times(moments);
    }

    return firstDistinct(moments, isOverAYear(moments) ? [this.dayOfYear] : [this.day, this.dayOfYear]);
  }

  private formatsWithTime(moments: number[]): FormatsWithTime {
    if (isOverAYear(moments)) {
      return this.overAYear;
    }

    return new Set(textsOf(moments, this.day)).size > 1 ? this.onSeveralDays : this.onOneDay;
  }

  private isShownTwice(moment: number): boolean {
    const text: string = this.wholeMoment.format(moment);

    return STEPS_BACK.some(
      (step: number): boolean =>
        this.wholeMoment.format(moment - step) === text || this.wholeMoment.format(moment + step) === text,
    );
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
