import { Formats } from "../figures";
import styles from "./session-facts.module.css";
import { WrittenFigure } from "./session-figures";
import { WORDING } from "./wording";

/** What a group of facts needs. */
export interface FactsProps {
  /** The facts, in their order. */
  children: React.ReactNode;
}

/** What one fact needs. */
export interface FactProps {
  /** Says what the fact is about. */
  name: string;
  /** The fact itself. */
  children: React.ReactNode;
  /** Whether it is one of the few figures that matter most. */
  isMain?: boolean;
  /** Says below the fact what follows from it. */
  note?: React.ReactNode;
}

/** What a figure needs. */
export interface FigureProps {
  /** The figure as {@link costOf} or {@link biteOf} writes it. */
  figure: WrittenFigure;
}

/** What a time needs. */
export interface MomentProps {
  /** The time in the form of ISO 8601, or `null` when nobody knows it. */
  moment: string | null;
  /** Writes the time. */
  formats: Formats;
}

/** What the sentences on doubts need. */
export interface DoubtsProps {
  /** One sentence for each reason to doubt a figure, no two of them alike. */
  doubts: string[];
}

/** Facts below each other, in as many columns as have room. */
export function Facts({ children }: FactsProps): React.ReactElement {
  return <dl className={styles.facts}>{children}</dl>;
}

/** One fact at the end of the line on which its name stands, or below the name when both do not fit on it. */
export function Fact({ name, children, isMain = false, note }: FactProps): React.ReactElement {
  return (
    <div className={isMain ? styles.main : undefined}>
      <dt>{name}</dt>
      <dd>{children}</dd>
      {note !== undefined && <dd className={styles.note}>{note}</dd>}
    </div>
  );
}

/** A fact whose text can be longer than its column and then breaks anywhere. No figure may do so. */
export function TextFact({ name, children, note }: FactProps): React.ReactElement {
  return (
    <Fact name={name} note={note}>
      <span className={styles.text}>{children}</span>
    </Fact>
  );
}

/**
 * A figure of a session, with a sign before one that can be higher. The sign is short, so the figures of a column stay in
 * line, and a screen reader reads out words for it.
 */
export function Figure({ figure: { text, isLeast } }: FigureProps): React.ReactElement {
  return isLeast ? (
    <>
      <span role="img" aria-label={WORDING.leastSign.name}>
        {WORDING.leastSign.sign}
      </span>
      {/* No line may break here, because the sign would then stand alone. */}
      {`\u00a0${text}`}
    </>
  ) : (
    <>{text}</>
  );
}

/** A time, or a word when it is not known. */
export function Moment({ moment, formats }: MomentProps): React.ReactElement {
  return moment === null ? <>{WORDING.unknown}</> : <time dateTime={moment}>{formats.moment(moment)}</time>;
}

/** Says why the figures above it cannot be trusted in full. */
export function Doubts({ doubts }: DoubtsProps): React.ReactElement {
  return (
    <>
      {doubts.map((doubt: string): React.ReactElement => (
        <p key={doubt} className={styles.doubt}>
          {doubt}
        </p>
      ))}
    </>
  );
}
