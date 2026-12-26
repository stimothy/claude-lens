"""Puts the tools that check the Python scripts into scripts/.venv. Any Python from 3.9 on can run this file."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from typing import Callable

# The one place that says which Python the checks use: the first of these commands that is new enough for the tools.
PYTHON_COMMANDS = ("python3", "python3.11", "python3.12", "python3.13", "python3.14", "python3.15")
"""The commands that are tried, in this order. None of them is ever installed."""

OLDEST_VERSION = (3, 11)
"""The oldest Python that the pinned version of coverage runs on."""

SCRIPTS = Path(__file__).resolve().parent.parent
"""The folder that holds the scripts, the list of the tools and the folder that the tools go into."""

RunProgram = Callable[..., "subprocess.CompletedProcess[str]"]
"""Runs a program as subprocess.run does."""

_PROBE_TIMEOUT_IN_SECONDS = 30


class NoSuitablePythonError(Exception):
    """This machine has no Python that the tools can run on."""


def find_python(run: RunProgram) -> str:
    """Find the first command that starts a Python that is new enough for the tools.

    Raises NoSuitablePythonError if there is none.
    """
    for command in PYTHON_COMMANDS:
        version: tuple[int, ...] | None = _version_of(command, run)
        if version is not None and version >= OLDEST_VERSION:
            return command

    oldest = ".".join(str(part) for part in OLDEST_VERSION)
    tried = ", ".join(PYTHON_COMMANDS)
    raise NoSuitablePythonError(
        f"The tools need Python {oldest} or later, and none of these commands starts one: {tried}."
    )


def install_commands(python: str, scripts: Path) -> tuple[list[str], list[str]]:
    """Give the two commands that make the folder for the tools and install the pinned tools into it."""
    folder: Path = scripts / ".venv"
    install = [str(folder / "bin" / "python"), "-m", "pip", "--disable-pip-version-check", "install"]
    only_known_files = ["--require-hashes", "--only-binary=:all:", "--requirement", str(scripts / "requirements.txt")]

    return [python, "-m", "venv", "--clear", str(folder)], install + only_known_files


def _version_of(command: str, run: RunProgram) -> tuple[int, ...] | None:
    question = "import sys; print(*sys.version_info[:2])"
    try:
        answer: subprocess.CompletedProcess[str] = run(
            [command, "-c", question], check=True, capture_output=True, text=True, timeout=_PROBE_TIMEOUT_IN_SECONDS
        )
    except (OSError, subprocess.SubprocessError):
        # A command that is missing or does not work is no suitable Python, and the next one is tried.
        return None

    return tuple(int(part) for part in answer.stdout.split())


if __name__ == "__main__":
    try:
        chosen: str = find_python(subprocess.run)
    except NoSuitablePythonError as error:
        sys.exit(f"error: {error}")
    for step in install_commands(chosen, SCRIPTS):
        subprocess.run(step, check=True)
