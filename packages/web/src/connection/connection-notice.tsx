import { Connection, LiveUpdates, useConnection } from "../live";
import styles from "./connection.module.css";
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

/** Says above every page that it gets no updates, for as long as that is so. What the page shows stays below. */
export function ConnectionNotice({ live }: ConnectionNoticeProps): React.ReactElement {
  const connection: Connection = useConnection(live);
  const notice: NoticeWithCommand | null = NOTICES[connection];

  return (
    <div role="status" className={styles.notice}>
      {notice !== null && (
        <>
          {notice.beforeCommand}
          <code>{WORDING.startCommand}</code>
          {notice.afterCommand}
        </>
      )}
    </div>
  );
}
