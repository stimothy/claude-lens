from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from checks.source_rules import (
    comments_that_turn_a_check_off,
    folders_that_coverage_leaves_out,
    imports_the_test_tool,
    source_files,
)

SCRIPTS = Path(__file__).resolve().parent.parent
SOURCE_FILES = source_files(SCRIPTS)


class SourceRulesTest(unittest.TestCase):
    def test_a_comment_that_turns_a_check_off_is_found(self) -> None:
        comments = [
            "# noqa",
            "#noqa: F401",
            "# ruff: noqa",
            "# ruff: disable[F401]",
            "# flake8: noqa",
            "# fmt: off",
            "# fmt:skip",
            "# yapf: disable",
            "# isort: skip",
            "# isort : off",
            "# pragma: no cover",
            "# PRAGMA NO COVER",
            "# type: ignore",
            "#type:ignore[assignment]",
            "# mypy: ignore-errors",
            "# mypy: disable-error-code=assignment",
            "# A reason first  # fmt: skip",
        ]
        for comment in comments:
            with self.subTest(comment):
                found: list[str] = comments_that_turn_a_check_off(f"first = 1\nsecond = 2  {comment}\n")

                self.assertEqual(found, [f"line 2: {comment}"])

    def test_other_comments_and_texts_are_left_alone(self) -> None:
        text = 'text = "# noqa"  # The format: ruff, isort and mypy type it.\n'

        found: list[str] = comments_that_turn_a_check_off(text)

        self.assertEqual(found, [])

    def test_an_import_of_the_test_tool_is_found(self) -> None:
        cases = {
            "import unittest": True,
            "import json, unittest.mock": True,
            "from unittest import TestCase": True,
            "from unittest.mock import Mock": True,
            "def late():\n    import unittest": True,
            "import json": False,
            "from . import unittest": False,
            "from .unittest import TestCase": False,
            "text = 'import unittest'": False,
        }
        for text, expected in cases.items():
            with self.subTest(text):
                found: bool = imports_the_test_tool(text)

                self.assertEqual(found, expected)

    def test_a_folder_that_coverage_would_not_count_is_found(self) -> None:
        with tempfile.TemporaryDirectory() as name:
            scripts = Path(name)
            files = ["top.py", "whole/__init__.py", "whole/a.py", "bare/b.py", "over/under/__init__.py", ".venv/c.py"]
            for file in files:
                (scripts / file).parent.mkdir(parents=True, exist_ok=True)
                (scripts / file).touch()

            found: list[str] = folders_that_coverage_leaves_out(scripts)

        self.assertEqual(found, ["bare", "over"])


class ScriptsTest(unittest.TestCase):
    def test_coverage_counts_every_folder(self) -> None:
        self.assertEqual(folders_that_coverage_leaves_out(SCRIPTS), [])

    def test_no_script_turns_a_check_off(self) -> None:
        found = {str(path): comments_that_turn_a_check_off(path.read_text(encoding="utf-8")) for path in SOURCE_FILES}

        self.assertEqual({path: comments for path, comments in found.items() if comments}, {})

    def test_every_test_stands_where_the_tests_are_looked_for(self) -> None:
        runner = SCRIPTS / "checks" / "run_tests.py"
        users = [path for path in SOURCE_FILES if imports_the_test_tool(path.read_text(encoding="utf-8"))]

        never_run = [str(path) for path in users if path != runner and not _is_looked_for(path)]

        self.assertEqual(never_run, [])


def _is_looked_for(path: Path) -> bool:
    folders = [folder for folder in path.parents if SCRIPTS in folder.parents]

    return path.name.startswith("test_") and all((folder / "__init__.py").is_file() for folder in folders)
