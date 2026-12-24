"""Where the two pages come from: Claude's documentation, or files that somebody downloaded."""

from __future__ import annotations

import subprocess
from collections.abc import Mapping
from pathlib import Path
from typing import Callable, Protocol

PRICING_ADDRESS = "https://platform.claude.com/docs/en/about-claude/pricing.md"
"""The page with the prices, which the catalog names as its source."""

MODELS_ADDRESS = "https://platform.claude.com/docs/en/models/overview.md"
"""The page with the IDs and the context windows."""

RunProgram = Callable[..., "subprocess.CompletedProcess[bytes]"]
"""Runs a program as subprocess.run does."""

_TIME_LIMIT_IN_SECONDS = 30
# curl adds these after the page, each on a line of its own.
_ABOUT_THE_ANSWER = r"\n%{http_code}\n%{content_type}\n%{redirect_url}"


class PageUnavailableError(Exception):
    """A page could not be fetched or read, or something else came in its place."""


class PageSource(Protocol):
    """Gives the text of a page by its address."""

    def read(self, address: str) -> str:
        """Give the text of the page. Raises PageUnavailableError if there is none."""
        ...


class CurlPages:
    """Fetches the pages with curl, under its own name. It sends nothing but the request and follows no redirect."""

    def __init__(self, run: RunProgram) -> None:
        """Take what starts a program."""
        self._run = run

    def read(self, address: str) -> str:
        """Fetch the page. Raises PageUnavailableError if curl is missing or fails, or if the answer is not the page."""
        # The first option leaves out the user's own settings of curl, which could add something to the request.
        command = ["curl", "--disable", "--silent", "--show-error", "--proto", "=https"]
        command += ["--max-time", str(_TIME_LIMIT_IN_SECONDS), "--write-out", _ABOUT_THE_ANSWER, address]
        try:
            answer: subprocess.CompletedProcess[bytes] = self._run(
                command, check=True, capture_output=True, timeout=2 * _TIME_LIMIT_IN_SECONDS
            )
        except FileNotFoundError as error:
            raise PageUnavailableError("curl is not installed. Download the pages and name their files.") from error
        except subprocess.CalledProcessError as error:
            reason: str = " ".join(error.stderr.decode("utf-8", "replace").split())
            raise PageUnavailableError(f"curl could not fetch {address}: {reason}") from error
        except subprocess.TimeoutExpired as error:
            raise PageUnavailableError(f"curl could not fetch {address}: it timed out.") from error

        page, status, content_type, moved_to = answer.stdout.rsplit(b"\n", 3)
        if moved_to:
            raise PageUnavailableError(f"{address} has moved to {moved_to.decode('utf-8', 'replace')}.")
        if status != b"200" or content_type.split(b";")[0] != b"text/markdown":
            received: str = content_type.decode("utf-8", "replace")
            raise PageUnavailableError(
                f"{address} answered with status {status.decode()} and the type {received!r}, not with text/markdown."
            )

        return _decoded(page, address)


class PageFiles:
    """Reads the pages from files, and reaches nothing else."""

    def __init__(self, paths: Mapping[str, Path]) -> None:
        """Take the file of each page by the page's address."""
        self._paths = paths

    def read(self, address: str) -> str:
        """Read the file of the page. Raises PageUnavailableError if that is not possible."""
        path: Path = self._paths[address]
        try:
            content: bytes = path.read_bytes()
        except OSError as error:
            raise PageUnavailableError(f"{path} cannot be read: {error.strerror}") from error

        return _decoded(content, str(path))


def _decoded(content: bytes, place: str) -> str:
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError as error:
        raise PageUnavailableError(f"{place} is not text in UTF-8.") from error
