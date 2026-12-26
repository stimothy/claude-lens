from __future__ import annotations

import contextlib
import io
import subprocess
import tempfile
import unittest
from dataclasses import dataclass, replace
from datetime import date
from decimal import Decimal
from pathlib import Path
from unittest import mock

from model_prices.catalog import Catalog, ClaudeCodeFigures, catalog_text, read_catalog
from model_prices.command_line import Workplace, run
from model_prices.pages.made_up_pages import MODELS_PAGE, PRICING_PAGE, changed
from model_prices.pages.page_source import (
    MODELS_ADDRESS,
    PRICING_ADDRESS,
    CurlPages,
    PageSource,
    PageUnavailableError,
    RunProgram,
)

LAST_READ = date(2030, 1, 10)
TODAY = date(2030, 1, 20)
SONATA_ID = "claude-sonata-7-1"
SONATA_PRICE = "$6 / MTok | $7.50 / MTok | $12 / MTok | $0.30 / MTok<sup>1</sup> | $30 / MTok"
LOWER_SONATA_PRICE = "$4 / MTok | $5 / MTok | $8 / MTok | $0.20 / MTok<sup>1</sup> | $20 / MTok"


@dataclass(frozen=True)
class Result:
    exit_code: int
    output: str
    errors: str


class FakePages:
    def __init__(self, pricing_page: str = PRICING_PAGE, models_page: str = MODELS_PAGE) -> None:
        self._pages = {PRICING_ADDRESS: pricing_page, MODELS_ADDRESS: models_page}

    def read(self, address: str) -> str:
        return self._pages[address]


class NoPages:
    def read(self, address: str) -> str:
        raise PageUnavailableError(f"made up: no {address}")


