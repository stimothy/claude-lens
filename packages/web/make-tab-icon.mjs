// Draws the icon of the tab as a PNG, for browsers that show no SVG there. A person or an agent runs it as npm run icon:make
// after a change of tab-icon.svg, and the build does not. docs/design/0023-frame-of-the-web-app.md explains it.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const ICON = join(import.meta.dirname, "src/frame/tab-icon.svg");
// As large as a tab shows it on a screen with two pixels for each pixel of CSS. index.html names this size.
const SIDE = 32;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: SIDE, height: SIDE } });
  await page.setContent(readFileSync(ICON, "utf8"));
  await page.addStyleTag({ content: "body { margin: 0; } svg { display: block; }" });
  await page.screenshot({ path: ICON.replace(/\.svg$/, ".png"), omitBackground: true });
} finally {
  await browser.close();
}
