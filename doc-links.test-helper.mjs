// Reads which files a Markdown document links to. It knows only as much of Markdown as it needs to leave out the examples in
// code, and never hides a link that is one: where it cannot tell, it leaves nothing out. It then finds a link that is none,
// and a person sees that. docs/design/0002-markdown-linting.md describes it.

// What stands before the text of a line in a list: spaces, and the marks of the items that begin there.
const ITEMS = String.raw`\s*(?:(?:[-*+]|\d{1,9}[.)])\s+)*`;
// A line of three or more backticks or tildes. Behind backticks that begin a fence, there is no other one.
const MARKER = String.raw`(?<marker>\`{3,}(?=[^\`]*$)|~{3,})`;
const OPENS_FENCE = new RegExp(`^(?<before>${ITEMS})${MARKER}`);
// A fence can also begin behind a mix of marks that this reader does not take apart.
const LOOKS_LIKE_FENCE = new RegExp(String.raw`^[\s>*+\-.)\d]*${MARKER}`);
const QUOTE = /^ {0,3}> ?/;
// HTML has rules of its own for where it ends. A comment on one line and an address do no harm.
const OPENS_HTML = new RegExp(`^${ITEMS}<(?!!--.*-->\\s*$|[a-z][a-z\\d+.-]*:)[a-z!?/]`, "i");
// Nothing but a paragraph begins like this, or goes on like this, and it is no row of a table either.
const PLAIN_LINE = /^ {0,3}(?:\p{L}|`)[^|]*$/u;
const CELL_OR_LINE = /(\n|(?<!\\)\|)/;

// From the left: an escaped character, a whole span of code, backticks that begin none, and the
// beginning of a tag or a comment, which can hold backticks of its own.
const BACKTICKS = /\\[^\n]|(`+)(?!`)[^]*?(?<!`)\1(?!`)|(?<alone>`+)|(?<tag><[a-z/!?])/gi;

// It can stand in the line below, also in one of a quote.
const DESTINATION = String.raw`[\s>]*(?:<(?<bracketed>[^<>\n]*)>|(?<bare>[^)\s]+))`;
const INLINE_LINK = new RegExp(String.raw`\]\(${DESTINATION}`, "g");
// The definition of a reference. What begins with ^ is a footnote.
const DEFINITION = new RegExp(
  String.raw`^(?:[\s>]|[-*+]\s|\d{1,9}[.)]\s)*\[(?!\^)(?:\\.|[^\\[\]])*\]:${DESTINATION}`,
  "gm",
);

/**
 * Finds the files that a document links to, by a link in its text or by a definition for its references.
 *
 * @param {string} markdown - The text of the document.
 * @returns {string[]} The targets as they are written, without the part after a `#`. An address elsewhere is left out.
 */
export function filesLinkedIn(markdown) {
  return paragraphsOf(markdown.split(/\r?\n/))
    .flatMap(({ text, isSure }) => [
      ...text.matchAll(DEFINITION),
      ...(isSure ? withoutCode(text) : text).matchAll(INLINE_LINK),
    ])
    .map(({ groups }) => (groups.bracketed ?? groups.bare).split("#")[0])
    .filter((target) => target !== "" && !/^[a-z]+:/i.test(target));
}

// The pieces between blank lines, without the fences. From the first line on that cannot be placed for sure, such as a fence
// that never closes, the rest is one piece that is not sure, of which nothing is left out as code.
function paragraphsOf(lines) {
  const paragraphs = [];
  let paragraph = [];
  const endParagraph = () => {
    paragraphs.push({ text: paragraph.join("\n"), isSure: true });
    paragraph = [];
  };

  let index = 0;
  while (index < lines.length) {
    const isAfterBlank = index === 0 || isBlank(lines[index - 1]);
    if (isBlank(lines[index])) {
      endParagraph();
      index += 1;
    } else if (QUOTE.test(lines[index])) {
      const end = firstIndex(lines, index, (line) => !QUOTE.test(line));
      endParagraph();
      // A line right behind a quote can still belong to its last paragraph.
      if (end < lines.length && !isBlank(lines[end])) {
        return [...paragraphs, { text: lines.slice(index).join("\n"), isSure: false }];
      }
      paragraphs.push(...paragraphsOf(lines.slice(index, end).map((line) => line.replace(QUOTE, ""))));
      index = end;
    } else if (LOOKS_LIKE_FENCE.test(lines[index]) || OPENS_HTML.test(lines[index])) {
      const end = endOfFence(lines, index, isAfterBlank);
      endParagraph();
      if (end === null) {
        return [...paragraphs, { text: lines.slice(index).join("\n"), isSure: false }];
      }
      index = end;
    } else {
      paragraph.push(lines[index]);
      index += 1;
    }
  }
  endParagraph();

  return paragraphs;
}

// The index of the line after a fence, or null when it is not sure that a fence begins here or where it ends.
function endOfFence(lines, start, isAfterBlank) {
  const { before, marker } = OPENS_FENCE.exec(lines[start])?.groups ?? {};
  // Further in or behind the mark of an item, the marker can belong to the paragraph above.
  if (marker === undefined || before.includes("\t") || (!isAfterBlank && !/^ {0,3}$/.test(before))) {
    return null;
  }

  const closes = new RegExp(`^ *${marker[0]}{${marker.length},}\\s*$`);
  // A line further out than the fence ends the item that it stands in, and the fence with it.
  const end = firstIndex(
    lines,
    start + 1,
    (line) => closes.test(line) || (!isBlank(line) && indentationOf(line) < before.length),
  );

  return end < lines.length && closes.test(lines[end]) && indentationOf(lines[end]) === before.length ? end + 1 : null;
}

function withoutCode(paragraph) {
  const isOneParagraph = paragraph.split("\n").every((line) => PLAIN_LINE.test(line));
  const parts = isOneParagraph ? [paragraph] : paragraph.split(CELL_OR_LINE);

  let isSure = true;
  const visible = parts.map((part) =>
    part.replace(BACKTICKS, (found, ...rest) => {
      const { alone, tag } = rest.at(-1);
      // Backticks without an end in their own line can belong to a span that goes on in the next one.
      isSure &&= tag === undefined && (alone === undefined || isOneParagraph);

      return found.startsWith("`") && alone === undefined ? "" : found;
    }),
  );

  return isSure ? visible.join("") : paragraph;
}

function firstIndex(lines, from, isWanted) {
  const index = lines.findIndex((line, position) => position >= from && isWanted(line));

  return index === -1 ? lines.length : index;
}

function isBlank(line) {
  return line.trim() === "";
}

function indentationOf(line) {
  return /^ */.exec(line)[0].length;
}
