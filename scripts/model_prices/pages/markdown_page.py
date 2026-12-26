"""Finds sections and tables in a page of Markdown, and refuses a page that is laid out in another way than expected."""

from __future__ import annotations

import re

FOOTNOTE_SIGN = "sup>"
"""What stands in every line of a page that holds a footnote or the mark of one."""


class UnexpectedPageError(Exception):
    """A page does not say what the script expects in the place and the form that it expects."""


def section_of(page: str, heading: str) -> list[str]:
    """Give the lines below a heading, up to the next one. The heading is given with its marks.

    Raises UnexpectedPageError if the page does not have the heading exactly once, or if a part with a heading of its
    own belongs to the section, because nothing would read it.
    """
    lines: list[str] = page.split("\n")
    if lines.count(heading) != 1:
        raise UnexpectedPageError(f"The heading {heading!r} stands {lines.count(heading)} times on the page, not once.")

    below: list[str] = lines[lines.index(heading) + 1 :]
    end: int = next((index for index, line in enumerate(below) if re.match(r"#{1,6} ", line)), len(below))
    if end < len(below) and _level_of(below[end]) > _level_of(heading):
        raise UnexpectedPageError(f"{heading} has a part that is not known: {below[end]!r}")

    return below[:end]


def section_without_footnotes(page: str, heading: str) -> list[str]:
    """Give the lines of a section as section_of does, where no footnote and no mark of one is expected.

    Raises UnexpectedPageError in the cases of section_of, and if there is one.
    """
    section: list[str] = section_of(page, heading)
    for line in section:
        if FOOTNOTE_SIGN in line:
            raise UnexpectedPageError(f"{heading} has a footnote, which the script does not read there: {line!r}")

    return section


def paragraphs_of(section: list[str]) -> list[str]:
    """Give the text between each two blank lines of a section, without its table."""
    return ["\n".join(block) for block in _blocks_of(section) if not _is_table(block)]


def has_table(section: list[str]) -> bool:
    """Tell whether anything in a section looks like a table."""
    return any(_is_table(block) for block in _blocks_of(section))


def table_of(section: list[str], place: str) -> list[list[str]]:
    """Give the cells of the only table of a section, with its header first. The place is what an error calls it.

    Raises UnexpectedPageError if there is not exactly one table, if it has no row, or if a line that belongs to it is
    no row of its width. Only a blank line ends a table, so no row is lost.
    """
    tables = [block for block in _blocks_of(section) if _is_table(block)]
    if len(tables) != 1:
        raise UnexpectedPageError(f"{place} has {len(tables)} tables, not one.")

    header, *lines = ([cell.strip() for cell in line[1:-1].split("|")] for line in tables[0])
    for line, cells in zip(tables[0], [header, *lines]):
        if not (line.startswith("|") and line.endswith("|")) or len(cells) != len(header):
            raise UnexpectedPageError(f"{place} has a line that does not fit its table: {line!r}")
    if len(lines) < 2 or not all(re.fullmatch(r":?-+:?", cell) for cell in lines[0]):
        raise UnexpectedPageError(f"{place} has a table without rows or without a line below its header.")

    return [header, *lines[1:]]


def table_in(section: list[str], place: str, columns: list[str]) -> list[list[str]]:
    """Give the cells of each row of the only table of a section, which has these columns.

    Raises UnexpectedPageError in the cases of table_of, and if the columns are others.
    """
    header, *rows = table_of(section, place)
    if header != columns:
        raise UnexpectedPageError(f"{place} has a table with the columns {header}, not {columns}.")

    return rows


def _level_of(heading: str) -> int:
    return len(heading) - len(heading.lstrip("#"))


def _blocks_of(section: list[str]) -> list[list[str]]:
    blocks: list[list[str]] = [[]]
    for line in section:
        if line.strip():
            blocks[-1].append(line)
        else:
            blocks.append([])

    return blocks


def _is_table(block: list[str]) -> bool:
    return any("|" in line for line in block)
