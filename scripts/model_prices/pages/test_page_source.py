from __future__ import annotations

import subprocess
import tempfile
import unittest
from pathlib import Path

from model_prices.pages.page_source import CurlPages, PageFiles, PageUnavailableError, RunProgram

ADDRESS = "https://example.com/poems.md"
MARKDOWN = "text/markdown; charset=utf-8"


class CurlPagesTest(unittest.TestCase):
    def test_a_page_is_fetched_with_nothing_but_the_request(self) -> None:
        calls: list[tuple[list[str], dict[str, object]]] = []

        page: str = CurlPages(_curl_that_answers("# Poëms\n\nEnd\n", calls=calls)).read(ADDRESS)

        self.assertEqual(page, "# Poëms\n\nEnd\n")
        # The whole command is held: an option more could name another client, send something or follow the page to
        # another place. One less, or another text behind --write-out, could let a refusal pass as the page.
        command = [
            *("curl", "--disable", "--silent", "--show-error", "--proto", "=https", "--max-time", "30"),
            *("--write-out", r"\n%{http_code}\n%{content_type}\n%{redirect_url}", ADDRESS),
        ]
        self.assertEqual(calls, [(command, {"check": True, "capture_output": True, "timeout": 60})])

    def test_an_answer_that_is_not_the_page_is_refused(self) -> None:
        cases = {
            "a refusal": (_curl_that_answers("Refused", status="403"), "403"),
            "a page that moved": (
                _curl_that_answers("Moved", status="307", moved_to="https://example.com/new.md"),
                "https://example.com/new.md",
            ),
            "a page that moved to an address in no known encoding": (
                _curl_that_answers("Moved", moved_to="https://example.com/ë", encoding="latin-1"),
                "moved to https://example.com/",
            ),
            "a page for a browser": (_curl_that_answers("<html>", content_type="text/html"), "text/html"),
            "no type": (_curl_that_answers("# Poems", content_type=""), "text/markdown"),
            "a type that only begins alike": (
                _curl_that_answers("# Poems", content_type="text/markdownish"),
                "markdownish",
            ),
            "text in another encoding": (_curl_that_answers("Poëms", encoding="latin-1"), "UTF-8"),
        }
        for name, (run, message) in cases.items():
            with self.subTest(name), self.assertRaisesRegex(PageUnavailableError, message):
                CurlPages(run).read(ADDRESS)

    def test_a_curl_that_does_not_answer_is_reported(self) -> None:
        cases = {
            "it is missing": (FileNotFoundError("curl"), "curl is not installed"),
            "it hangs": (subprocess.TimeoutExpired("curl", 60), "timed out"),
            "it fails": (subprocess.CalledProcessError(6, "curl", stderr=b"Could not resolve host\n"), "resolve host"),
        }
        for name, (error, message) in cases.items():
            with self.subTest(name), self.assertRaisesRegex(PageUnavailableError, message):
                CurlPages(_curl_that_raises(error)).read(ADDRESS)


class PageFilesTest(unittest.TestCase):
    def test_a_page_is_read_from_its_file(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "poems.md")
            path.write_bytes("# Poëms\n".encode())

            page: str = PageFiles({ADDRESS: path}).read(ADDRESS)

        self.assertEqual(page, "# Poëms\n")

    def test_a_file_that_cannot_be_read_is_reported(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            wrong_encoding = Path(folder, "poems.md")
            wrong_encoding.write_bytes("Poëms".encode("latin-1"))

            for path in (Path(folder, "missing.md"), wrong_encoding):
                with self.subTest(path.name), self.assertRaisesRegex(PageUnavailableError, path.name):
                    PageFiles({ADDRESS: path}).read(ADDRESS)


def _curl_that_answers(
    page: str,
    status: str = "200",
    content_type: str = MARKDOWN,
    moved_to: str = "",
    encoding: str = "utf-8",
    calls: list[tuple[list[str], dict[str, object]]] | None = None,
) -> RunProgram:
    def run(command: list[str], **options: object) -> subprocess.CompletedProcess[bytes]:
        if calls is not None:
            calls.append((command, options))
        answer: str = f"{page}\n{status}\n{content_type}\n{moved_to}"

        return subprocess.CompletedProcess(command, 0, stdout=answer.encode(encoding), stderr=b"")

    return run


def _curl_that_raises(error: Exception) -> RunProgram:
    def run(_command: list[str], **_options: object) -> subprocess.CompletedProcess[bytes]:
        raise error

    return run
