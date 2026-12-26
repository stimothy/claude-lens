import { join } from "node:path";
import { defineConfig } from "vite";

import { pageHead } from "./page-head.mjs";

export default defineConfig({
  plugins: [pageHead(join(import.meta.dirname, "src/first-script.ts"))],
  build: {
    // The oldest browsers that the app supports: those that know light-dark() and the popover of the theme menu, which Firefox
    // has only since 125. For browsers without light-dark(), Vite would rewrite the theme, and the page would ship other
    // colors than the ones that the stories test.
    cssTarget: ["chrome123", "firefox125", "safari17.5"],
    // The content security policy of the page refuses a file that is written into the code as text.
    assetsInlineLimit: 0,
  },
});
