import styles from "./bar-button.module.css";

/** What a button in the bar at the top needs from the part of the app that it belongs to. */
export interface BarButtonProps {
  /**
   * Says what the button does. A screen reader reads it out and the browser shows it below the mouse, because the icon can
   * stand alone.
   */
  name: string;
  /** Shows the same at a glance, in the color of the text around it. */
  icon: React.ReactNode;
  /** A word of the name that stands beside the icon where there is room for it. */
  word?: string;
  /** Does what the name says, for a button that opens no popover. */
  onClick?: () => void;
  /** The ID of the popover that the button opens and closes. */
  popoverTarget?: string;
}

/** Something to press in the dark bar at the top, whose frame gives it the color of its text and its outline. */
export function BarButton({ name, icon, word, onClick, popoverTarget }: BarButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={name}
      title={name}
      onClick={onClick}
      popoverTarget={popoverTarget}
    >
      {icon}
      {word !== undefined && <span className={styles.word}>{word}</span>}
    </button>
  );
}
