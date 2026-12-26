import { ServerAnswers, ShownAnswer, useSettings } from "../api";
import { Formats } from "../figures";
import { Page } from "../frame";
import { Connection, LiveUpdates, useConnection } from "../live";
import { AnswerNotices } from "../sessions";
import { ThemeChoices } from "../theme";
import { ChoicesOfLook } from "./look/choices-of-look";
import styles from "./settings-page.module.css";
import { SizeOfHistory } from "./size-of-history";
import { WindowsOfModels } from "./windows/windows-of-models";
import { WORDING } from "./wording";
import { SettingsOverview } from "@claude-lens/contract";

/** What the page needs from the code that starts the app. */
export interface SettingsPageProps {
  /** Answers what the settings of Claude Code say and how large the history is. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
  /** Writes the figures and the days. */
  formats: Formats;
  /** Keeps the theme and the color set that the user chooses. */
  themeChoices: ThemeChoices;
}

/**
 * The page for the settings. The look is all that can be set here, and only the browser keeps it, so that part needs no server.
 * The other two parts show what the settings file of Claude Code says of auto-compact, and how large the history is.
 */
export function SettingsPage({ server, live, formats, themeChoices }: SettingsPageProps): React.ReactElement {
  const { answer, failure, askAgain }: ShownAnswer<SettingsOverview> = useSettings(server);
  const connection: Connection = useConnection(live);

  return (
    <Page title={WORDING.settings}>
      <AnswerNotices
        state={answer === undefined ? WORDING.loading : null}
        failure={failure}
        connection={connection}
        serverFailure={WORDING.failure}
        olderAnswer={answer === undefined ? null : WORDING.olderAnswer}
        askAgain={askAgain}
      />
      <div className={styles.first}>
        <ChoicesOfLook themeChoices={themeChoices} />
        {answer !== undefined && <SizeOfHistory history={answer.history} formats={formats} />}
      </div>
      {answer !== undefined && <WindowsOfModels overview={answer.autoCompact} formats={formats} />}
    </Page>
  );
}
