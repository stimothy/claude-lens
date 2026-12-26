// Says what the built page of the web app may hold: the few elements and attributes that it is known to need, and only
// addresses of files of the build. Everything else is refused, so that nothing has to be foreseen. The styles may use only
// names that have a value.
// docs/design/0010-web-app.md explains it.

import { CONTENT_SECURITY_POLICY } from "./packages/web/content-security-policy.mjs";

// The patterns for HTML name its five white-space characters, because \s matches more, such as a no-break space. A browser
// reads such a character as text, which starts the body.

// The policy holds only for what stands below it, and a browser ignores one outside the head. The first script has no
// type, defer or async, because the browser then waits for it before it paints.
const START =
  /^<!doctype html>[\t\n\f\r ]*<html lang="en">[\t\n\f\r ]*<head>[\t\n\f\r ]*<meta http-equiv="Content-Security-Policy" content="([^"]*)">[\t\n\f\r ]*<script src="(\/assets\/first-[\w-]+\.js)"><\/script>/;

// Without it, a phone lays the page out for a wide screen and shows it small. No other <meta> with a name may stand in the
// page, and none that keeps the user from zooming.
const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1" />';
// The icon of the tab, as an SVG and for a browser that shows none there as a PNG. The browser chooses by these attributes.
const ICONS = [
  /^<link rel="icon" type="image\/svg\+xml" href="[^"]+\.svg" \/>$/,
  /^<link rel="icon" type="image\/png" sizes="32x32" href="[^"]+\.png" \/>$/,
];
// What else may stand below the start.
const ATTRIBUTES_OF_ELEMENT = new Map([
  ["meta", ["charset"]],
  ["script", ["type", "crossorigin", "src"]],
  ["link", ["rel", "type", "sizes", "crossorigin", "href"]],
  ["body", []],
  ["div", ["id"]],
]);
const ATTRIBUTES_WITH_ADDRESS = ["src", "href"];

