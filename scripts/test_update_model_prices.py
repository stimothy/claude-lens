from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from model_prices.pages.made_up_pages import MODELS_PAGE, PRICING_PAGE

SCRIPT = Path(__file__).with_name("update_model_prices.py")
SHIPPED_CATALOG = SCRIPT.parents[1] / "packages/server/src/pricing/catalog/claude-models.json"
# Far longer than the script takes with files, so only one that hangs reaches it.
TIMEOUT_IN_SECONDS = 120


class UpdateModelPricesTest(unittest.TestCase):
    def test_the_script_compares_page_files_with_the_catalog_that_ships_and_starts_no_program(self) -> None:
        before: bytes = SHIPPED_CATALOG.read_bytes()
        with tempfile.TemporaryDirectory() as folder:
            pricing_page, models_page = Path(folder, "pricing.md"), Path(folder, "models.md")
            pricing_page.write_text(PRICING_PAGE, encoding="utf-8")
            models_page.write_text(MODELS_PAGE, encoding="utf-8")
            files = ["--pricing-page", str(pricing_page), "--models-page", str(models_page)]

            # The made-up pages know none of the models that ship, so there is always a difference and an open point.
            result: subprocess.CompletedProcess[str] = subprocess.run(
                [sys.executable, str(SCRIPT), *files, "--read-on", "2026-12-24", "--write"],
                capture_output=True,
                check=False,
                cwd=folder,
                # Without a folder to look for programs in, a program that the script starts is not found.
                env={**os.environ, "PATH": ""},
                text=True,
                timeout=TIMEOUT_IN_SECONDS,
            )

        self.assertEqual((result.returncode, result.stderr), (3, ""))
        self.assertIn("Opus 5.6 is no longer on the pages", result.stdout)
        self.assertIn('--model-id "Sonata 6.4=ID"', result.stdout)
        self.assertEqual(SHIPPED_CATALOG.read_bytes(), before)
