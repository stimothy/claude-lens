import styles from "./logo.module.css";

/** What the logo needs from the place where it stands. */
export interface LogoProps {
  /** Names the logo for a screen reader. Leave it out where the name of the tool stands beside it. */
  name?: string;
}

/**
 * The logo of the tool in the colors of the bar at the top: a ring with a scale, in which three bars rise. The icon of the
 * tab, tab-icon.svg, has the same shapes on a tile.
 */
export function Logo({ name }: LogoProps): React.ReactElement {
  return (
    <svg
      viewBox="0 0 32 32"
      className={styles.logo}
      role={name === undefined ? undefined : "img"}
      aria-label={name}
      aria-hidden={name === undefined}
    >
      <g className={styles.ring}>
        <path d="M16 1V5M16 27V31M1 16H5M27 16H31" strokeWidth="2.25" />
        <circle cx="16" cy="16" r="10.5" strokeWidth="2.5" />
      </g>
      <path d="M11.5 20.5V17M16 20.5V13.5M20.5 20.5V11" strokeWidth="3" className={styles.bars} />
    </svg>
  );
}
