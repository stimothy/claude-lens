"""The script from its arguments to its exit code: reads the catalog and the pages, reports, and writes on request."""

from __future__ import annotations

import argparse
import re
import sys
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Callable, TextIO

from model_prices.catalog import Catalog, InvalidCatalogError, catalog_text, read_catalog, read_day
from model_prices.comparison import Answers, Comparison, compare
from model_prices.pages.markdown_page import UnexpectedPageError
from model_prices.pages.page_source import (
    MODELS_ADDRESS,
    PRICING_ADDRESS,
    PageFiles,
    PageSource,
    PageUnavailableError,
)
from model_prices.pages.published_models import PublishedModels, read_published_models

UP_TO_DATE = 0
"""The exit code when the catalog holds what the pages say, also because it was just written."""

FAILED = 1
"""The exit code when something is wrong. Nothing was changed. A wrong call ends with 2, which argparse chooses."""

NOT_WRITTEN = 3
"""The exit code when the pages say something that the catalog does not hold."""

_DESCRIPTION = "Compare the catalog of models and prices with Claude's documentation, and update it with --write."
_MODEL_ID = re.compile(r"claude(-[a-z0-9]+)+")
_DATE_AT_THE_END = re.compile(r".*-[0-9]{8}")


@dataclass(frozen=True)
class Workplace:
    """What the script works with: the file of the catalog, where the pages come from and the day in UTC."""

    catalog: Path
    pages: PageSource
    today: date


def run(arguments: list[str], workplace: Workplace) -> int:
    """Run the script and give its exit code. Prints a report, and writes the catalog only with --write.

    Raises SystemExit with code 2, as argparse does, if the arguments make no sense.
    """
    options: argparse.Namespace = _options(arguments, workplace.today)
    pages: PageSource = workplace.pages
    if options.pricing_page is not None:
        pages = PageFiles({PRICING_ADDRESS: options.pricing_page, MODELS_ADDRESS: options.models_page})
    read_on: date = options.read_on or workplace.today
    answers = Answers(dict(options.changed_on), dict(options.model_ids))

    try:
        catalog: Catalog = _read(workplace.catalog)
        published: PublishedModels = read_published_models(pages.read(PRICING_ADDRESS), pages.read(MODELS_ADDRESS))
    except (InvalidCatalogError, PageUnavailableError, UnexpectedPageError) as error:
        _show(f"error: {error}", sys.stderr)
        return FAILED

    comparison: Comparison = compare(catalog, published, PRICING_ADDRESS, read_on, answers)
    _print_report(comparison, published, catalog.read_on, read_on)
    if options.write and not comparison.open_points:
        _write(workplace.catalog, comparison.catalog)
        _show("\nThe catalog was written. Check it with: npx vitest run packages/server/src/pricing/catalog")
        return UP_TO_DATE
    if comparison.open_points or comparison.changes:
        _show("\nNothing was written.")
        return NOT_WRITTEN

    _show("\nThe catalog holds what the pages say.")
    return UP_TO_DATE


def _options(arguments: list[str], today: date) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="update_model_prices.py", description=_DESCRIPTION, allow_abbrev=False)
    parser.add_argument("--write", action="store_true", help="write the catalog, unless a point is open")
    parser.add_argument(
        "--changed-on",
        action="append",
        default=[],
        type=_pair(read_day),
        metavar="ID=DATE",
        help="the day in UTC on which the price of a model changed, such as claude-opus-5=2030-01-31",
    )
    parser.add_argument(
        "--model-id",
        action="append",
        default=[],
        dest="model_ids",
        type=_pair(_undated_id),
        metavar="NAME=ID",
        help="the ID of a new model that the models page does not give, such as 'Opus 5=claude-opus-5'",
    )
    parser.add_argument("--pricing-page", type=Path, metavar="FILE", help=f"a copy of {PRICING_ADDRESS}")
    parser.add_argument("--models-page", type=Path, metavar="FILE", help=f"a copy of {MODELS_ADDRESS}")
    parser.add_argument("--read-on", type=read_day, metavar="DATE", help="the day in UTC the copies were downloaded")

    options: argparse.Namespace = parser.parse_args(arguments)
    about_files = [options.pricing_page, options.models_page, options.read_on]
    if any(value is not None for value in about_files) and None in about_files:
        parser.error("--pricing-page, --models-page and --read-on belong together.")
    if options.read_on is not None and options.read_on > today:
        parser.error(f"--read-on {options.read_on} is in the future.")
    for option, pairs in (("--changed-on", options.changed_on), ("--model-id", options.model_ids)):
        names = [name for name, _ in pairs]
        for name in names:
            if names.count(name) > 1:
                parser.error(f"{option} names {name} more than once.")

    return options


def _pair(read_value: Callable[[str], object]) -> Callable[[str], tuple[str, object]]:
    def read(text: str) -> tuple[str, object]:
        name, _, value = text.partition("=")
        if not name:
            raise argparse.ArgumentTypeError(f"{text!r} names no model.")
        try:
            return name, read_value(value)
        except ValueError as error:
            raise argparse.ArgumentTypeError(f"{text!r}: {error}") from error

    return read


def _undated_id(text: str) -> str:
    if _MODEL_ID.fullmatch(text) is None or _DATE_AT_THE_END.fullmatch(text) is not None:
        raise ValueError("an ID looks like claude-opus-5, without a date at its end.")

    return text


def _read(path: Path) -> Catalog:
    try:
        return read_catalog(path.read_bytes().decode("utf-8"))
    except UnicodeDecodeError as error:
        raise InvalidCatalogError("The catalog is not text in UTF-8.") from error


def _print_report(comparison: Comparison, published: PublishedModels, last_read_on: date, read_on: date) -> None:
    _show(
        f"The pages of {read_on} list {len(published.models)} models. The catalog was last compared on {last_read_on}."
    )
    findings = {
        "Changes": comparison.changes,
        "Open points, and nothing is written while there is one": comparison.open_points,
        "Notices": comparison.notices,
        "Footnotes of the prices, which only a person can judge": published.footnotes,
    }
    for title, texts in findings.items():
        if texts:
            _show(f"\n{title}:")
        for text in texts:
            _show(f"  - {text}")


def _show(text: str, stream: TextIO | None = None) -> None:
    """Print a text. The report and every error go through here.

    Some of it comes from a page, a file or curl. An unprintable character in it could steer the terminal, so a
    question mark takes its place. Only the line break stays.
    """
    shown: str = "".join(letter if letter.isprintable() or letter == "\n" else "?" for letter in text)
    (stream or sys.stdout).write(f"{shown}\n")


def _write(path: Path, catalog: Catalog) -> None:
    # The new file takes the place of the old one in one step, so the catalog is never half written.
    new_file: Path = path.with_name(f"{path.name}.tmp")
    new_file.write_bytes(catalog_text(catalog).encode("utf-8"))
    new_file.replace(path)
