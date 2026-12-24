"""The rules for the Python scripts that no setting of ruff or coverage can hold."""

from __future__ import annotations

import ast
import io
import re
import tokenize

_TURNS_A_CHECK_OFF = re.compile(r"\bnoqa\b|\b(ruff|fmt|yapf|isort)\s*:|\bpragma\b|\btype:\s*ignore", re.I)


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
