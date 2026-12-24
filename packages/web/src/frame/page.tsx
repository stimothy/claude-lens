/** What every page says about itself. */
export interface PageProps {
  /** Names the page in its heading and in the title of the browser's tab. */
  title: string;
  /** What the page shows below its heading. */
  children: React.ReactNode;
}

/** The outside of a page: every page of the app renders exactly one, so that each has one main heading and a title. */
export function Page({ title, children }: PageProps): React.ReactElement {
  return (
    <>
      <title>{`${title} - claude-lens`}</title>
      <h1>{title}</h1>
      {children}
    </>
  );
}
