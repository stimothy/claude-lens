"""The rules for the Python scripts that no setting of ruff, mypy or coverage can hold."""

from __future__ import annotations

import ast
import io
import re
import tokenize
from pathlib import Path

_TURNS_A_CHECK_OFF = re.compile(r"\bnoqa\b|\b(ruff|fmt|yapf|isort|mypy)\s*:|\bpragma\b|\btype:\s*ignore", re.I)


def source_files(scripts: Path) -> list[Path]:
    """Give every Python file of the project in the folder of the scripts, without those of the installed tools."""
    return [path for path in sorted(scripts.rglob("*.py")) if ".venv" not in path.relative_to(scripts).parts]


def folders_that_coverage_leaves_out(scripts: Path) -> list[str]:
    """Name each folder with Python files in or below it that has no __init__.py.

    Coverage looks for files that never ran only in folders with that file, so code there could go without a test.
    """
    folders = {folder for path in source_files(scripts) for folder in path.parents if scripts in folder.parents}

    return sorted(str(folder.relative_to(scripts)) for folder in folders if not (folder / "__init__.py").is_file())


def comments_that_turn_a_check_off(text: str) -> list[str]:
    """Find each comment in a Python file that can take code out of a check, with the line it stands on."""
    tokens = tokenize.generate_tokens(io.StringIO(text).readline)
    comments = [token for token in tokens if token.type == tokenize.COMMENT]

    return [f"line {token.start[0]}: {token.string}" for token in comments if _TURNS_A_CHECK_OFF.search(token.string)]


def imports_the_test_tool(text: str) -> bool:
    """Tell whether a Python file imports unittest, which only a file that holds tests needs."""
    nodes = list(ast.walk(ast.parse(text)))
    imported = [name.name for node in nodes if isinstance(node, ast.Import) for name in node.names]
    imported += [str(node.module) for node in nodes if isinstance(node, ast.ImportFrom) and node.level == 0]

    return any(name.split(".")[0] == "unittest" for name in imported)
