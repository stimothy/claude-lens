import { BrowserContext, expect, Page, Request, WebError } from "@playwright/test";

// What the browser says of a style that a page may not have, with the element that has it. The style is refused by the
// same directive that would refuse one from the chart library.
const REFUSED_STYLE = '<p style="color: red"></p>';
const VIOLATION_OF_THE_CONTROL = `style-src-attr inline ${REFUSED_STYLE}`;

/** What the content security policy of a page has refused. */
interface Violation {
  /** Where it was refused. */
  page: Page;
  /** The directive that refused it, what was refused, and the element that asked for it. */
  text: string;
}

/** Watches what the pages of a browser do that nobody sees on them. */
export class WatchedPages {
  private readonly context: BrowserContext;
  private readonly violations: Violation[] = [];
  private readonly errors: string[] = [];
  private readonly origins = new Set<string>();

  private constructor(context: BrowserContext) {
    this.context = context;
  }

  /** Watches every page that is opened in the context from now on. */
  static async of(context: BrowserContext): Promise<WatchedPages> {
    const watched = new WatchedPages(context);
    context.on("request", (request: Request): void => void watched.origins.add(new URL(request.url()).origin));
    context.on("weberror", (error: WebError): void => void watched.errors.push(String(error.error())));
    await context.exposeBinding("tellTheTest", ({ page }: { page: Page }, text: string): void => {
      watched.violations.push({ page, text });
    });
    await context.addInitScript((): void => {
      document.addEventListener("securitypolicyviolation", (event: SecurityPolicyViolationEvent): void => {
        const element: string = event.target instanceof Element ? event.target.outerHTML : "";
        (window as unknown as { tellTheTest: (violation: string) => void }).tellTheTest(
          `${event.violatedDirective} ${event.blockedURI} ${element}`,
        );
      });
    });

    return watched;
  }

  /**
   * Has every open page break its content security policy, to see that this is heard. Then it expects that no page has met
   * an error, broken its policy in any other way or asked another server than the given ones.
   */
  async expectNoFault(servers: string[]): Promise<void> {
    const pages: Page[] = this.context.pages();
    for (const page of pages) {
      await page.evaluate((html: string): void => {
        document.body.insertAdjacentHTML("beforeend", html);
      }, REFUSED_STYLE);
    }
    // A page reports in order, so whatever it did before its control has come when the control comes. It reports each thing
    // twice, because it gets its policy twice: in the page and with the answer of the server.
    await expect
      .poll(
        (): number => pages.filter((page: Page): boolean => this.hasReportedControl(page)).length,
        "pages that have reported the control",
      )
      .toBe(pages.length);
    // Only now, because something can still go wrong in a page while the test waits for its control.
    expect(this.errors, "errors that nothing caught in a page").toEqual([]);
    expect(
      [...this.origins].filter((origin: string): boolean => !servers.includes(origin)),
      "servers that a page asked and should not have",
    ).toEqual([]);
    expect(
      this.violations
        .map(({ text }: Violation): string => text)
        .filter((text: string): boolean => text !== VIOLATION_OF_THE_CONTROL),
      "what the policy refused and should not have had to",
    ).toEqual([]);
  }

  /** Tells what the test knows of the pages, and what each open one shows as text. */
  async describe(): Promise<string> {
    const texts: string[] = await Promise.all(this.context.pages().map(textOf));

    return [
      ...texts,
      `Errors in the pages: ${JSON.stringify(this.errors)}`,
      `Violations of the policy: ${JSON.stringify(this.violations.map(({ text }: Violation): string => text))}`,
      `Servers that the pages asked: ${JSON.stringify([...this.origins])}`,
    ].join("\n\n");
  }

  private hasReportedControl(page: Page): boolean {
    return this.violations.some(
      (violation: Violation): boolean => violation.page === page && violation.text === VIOLATION_OF_THE_CONTROL,
    );
  }
}

async function textOf(page: Page): Promise<string> {
  try {
    return `${page.url()} shows:\n${await page.locator("body").innerText()}`;
  } catch (error: unknown) {
    return `${page.url()} could not be read: ${String(error)}`;
  }
}
