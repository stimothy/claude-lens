import { expect, Locator, Page, Request } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { RunningCommand } from "./running-command.test-helper";
import { FlowArguments, test } from "./whole-flow.test-helper";

// Stands in every place of the file that the page could show by mistake.
const SECRET = "made-up-secret";
const SETTINGS_OF_CLAUDE_CODE: Record<string, unknown> = {
  apiKeyHelper: SECRET,
  autoCompactWindow: 300_000,
  modelSettings: { "claude-haiku-4-5": { autoCompactWindow: 150_000 }, [SECRET]: { autoCompactWindow: 120_000 } },
  env: { ANTHROPIC_API_KEY: SECRET, CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "80" },
};

test("the settings of a made-up home folder reach the screen, and the look only the browser", async ({
  context,
  home,
  page,
}: FlowArguments): Promise<void> => {
  const settingsFile: string = join(home.folder, ".claude", "settings.json");
  mkdirSync(join(home.folder, ".claude"));
  writeFileSync(settingsFile, JSON.stringify(SETTINGS_OF_CLAUDE_CODE));
  const changes: string[] = [];
  context.on("request", (request: Request): void => {
    if (request.method() !== "GET") {
      changes.push(`${request.method()} ${request.url()}`);
    }
  });
  const server: RunningCommand = await home.start();

  await test.step("the header leads to the page", async (): Promise<void> => {
    await page.goto(server.address);
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(`${server.address}/settings`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  });

  await test.step("the page shows the size of the history and the window of a model, with what became of it", async (): Promise<void> => {
    const history: Locator = page.getByRole("region", { name: "History" });
    await expect(history.getByRole("definition").first()).toHaveText(/^[1-9][\d.,]*\s[kM]B$/);
    await expect(rowOf(page, "Haiku 4.5")).toContainText("150,000Your setting for this model");
    await expect(rowOf(page, "Opus 5.5")).toContainText("300,000Your setting for all models");
    await expect(rowOf(page, "Opus 4.6")).toContainText(
      "200,000Your setting for all modelsCut to the context windowPercentage: applies",
    );
    await expect(page.getByText("Your settings also set a window for 1 model that")).toBeVisible();
  });

  await test.step("no text of the file and no path is on the page", async (): Promise<void> => {
    const content: string = await page.content();
    expect(content).not.toContain(SECRET);
    expect(content).not.toContain(home.folder);
  });

  const other: Page = await context.newPage();
  await test.step("a second page follows the look that the first one chooses", async (): Promise<void> => {
    await other.goto(server.address);
    await expect(other.getByRole("heading", { level: 1 })).toHaveText("Sessions");
    await page.getByRole("radio", { name: "Dark" }).check();
    await page.getByRole("radio", { name: "Deutan (weak green)" }).check();
    await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(other.locator("html")).toHaveAttribute("data-color-vision", "deutan");
  });

  await test.step("the look is still there after the page is loaded anew, and only the browser keeps it", async (): Promise<void> => {
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(changes).toEqual([]);
    expect(JSON.parse(readFileSync(settingsFile, "utf8"))).toEqual(SETTINGS_OF_CLAUDE_CODE);
  });
});

function rowOf(page: Page, model: string): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: model, exact: true }) });
}
