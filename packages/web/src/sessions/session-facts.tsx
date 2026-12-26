import { Formats } from "../figures";
import styles from "./session-facts.module.css";
import { WORDING } from "./wording";
import { RunningState } from "@claude-lens/contract";

/** What the mark of a running session needs. */
export interface RunningMarkProps {
  /** Whether the session runs, as far as the page still knows. */
  running: RunningState;
}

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
  /** Whether the fact has a row of its own, as a long text needs. */
  isWide?: boolean;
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

/** Says that a session runs or that nobody knows. Nothing shows for one that does not run. */
export function RunningMark({ running }: RunningMarkProps): React.ReactElement | null {
  switch (running) {
    case "running":
      return (
        <span className={styles.running}>
          <span aria-hidden="true">●</span> {WORDING.running}
        </span>
      );
    case "unknown":
      return <span className={styles.perhapsRunning}>{WORDING.perhapsRunning}</span>;
    case "notRunning":
      return null;
  }
}

/** Facts beside each other, as many in a row as fit. */
export function Facts({ children }: FactsProps): React.ReactElement {
  return <dl className={styles.facts}>{children}</dl>;
}

/** One fact under its name. */
export function Fact({ name, children, isWide = false }: FactProps): React.ReactElement {
  return (
    <div className={isWide ? styles.wide : undefined}>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** A fact whose text can be longer than its column and then breaks anywhere. No figure may do so. */
export function TextFact({ name, children, isWide }: FactProps): React.ReactElement {
  return (
    <Fact name={name} isWide={isWide}>
      <span className={styles.text}>{children}</span>
    </Fact>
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

/** One line that unfolds to what the BITE and the cost are, for whoever does not know them. It begins folded. */
export function MeaningOfFigures(): React.ReactElement {
  return (
    <details className={styles.meaning}>
      <summary>{WORDING.meaningOfFigures.line}</summary>
      <p>{WORDING.meaningOfFigures.bite}</p>
      <p>{WORDING.meaningOfFigures.cost}</p>
    </details>
  );
}
