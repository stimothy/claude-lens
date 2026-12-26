import { TriangleAlert } from "lucide-react";

import { Connection, LiveUpdates, useConnection } from "../live";
import styles from "./connection-notice.module.css";
import { WORDING } from "./wording";

const NOTICES: Record<Connection, NoticeWithCommand | null> = {
  connecting: null,
  lost: WORDING.lost,
  open: null,
  stopped: WORDING.stopped,
};

/** The texts around the command that starts the server again. */
interface NoticeWithCommand {
  beforeCommand: string;
  afterCommand: string;
}

/** What the notice needs from the code that starts the app. */
export interface ConnectionNoticeProps {
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
}

/**
 * Says below the bar at the top that the page gets no updates, for as long as that is so. While there is nothing to say it
 * takes no room but stays in the page, because a screen reader reads out a notice only in a place that it knows already.
 */
export function ConnectionNotice({ live }: ConnectionNoticeProps): React.ReactElement {
  const connection: Connection = useConnection(live);
  const notice: NoticeWithCommand | null = NOTICES[connection];

  return (
    <div role="status">
      {notice !== null && (
        <p className={styles.line}>
          <TriangleAlert aria-hidden="true" />
          <span>
            {notice.beforeCommand}
            <code>{WORDING.startCommand}</code>
            {notice.afterCommand}
          </span>
        </p>
      )}
    </div>
  );
}
