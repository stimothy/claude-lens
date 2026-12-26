import { Page } from "../../frame";
import { Panel } from "../../look";
import styles from "./meaning-page.module.css";
import { WORDING } from "./wording";

/** Says what BITE and Cost are and which calls they count. It is the one place that does, so each page with figures links here. */
export function MeaningPage(): React.ReactElement {
  return (
    <Page title={WORDING.title}>
      <div className={styles.page}>
        <Panel title={WORDING.bite}>
          <p>{WORDING.aboutBite}</p>
        </Panel>
        <Panel title={WORDING.cost}>
          <p>{WORDING.aboutCost}</p>
        </Panel>
        <Panel title={WORDING.calls}>
          <p>{WORDING.branchedSession}</p>
          <p>{WORDING.rewoundTurns}</p>
        </Panel>
        <Panel title={WORDING.leastSign}>
          <p>{WORDING.aboutLeastSign}</p>
        </Panel>
      </div>
    </Page>
  );
}
