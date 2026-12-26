from __future__ import annotations

import unittest

from model_prices.pages.made_up_pages import MODELS_PAGE, PRICING_PAGE, changed
from model_prices.pages.markdown_page import UnexpectedPageError
from model_prices.pages.pricing_page import read_pricing_page
from model_prices.pages.published_models import PublishedModel, PublishedModels, read_published_models


class PublishedModelsTest(unittest.TestCase):
    def test_the_two_pages_are_brought_together(self) -> None:
        published: PublishedModels = read_published_models(PRICING_PAGE, MODELS_PAGE)

        prices = read_pricing_page(PRICING_PAGE).prices
        self.assertEqual(
            published.models,
            (
                PublishedModel("Sonata 7.1", "claude-sonata-7-1", 2_000_000, prices["Sonata 7.1"]),
                PublishedModel("Ballad 7", "claude-ballad-7", 300_000, prices["Ballad 7"]),
                PublishedModel("Sonata 6.4", None, 300_000, prices["Sonata 6.4"]),
            ),
        )
        self.assertEqual(published.footnotes, ("1 A made-up remark about Sonata 7.1.",))

    def test_pages_that_disagree_are_refused(self) -> None:
        only_there = "Claude Sonata 6.4 ([retired](https://example.com/gone)) | 300K"
        cases = {
            "another model": (only_there, only_there.replace("6.4", "6.3"), "Sonata 6.3.*Sonata 6.4"),
            "another price of the input": ("$9 / MTok", "$8 / MTok", "Sonata 6.4"),
            "another price of the output": ("$45 / MTok", "$40 / MTok", "Sonata 6.4"),
        }
        for name, (old, new, message) in cases.items():
            with self.subTest(name):
                models_page: str = changed(MODELS_PAGE, old, new)

                with self.assertRaisesRegex(UnexpectedPageError, message):
                    read_published_models(PRICING_PAGE, models_page)

    def test_a_price_for_long_prompts_that_only_one_page_has_is_refused(self) -> None:
        longer = "From $6 / MTok | From $30 / MTok"
        models_page: str = changed(MODELS_PAGE, "$6 / MTok | $30 / MTok", longer)
        models_page = changed(models_page, "$6 / input MTok, $30", "From $6 / input MTok, From $30")
        cases = {
            "only on the models page": (models_page, "Sonata 7.1"),
            "only on the pricing page": (MODELS_PAGE.replace("From ", ""), "Ballad 7"),
        }
        for name, (other_page, message) in cases.items():
            with self.subTest(name), self.assertRaisesRegex(UnexpectedPageError, f"long prompts.*{message}"):
                read_published_models(PRICING_PAGE, other_page)

    def test_a_model_that_only_one_page_has_is_refused(self) -> None:
        row: str = next(line for line in MODELS_PAGE.splitlines(keepends=True) if "Sonata 6.4" in line)
        cases = {"only on the pricing page": "", "only on the models page": row + row.replace("6.4", "6.3")}
        for name, rows in cases.items():
            with self.subTest(name):
                models_page: str = changed(MODELS_PAGE, row, rows)

                with self.assertRaisesRegex(UnexpectedPageError, "Sonata 6"):
                    read_published_models(PRICING_PAGE, models_page)