class CommandLineTest(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.catalog = self.folder / "catalog.json"
        self.catalog.write_bytes(_up_to_date_catalog(self.folder).encode())
        self.before: bytes = self.catalog.read_bytes()

    def test_a_catalog_that_is_up_to_date_is_only_reported(self) -> None:
        result: Result = self._run()

        self.assertEqual((result.exit_code, result.errors), (0, ""))
        self.assertIn("The catalog holds what the pages say.", result.output)
        self.assertIn("1 A made-up remark about Sonata 7.1.", result.output)
        self.assertEqual(self.catalog.read_bytes(), self.before)

    def test_writing_an_up_to_date_catalog_moves_only_the_day_of_the_reading(self) -> None:
        result: Result = self._run("--write")

        self.assertEqual(result.exit_code, 0)
        self.assertEqual(self.catalog.read_bytes(), self.before.replace(b"2030-01-10", b"2030-01-20"))
        self.assertEqual(list(self.folder.iterdir()), [self.catalog])

    def test_a_change_is_reported_and_written_only_on_request(self) -> None:
        pages: FakePages = _pages_with_a_lower_price()
        answer = ("--changed-on", f"{SONATA_ID}=2030-01-15")

        reported: Result = self._run(*answer, pages=pages)
        after_the_report: bytes = self.catalog.read_bytes()
        written: Result = self._run(*answer, "--write", pages=pages)

        self.assertEqual((reported.exit_code, after_the_report), (3, self.before))
        self.assertIn("baseInputPriceInDollarsPerMillionTokens: 6 -> 4", reported.output)
        self.assertIn("Nothing was written", reported.output)
        self.assertEqual(written.exit_code, 0)
        self.assertIn("npx vitest run packages/server/src/pricing/catalog", written.output)
        prices = self._catalog().models[0].prices
        self.assertEqual([dated.applies_from for dated in prices], [None, date(2030, 1, 15)])
        self.assertEqual([dated.price.base_input_price for dated in prices], [Decimal("6"), Decimal("4")])

    def test_what_claude_code_does_with_a_model_is_kept_and_not_reported(self) -> None:
        figures = ClaudeCodeFigures(
            read_on=date(2030, 1, 3),
            default_auto_compact_window_in_tokens=1500,
            context_window_without_suffix_in_tokens=2000,
        )
        catalog: Catalog = self._catalog()
        sonata, old_sonata, _ballad = catalog.models
        # The model that is missing is new to the script, which adds it again.
        models = (replace(sonata, claude_code=figures), old_sonata)
        self.catalog.write_text(catalog_text(replace(catalog, models=models)), encoding="utf-8")

        result: Result = self._run(
            "--changed-on", f"{SONATA_ID}=2030-01-15", "--write", pages=_pages_with_a_lower_price()
        )

        self.assertEqual(result.exit_code, 0)
        self.assertNotIn("claudeCode", result.output)
        self.assertNotIn("1500", result.output)
        written: Catalog = self._catalog()
        self.assertEqual(len(written.models[0].prices), 2)
        self.assertEqual([model.claude_code for model in written.models], [figures, None, None])

    def test_the_report_names_every_finding(self) -> None:
        catalog: Catalog = self._catalog()
        sonata, old_sonata, ballad = catalog.models
        models = (sonata, replace(old_sonata, name="Sonata 6.2"), replace(ballad, context_window_in_tokens=5))
        self.catalog.write_text(catalog_text(replace(catalog, models=models)), encoding="utf-8")

        result: Result = self._run()

        self.assertEqual(
            result.output,
            """The pages of 2030-01-20 list 3 models. The catalog was last compared on 2030-01-10.

Changes:
  - Ballad 7: contextWindowInTokens: 5 -> 300000

Open points, and nothing is written while there is one:
  - Sonata 6.4 is new, and the models page gives no ID for it. Give it with --model-id "Sonata 6.4=ID".

Notices:
  - Sonata 6.2 is no longer on the pages. It stays in the catalog.

Footnotes of the prices, which only a person can judge:
  - 1 A made-up remark about Sonata 7.1.

Nothing was written.
""",
        )

    def test_a_report_leaves_out_what_there_is_none_of(self) -> None:
        result: Result = self._run()

        self.assertNotIn("Changes", result.output)
        self.assertNotIn("Open points", result.output)

    def test_an_open_point_keeps_everything_from_being_written(self) -> None:
        result: Result = self._run("--write", pages=_pages_with_a_lower_price())

        self.assertEqual(result.exit_code, 3)
        self.assertIn(f"--changed-on {SONATA_ID}=DATE", result.output)
        self.assertIn("Nothing was written", result.output)
        self.assertEqual(self.catalog.read_bytes(), self.before)

    def test_a_model_without_an_id_is_written_once_the_person_names_it(self) -> None:
        row: str = next(line for line in PRICING_PAGE.splitlines(keepends=True) if "Sonata 6.4" in line)
        listed: str = next(line for line in MODELS_PAGE.splitlines(keepends=True) if "Sonata 6.4" in line)
        pages = FakePages(
            changed(PRICING_PAGE, row, row + row.replace("6.4", "6.3")),
            changed(MODELS_PAGE, listed, listed + listed.replace("6.4", "6.3")),
        )

        waiting: Result = self._run("--write", pages=pages)
        written: Result = self._run("--write", "--model-id", "Sonata 6.3=claude-sonata-6-3", pages=pages)

        self.assertEqual((waiting.exit_code, written.exit_code), (3, 0))
        self.assertIn("claude-sonata-6-3", [model.id for model in self._catalog().models])

    def test_nothing_changes_when_something_is_wrong(self) -> None:
        cases: dict[str, tuple[PageSource, str]] = {
            "no page": (NoPages(), "made up: no"),
            "another page": (FakePages(pricing_page="# Refused"), "Model pricing"),
        }
        for name, (pages, message) in cases.items():
            with self.subTest(name):
                result: Result = self._run("--write", pages=pages)

                self.assertEqual((result.exit_code, result.output), (1, ""))
                self.assertIn(message, result.errors)
                self.assertEqual(self.catalog.read_bytes(), self.before)

    def test_the_catalog_is_whole_when_the_writing_breaks_off(self) -> None:
        broken_off = mock.patch.object(Path, "replace", side_effect=OSError("made up"))

        with broken_off, self.assertRaisesRegex(OSError, "made up"):
            self._run("--write")

        self.assertEqual(self.catalog.read_bytes(), self.before)

    def test_nothing_from_outside_can_steer_the_terminal(self) -> None:
        steering = "\x1b]0;owned\x07\x9b2J\r\u202e"
        shown = "?]0;owned??2J??"
        catalog: Catalog = self._catalog()
        old_model = replace(catalog.models[0], id="claude-ode-1", name=f"Ode{steering} 1")
        self.catalog.write_text(catalog_text(replace(catalog, models=(*catalog.models, old_model))), encoding="utf-8")
        footnote: str = changed(PRICING_PAGE, "1 A made-up", f"1 A {steering}")
        cases: dict[str, tuple[PageSource, str]] = {
            "a footnote": (FakePages(footnote), f"\n  - 1 A {shown} remark about Sonata 7.1.\n"),
            "a name in the catalog": (FakePages(), f"\n  - Ode{shown} 1 is no longer on the pages."),
            "a page": (FakePages(footnote.replace("| $6 /", f"| {steering} /")), "This is not an amount"),
            "a redirect": (CurlPages(_curl_that_moves_to(f"https://e/{steering}")), f"moved to https://e/{shown}.\n"),
            "the words of curl": (
                CurlPages(_curl_that_fails_with(f"{steering}\nThe catalog was written.")),
                ": ?]0;owned??2J ? The catalog was written.\n",
            ),
        }
        for name, (pages, expected) in cases.items():
            with self.subTest(name):
                result: Result = self._run(pages=pages)

                printed: str = result.output + result.errors
                self.assertIn(expected, printed)
                self.assertEqual([letter for letter in printed if not letter.isprintable() and letter != "\n"], [])

    def test_a_broken_catalog_is_left_as_it_is(self) -> None:
        for broken in (b"{}", b"\xff"):
            with self.subTest(broken):
                self.catalog.write_bytes(broken)

                result: Result = self._run("--write")

                self.assertEqual((result.exit_code, result.output), (1, ""))
                self.assertIn("error: The catalog", result.errors)
                self.assertEqual(self.catalog.read_bytes(), broken)

    def test_page_files_are_read_and_nothing_is_fetched(self) -> None:
        pricing_page, models_page = self.folder / "pricing.md", self.folder / "models.md"
        pricing_page.write_bytes(PRICING_PAGE.encode())
        models_page.write_bytes(MODELS_PAGE.encode())
        files = ("--pricing-page", str(pricing_page), "--models-page", str(models_page))

        result: Result = self._run(*files, "--read-on", "2030-01-12", "--write", pages=NoPages())

        self.assertEqual((result.exit_code, result.errors), (0, ""))
        self.assertEqual(self._catalog().read_on, date(2030, 1, 12))

    def test_a_wrong_call_is_refused(self) -> None:
        cases = {
            "an unknown option": (["--force"], "--force"),
            "a shortened option": (["--writ"], "--writ"),
            "only the pricing page": (["--pricing-page", "a", "--read-on", "2030-01-12"], "belong together"),
            "only the models page": (["--models-page", "a", "--read-on", "2030-01-12"], "belong together"),
            "files without their day": (["--pricing-page", "a", "--models-page", "b"], "belong together"),
            "a day without files": (["--read-on", "2030-01-12"], "belong together"),
            "files from tomorrow": (
                ["--pricing-page", "a", "--models-page", "b", "--read-on", "2030-01-21"],
                "in the future",
            ),
            "a day in another form": (["--changed-on", "claude-a=20300112"], "20300112"),
            "a day that does not exist": (["--changed-on", "claude-a=2030-02-30"], "2030-02-30"),
            "a day without a model": (["--changed-on", "2030-01-12"], "2030-01-12"),
            "a day with an empty model": (["--changed-on", "=2030-01-12"], "2030-01-12"),
            "two days for one model": (
                ["--changed-on", "claude-a=2030-01-12", "--changed-on", "claude-a=2030-01-13"],
                "claude-a",
            ),
            "an ID with a date": (["--model-id", "Ode 1=claude-ode-1-20300101"], "without a date at its end"),
            "an ID in another form": (["--model-id", "Ode 1=Ode 1"], "Ode 1"),
            "an ID with a line break": (["--model-id", "Ode 1=claude-ode-1\n"], "claude-ode-1"),
            "two IDs for one model": (["--model-id", "Ode 1=claude-a", "--model-id", "Ode 1=claude-b"], "Ode 1"),
        }
        for name, (arguments, message) in cases.items():
            with self.subTest(name):
                errors = io.StringIO()

                with contextlib.redirect_stderr(errors), self.assertRaises(SystemExit) as stop:
                    run(arguments, self._workplace(NoPages()))

                self.assertEqual(stop.exception.code, 2)
                self.assertIn(message, errors.getvalue().splitlines()[-1])

    def _run(self, *arguments: str, pages: PageSource | None = None) -> Result:
        output, errors = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(errors):
            exit_code: int = run(list(arguments), self._workplace(pages or FakePages()))

        return Result(exit_code, output.getvalue(), errors.getvalue())

    def _workplace(self, pages: PageSource) -> Workplace:
        return Workplace(self.catalog, pages, TODAY)

    def _catalog(self) -> Catalog:
        return read_catalog(self.catalog.read_text(encoding="utf-8"))


def _up_to_date_catalog(folder: Path) -> str:
    """Let the script itself fill an empty catalog, so that the tests do not repeat the prices of the made-up pages."""
    path = folder / "empty.json"
    path.write_text(catalog_text(Catalog(PRICING_ADDRESS, LAST_READ, ())), encoding="utf-8")
    with contextlib.redirect_stdout(io.StringIO()):
        run(["--write", "--model-id", "Sonata 6.4=claude-sonata-6-4"], Workplace(path, FakePages(), LAST_READ))
    text: str = path.read_text(encoding="utf-8")
    path.unlink()

    return text


def _curl_that_moves_to(address: str) -> RunProgram:
    def run(command: list[str], **_options: object) -> subprocess.CompletedProcess[bytes]:
        return subprocess.CompletedProcess(command, 0, stdout=f"Moved\n307\ntext/html\n{address}".encode(), stderr=b"")

    return run


def _curl_that_fails_with(words: str) -> RunProgram:
    def run(command: list[str], **_options: object) -> subprocess.CompletedProcess[bytes]:
        raise subprocess.CalledProcessError(6, command, stderr=words.encode())

    return run


def _pages_with_a_lower_price() -> FakePages:
    pricing_page: str = changed(PRICING_PAGE, SONATA_PRICE, LOWER_SONATA_PRICE)
    pricing_page = changed(pricing_page, "$18 USD / MTok | $90 USD", "$12 USD / MTok | $60 USD")
    pricing_page = changed(pricing_page, "$3 / MTok | $15 / MTok", "$2 / MTok | $10 / MTok")

    models_page: str = changed(MODELS_PAGE, "$6 / MTok | $30 / MTok", "$4 / MTok | $20 / MTok")
    models_page = changed(models_page, "$6 / input MTok, $30 / output", "$4 / input MTok, $20 / output")

    return FakePages(pricing_page, models_page)
