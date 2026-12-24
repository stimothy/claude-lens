// Writes the start of the head of the built page: what the page may load, and the script that runs before anything is
// painted. docs/design/0010-web-app.md explains both.

import { build } from "vite";

import { CONTENT_SECURITY_POLICY } from "./content-security-policy.mjs";

/**
 * Makes the Vite plugin for the head of the page.
 *
 * @param {string} firstScript The path of the code that the page runs first. It becomes a file of its own.
 * @returns {import("vite").Plugin} The plugin, which works only in a build.
 */
export function pageHead(firstScript) {
  let reference;

  return {
    name: "claude-lens:page-head",
    apply: "build",
    async buildStart() {
      reference = this.emitFile({ type: "asset", name: "first.js", source: await bundled(firstScript) });
    },
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
          injectTo: "head-prepend",
        },
        // Not a module, because the browser waits for this kind of script and runs a module only after the first paint.
        { tag: "script", attrs: { src: `/${this.getFileName(reference)}` }, injectTo: "head-prepend" },
      ];
    },
  };
}

async function bundled(entry) {
  const [{ output }] = await build({
    configFile: false,
    publicDir: false,
    logLevel: "warn",
    build: { write: false, lib: { entry, formats: ["iife"], name: "first" } },
  });

  return output[0].code;
}
