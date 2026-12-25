/** What every page says about itself. */
export interface PageProps {
  /** Names the page in its heading, and in the browser's tab unless that has a name of its own. */
  title: string;
  /** Names the page in the browser's tab, for a page whose title does not belong into the history of the browser. */
  tabName?: string;
  /** What the page shows below its heading. */
  children: React.ReactNode;
}

/** The outside of a page: every page of the app renders exactly one, so that each has one main heading and a title. */
export function Page({ title, tabName = title, children }: PageProps): React.ReactElement {
  return (
    <>
      <title>{`${tabName} - claude-lens`}</title>
      <h1>{title}</h1>
      {children}
    </>
  );
}
