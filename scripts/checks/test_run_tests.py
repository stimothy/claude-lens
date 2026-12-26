from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

RUNNER = Path(__file__).with_name("run_tests.py")
# Far longer than a run of one made-up test takes, so only a runner that hangs reaches it.
TIMEOUT_IN_SECONDS = 120

PASSES = "self.assertTrue(True)"


class RunTestsTest(unittest.TestCase):
    def test_only_a_run_in_which_every_test_ran_and_passed_succeeds(self) -> None:
        cases: dict[str, tuple[str, int, str, str]] = {
            "passes": (PASSES, 0, "OK", ""),
            "fails": ("self.fail('made up')", 1, "made up", ""),
            "is left out": ("self.skipTest('made up')", 1, "Every test has to run", ""),
            "is expected to fail": ("self.fail('made up')", 1, "Every test has to run", "@unittest.expectedFailure"),
            "is expected to fail and passes": (PASSES, 1, "FAILED", "@unittest.expectedFailure"),
        }
        for name, (body, exit_code, message, decorator) in cases.items():
            with self.subTest(name):
                result: subprocess.CompletedProcess[str] = _run_a_made_up_test(body, decorator)

                self.assertEqual(result.returncode, exit_code, result.stderr)
                self.assertIn(message, result.stderr)

    def test_a_folder_without_a_test_fails(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            result: subprocess.CompletedProcess[str] = _run_tests_in(folder)

        self.assertEqual(result.returncode, 1)
        self.assertIn("there is no test", result.stderr)

    def test_a_test_that_hangs_is_stopped_and_shows_where_it_hung(self) -> None:
        result: subprocess.CompletedProcess[str] = _run_a_made_up_test("while True: pass", limit_in_seconds="1")

        self.assertEqual(result.returncode, 1)
        self.assertIn("in test_made_up", result.stderr)


def _run_a_made_up_test(
    body: str, decorator: str = "", limit_in_seconds: str = "100"
) -> subprocess.CompletedProcess[str]:
    lines = [
        "import unittest",
        "class MadeUpTest(unittest.TestCase):",
        f"    {decorator}",
        "    def test_made_up(self):",
        f"        {body}",
    ]
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_made_up.py").write_text("\n".join(lines), encoding="utf-8")

        return _run_tests_in(folder, limit_in_seconds)


def _run_tests_in(folder: str, limit_in_seconds: str = "100") -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(RUNNER), folder, limit_in_seconds],
        capture_output=True,
        check=False,
        text=True,
        timeout=TIMEOUT_IN_SECONDS,
    )