// A comment in its plainest form, or everything from one < to the next >.
const COMMENT_OR_TAG = /<!--(?:[^<>-]|-(?!-))*-->|<[^>]*>?/g;
const COMMENT_OR_CLOSING_TAG = /^<(?:!--.*--|\/[a-z]+)>$/s;
const OPENING_TAG = /^<([a-z]+)((?:[\t\n\f\r ]+[a-z-]+(?:="[^"<]*")?)*)[\t\n\f\r ]*\/?>$/;
const ATTRIBUTE = /([a-z-]+)(?:="([^"]*)")?/g;

// A browser reads no element in what stands between the tags of a script, but the check would. No other element that may
// stand in the page has a content of this kind.
const SCRIPT_WITH_CONTENT = /<script[^>]*>(?![\t\n\f\r ]*<\/script>)/;

// A comment, a url() with or without quotes, or a quoted string anywhere else, such as in @import or image-set(). The
// last group takes what is left of a backslash, a quote or a url( that is none of these.
const PART_OF_STYLES =
  /\/\*.*?\*\/|url\([\t\n ]*(?:"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|([^\s"'\\()]+)[\t\n ]*\))|"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|(url\(|["'\\])/gis;
// An address of another server cannot be written without one of these.
const COULD_BE_ADDRESS = /[/\\:]/;

const USED_NAME = /var\(\s*(--[^\s,()]+)/gi;
const NAME_WITH_VALUE = /(?<=^|[{};\s])(--[^\s:;{}()]+)\s*:\s*[^\s;}]/g;
// The charts set the first two themselves, in totals-over-time.tsx, because they give the library the same sizes as numbers.
// The frame sets the third in use-room-for-bars.ts, because only the browser can measure how high the header is.
const NAMES_SET_BY_A_COMPONENT = ["--space-above", "--time-axis", "--room-for-header"];

/**
 * Checks the built page and its styles.
 *
 * @param {object} build What Vite has built.
 * @param {string} build.html The page.
 * @param {[string, string][]} build.styles The path and the content of each style sheet.
 * @param {string[]} build.files The path of every file of the build, from the root of the site, such as /index.html.
 * @throws {Error} If the page or a style sheet holds anything that is not known to be harmless, or if a style sheet uses a
 *   name that has no value.
 */
export function checkBuiltPage({ html, styles, files }) {
  const [start, policy, firstScript] = START.exec(html) ?? [];
  if (policy?.replaceAll("&#39;", "'") !== CONTENT_SECURITY_POLICY) {
    throw new Error(
      `The built page has to start with its content security policy and the first script, above everything else. The policy is: ${CONTENT_SECURITY_POLICY}`,
    );
  }
  if (!styles.some(([, content]) => content.includes("light-dark("))) {
    throw new Error("The built styles have to keep light-dark(), because the stories test the theme as it is written.");
  }

  const tags = tagsOf(html.slice(start.length));
  if (!tags.includes(VIEWPORT)) {
    throw new Error(`The built page has to hold ${VIEWPORT}, so that a phone shows it as wide as its screen.`);
  }
  if (!ICONS.every((icon) => tags.some((tag) => icon.test(tag)))) {
    throw new Error(
      "The built page has to name the icon of the tab twice, as an SVG and as a PNG, each with its type.",
    );
  }

  // Only one is taken out, so a second one is refused like any other <meta> with a name.
  const addresses = tags.toSpliced(tags.indexOf(VIEWPORT), 1).flatMap(addressesInTag);
  checkAddresses("The page", [firstScript, ...addresses], files);
  if (SCRIPT_WITH_CONTENT.test(html)) {
    throw new Error("The built page holds a script with content, in which the check would take a text for an element.");
  }
  for (const [file, content] of styles) {
    checkAddresses(file, addressesInStyles(file, content), files);
  }
  checkNames(styles.map(([, content]) => content.replace(PART_OF_STYLES, withoutContent)).join("\n"));
}

function tagsOf(html) {
  return [...html.matchAll(COMMENT_OR_TAG)].map(([part]) => part).filter((part) => !COMMENT_OR_CLOSING_TAG.test(part));
}

function addressesInTag(tag) {
  const [, element, written = ""] = OPENING_TAG.exec(tag) ?? [];
  const attributes = [...written.matchAll(ATTRIBUTE)].map(([, name, value = ""]) => [name, value]);
  const known = ATTRIBUTES_OF_ELEMENT.get(element);
  if (known === undefined || attributes.some(([name]) => !known.includes(name))) {
    throw new Error(
      `The built page holds ${tag}, which is not known to be harmless. A new element or attribute is added to the list in built-page.mjs knowingly.`,
    );
  }
  if (element === "script" && !attributes.some(([name]) => name === "src")) {
    throw new Error("The built page holds a script without a src, which its content security policy refuses.");
  }

  return attributes.filter(([name]) => ATTRIBUTES_WITH_ADDRESS.includes(name)).map(([, value]) => value);
}

function addressesInStyles(file, styles) {
  // CSS reads each of these as the end of a line, and a quoted text ends there.
  const lines = styles.replace(/\r\n?|\f/g, "\n");

  const parts = [...lines.matchAll(PART_OF_STYLES)];
  const unreadable = parts.map((part) => part.at(-1)).find((part) => part !== undefined);
  if (unreadable !== undefined) {
    throw new Error(
      `${file} of the built web app holds a ${unreadable} that the check cannot read, which can hide an address. It reads no backslash outside a quoted text, no text without its closing quote and no url() with a quote, a space or a parenthesis in a bare address.`,
    );
  }

  return parts
    .flatMap(([, quoted, singleQuoted, bare, string, singleQuotedString]) => [
      ...[quoted, singleQuoted, bare].filter((address) => address !== undefined),
      ...[string, singleQuotedString].filter((text) => text !== undefined && COULD_BE_ADDRESS.test(text)),
    ])
    .filter((address) => !address.startsWith("#")); // Such an address points into the page itself.
}

function checkAddresses(place, addresses, files) {
  for (const address of addresses) {
    // Every address is written from the root, because the same page answers addresses of every depth.
    if (!files.includes(address.replace(/[?#].*$/s, ""))) {
      throw new Error(`${place} of the built web app names ${address}, which is no file of the build.`);
    }
  }
}

// A quoted text or a url() stays a value, but a comment is none.
function withoutContent(part) {
  return part.startsWith("/*") ? " " : '""';
}

// A browser drops a value that uses an unknown name, without a word.
function checkNames(styles) {
  const known = [...namesIn(styles, NAME_WITH_VALUE), ...NAMES_SET_BY_A_COMPONENT];
  const unknown = namesIn(styles, USED_NAME).find((name) => !known.includes(name));
  if (unknown !== undefined) {
    throw new Error(
      `The built styles use ${unknown}, to which no style sheet gives a value. Either the name is misspelled, or the page does not load the style sheet that holds it. A name that a component sets is added to the list in built-page.mjs knowingly.`,
    );
  }
}

function namesIn(styles, pattern) {
  return [...styles.matchAll(pattern)].map(([, name]) => name);
}
