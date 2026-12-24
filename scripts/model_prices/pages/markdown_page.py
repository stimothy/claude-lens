"""Finds sections and tables in a page of Markdown, and refuses a page that is laid out in another way than expected."""

from __future__ import annotations

import re


class UnexpectedPageError(Exception):
    """A page does not say what the script expects in the place and the form that it expects."""


def section_of(page: str, heading: str) -> list[str]:
    """Give the lines below a heading, up to the next one of its level or above. The heading is given with its marks.

    Raises UnexpectedPageError if the page does not have the heading exactly once.
    """
    lines: list[str] = page.split("\n")
    if lines.count(heading) != 1:
        raise UnexpectedPageError(f"The heading {heading!r} stands {lines.count(heading)} times on the page, not once.")

    below: list[str] = lines[lines.index(heading) + 1 :]
    level = len(heading) - len(heading.lstrip("#"))
    ends = [index for index, line in enumerate(below) if re.match(rf"#{{1,{level}}} ", line)]

    return below[: ends[0]] if ends else below


def table_in(lines: list[str], place: str, columns: list[str]) -> list[list[str]]:
    """Give the cells of each row of the one table with these columns. The place is what an error calls the lines.

    Raises UnexpectedPageError if there is not exactly one such table, or if it has no row or a row of another width.
    """
    headers = [index for index, line in enumerate(lines) if _cells(line) == columns]
    if len(headers) != 1:
        raise UnexpectedPageError(f"{place} has {len(headers)} tables with the columns {columns}, not one.")

    table: list[list[str]] = []
    for line in lines[headers[0] + 1 :]:
        if not line.startswith("|"):
            break
        cells: list[str] = _cells(line)
        if len(cells) != len(columns):
            raise UnexpectedPageError(f"{place} has a row that does not fit its table: {line!r}")
        table.append(cells)
    if len(table) < 2 or not all(re.fullmatch(r":?-+:?", cell) for cell in table[0]):
        raise UnexpectedPageError(f"{place} has a table without rows or without a line below its header.")

    return table[1:]


def _cells(line: str) -> list[str]:
    if not (line.startswith("|") and line.endswith("|")):
        return []

    return [cell.strip() for cell in line[1:-1].split("|")]
