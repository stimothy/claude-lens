"""Runs the tests of the Python scripts, and fails when one is left out, turned around or hangs.

Usage: run_tests.py [FOLDER [LIMIT_IN_SECONDS]]
"""

from __future__ import annotations

import faulthandler
import sys
import unittest
from pathlib import Path

# All the tests together take a few seconds, so only a test that hangs reaches this, also on a very busy machine.
LIMIT_IN_SECONDS = 120.0
"""How long all the tests together may take."""


def run_tests(folder: str, limit_in_seconds: float) -> bool:
    """Run every test below a folder, and tell whether all of them ran and passed.

    Past the limit, the whole program ends with exit code 1 and prints the line that it hung at.
    """
    faulthandler.dump_traceback_later(limit_in_seconds, exit=True)
    tests: unittest.TestSuite = unittest.defaultTestLoader.discover(folder, top_level_dir=folder)
    result: unittest.TestResult = unittest.TextTestRunner().run(tests)

    if result.testsRun == 0:
        print("error: there is no test here.", file=sys.stderr)
        return False
    if result.skipped or result.expectedFailures:
        print("error: Every test has to run and to pass, without skipping it or expecting it to fail.", file=sys.stderr)
        return False

    return result.wasSuccessful()


if __name__ == "__main__":
    chosen_folder = sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parent.parent)
    chosen_limit = float(sys.argv[2]) if len(sys.argv) > 2 else LIMIT_IN_SECONDS
    sys.exit(0 if run_tests(chosen_folder, chosen_limit) else 1)
