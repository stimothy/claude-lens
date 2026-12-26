from __future__ import annotations

import unittest
from decimal import Decimal

from model_prices.pages.markdown_page import UnexpectedPageError
from model_prices.pages.published_values import (
    ModelLabel,
    PromptRange,
    exact_ratio,
    read_amount,
    read_model_label,
    version_of,
)


class ModelLabelTest(unittest.TestCase):
    def test_the_name_of_a_model_is_read(self) -> None:
        cases = {
            "Claude Poem 2": ModelLabel("Poem 2", None),
            "Claude Poem 10.12": ModelLabel("Poem 10.12", None),
            "[Claude Poem 2.1](https://example.com/poem-2-1)": ModelLabel("Poem 2.1", None),
            "Claude Poem 2 ([limited availability](https://example.com/a))": ModelLabel("Poem 2", None),
            "[Claude Poem 2](https://example.com/p) ([limited availability](https://example.com/a))": ModelLabel(
                "Poem 2", None
            ),
            "Claude Poem 2 ([retired](https://example.com/a))": ModelLabel("Poem 2", None),
            "Claude Poem 2 ([retired, except on Shelf (old) and Desk](https://example.com/a))": ModelLabel(
                "Poem 2", None
            ),
            "Claude Poem 2 ([retired, except on Poems on Old Shelf (made-up), Desk, and Box](https://example.com/a))": (
                ModelLabel("Poem 2", None)
            ),
            "Claude Poem 2 (for prompts up to 1,000 tokens)": ModelLabel("Poem 2", PromptRange("up to", 1000)),
            "Claude Poem 2 (for prompts over 20,000 tokens)": ModelLabel("Poem 2", PromptRange("over", 20000)),
        }
        for text, expected in cases.items():
            with self.subTest(text):
                label: ModelLabel = read_model_label(text)

                self.assertEqual(label, expected)

    def test_a_model_with_anything_else_beside_its_name_is_refused(self) -> None:
        texts = [
            "",
            "Poem 2",
            "Claude Poem",
            "Claude Poem 2.1.3",
            "Claude Poem 2 and Claude Ode 1",
            "Claude Poem 2 (through March 31, 2030)",
            "Claude Poem 2 ([introductory price](https://example.com/a))",
            "Claude Poem 2 ([retired until March 31, 2030](https://example.com/a))",
            "Claude Poem 2 ([retired, except on Shelf until March](https://example.com/a))",
            "Claude Poem 2 ([retired, except on Shelf (for $9)](https://example.com/a))",
            "Claude Poem 2 ([limited availability](https://example.com/a) until March 31 (2030))",
            "Claude Poem 2 ([retired](https://example.com/a)) (through March 31, 2030)",
            "Claude Poem 2 ([limited availability](https://example.com/a), through March 31, 2030)",
            "Claude Poem 2 (for prompts up to 0 tokens)",
            "Claude Poem 2 (for prompts under 1,000 tokens)",
            "Claude Poem 2 (for prompts over , tokens)",
            "Claude Poem 2 (for prompts over 1,00 tokens)",
            "Claude Poem 2<sup>1</sup>",
            "Claude Poem 2\n",
            "Claude Poem \u0662",
        ]
        for text in texts:
            with self.subTest(text), self.assertRaisesRegex(UnexpectedPageError, "model"):
                read_model_label(text)

    def test_versions_are_compared_by_number(self) -> None:
        self.assertLess(version_of("Poem 4.9"), version_of("Poem 4.10"))
        self.assertLess(version_of("Poem 4.6"), version_of("Ode 5"))
        self.assertEqual(version_of("Poem 5"), version_of("Poem 5.0"))


class AmountTest(unittest.TestCase):
    def test_an_amount_for_a_million_tokens_is_read(self) -> None:
        cases = {
            "$8 / MTok": "8",
            "$12.50 / MTok": "12.5",
            "$0.0001 / MTok": "0.0001",
            "$16 USD / MTok": "16",
        }
        for text, expected in cases.items():
            with self.subTest(text):
                amount: Decimal = read_amount(text)

                self.assertEqual(amount, Decimal(expected))

    def test_any_other_text_is_refused(self) -> None:
        texts = [
            "",
            "8 / MTok",
            "$8",
            "$8 / KTok",
            "$8 EUR / MTok",
            "$0 / MTok",
            "$0.00 / MTok",
            "$-8 / MTok",
            "$.5 / MTok",
            "$8. / MTok",
            "$1,000 / MTok",
            "$0.00001 / MTok",
            "From $8 / MTok",
            "$8 / MTok from March",
            "$8 / MTok<sup>1</sup>",
            "$8 / MTok\n",
            "$\u0668 / MTok",
            "~~$8 / MTok~~ $4 / MTok",
        ]
        for text in texts:
            with self.subTest(text), self.assertRaisesRegex(UnexpectedPageError, "amount"):
                read_amount(text)


class ExactRatioTest(unittest.TestCase):
    def test_a_ratio_that_gives_the_amount_back_is_worked_out(self) -> None:
        cases = {("0.20", "8"): "0.025", ("50", "10"): "5", ("0.625", "0.50"): "1.25", ("0.0001", "1"): "0.0001"}
        for (amount, base), expected in cases.items():
            with self.subTest(amount):
                ratio: Decimal = exact_ratio(Decimal(amount), Decimal(base), "Poem 2")

                self.assertEqual(ratio, Decimal(expected))

    def test_a_ratio_that_would_have_to_be_rounded_is_refused(self) -> None:
        for amount, base in (("1", "3"), ("0.0001", "2")):
            with self.subTest(amount), self.assertRaisesRegex(UnexpectedPageError, "Poem 2"):
                exact_ratio(Decimal(amount), Decimal(base), "Poem 2")
