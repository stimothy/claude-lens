import styles from "./button.module.css";

/** What a button needs from the part of the page that it stands in. */
export interface ButtonProps {
  /** Says what happens when the button is pressed. */
  children: React.ReactNode;
  /** Does it. */
  onClick: () => void;
  /** Reaches the element itself, for a page that has to put the focus on it. */
  ref?: React.Ref<HTMLButtonElement>;
}

/** Something to press, for every page. */
export function Button({ children, onClick, ref }: ButtonProps): React.ReactElement {
  return (
    <button ref={ref} type="button" className={styles.button} onClick={onClick}>
      {children}
    </button>
  );
}
