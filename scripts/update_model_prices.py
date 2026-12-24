#!/usr/bin/env python3
"""Compares the catalog of Claude's models and prices with Claude's documentation, and updates it on request.

Usage: python3 scripts/update_model_prices.py --help

It needs Python 3.9 or later and curl, and no installed package. docs/design/0012-updating-the-prices.md explains it.
"""

from __future__ import annotations

import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from model_prices.command_line import Workplace, run
from model_prices.pages.page_source import CurlPages

CATALOG = Path(__file__).resolve().parents[1] / "packages/server/src/pricing/catalog/claude-models.json"
"""The catalog that ships with the tool."""

if __name__ == "__main__":
    today = datetime.now(timezone.utc).date()
    sys.exit(run(sys.argv[1:], Workplace(CATALOG, CurlPages(subprocess.run), today)))
