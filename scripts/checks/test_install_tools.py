from __future__ import annotations

import subprocess
import unittest
from pathlib import Path

from checks.install_tools import NoSuitablePythonError, RunProgram, find_python, install_commands


class FindPythonTest(unittest.TestCase):
    def test_the_first_python_that_is_new_enough_is_taken(self) -> None:
        cases: dict[str, tuple[dict[str, str | None], str]] = {
            "the only one": ({"python3": "3.12"}, "python3"),
            "the oldest that is enough": ({"python3": "3.11"}, "python3"),
            "a later major version": ({"python3": "4.0"}, "python3"),
            "the first is too old": ({"python3": "3.9", "python3.12": "3.12", "python3.13": "3.13"}, "python3.12"),
            "the first is broken": ({"python3": None, "python3.12": "3.12"}, "python3.12"),
            "there is no python3": ({"python3.14": "3.14"}, "python3.14"),
        }
        for name, (versions, expected) in cases.items():
            with self.subTest(name):
                python: str = find_python(_machine_with(versions))

                self.assertEqual(python, expected)

    def test_a_machine_without_a_python_that_is_new_enough_is_refused(self) -> None:
        machines: list[dict[str, str | None]] = [{}, {"python3": "3.9"}, {"python3": "3.10"}, {"python3": None}]
        for versions in machines:
            with self.subTest(versions), self.assertRaisesRegex(NoSuitablePythonError, "3.11"):
                find_python(_machine_with(versions))


class InstallCommandsTest(unittest.TestCase):
    def test_the_tools_go_into_a_fresh_folder_of_their_own_and_only_with_a_known_hash(self) -> None:
        make_folder, install = install_commands("python3.12", Path("somewhere"))

        self.assertEqual(make_folder, ["python3.12", "-m", "venv", "--clear", str(Path("somewhere/.venv"))])
        self.assertEqual(install[0], str(Path("somewhere/.venv/bin/python")))
        self.assertIn("--require-hashes", install)
        self.assertIn("--only-binary=:all:", install)
        self.assertEqual(install[-2:], ["--requirement", str(Path("somewhere/requirements.txt"))])


def _machine_with(versions: dict[str, str | None]) -> RunProgram:
    """Stand in for a machine that has these Pythons, where None is one that does not work."""

    def run(command: list[str], **_options: object) -> subprocess.CompletedProcess[str]:
        if command[0] not in versions:
            raise FileNotFoundError(command[0])
        version: str | None = versions[command[0]]
        if version is None:
            raise subprocess.CalledProcessError(1, command)
        return subprocess.CompletedProcess(command, 0, stdout=version.replace(".", " ") + "\n")

    return run
