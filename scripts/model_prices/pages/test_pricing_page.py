from __future__ import annotations

import unittest
from dataclasses import replace
from decimal import Decimal

from model_prices.catalog import LargePromptPrice, Multipliers, Price, Ratios
from model_prices.pages.made_up_pages import PRICING_PAGE, changed
from model_prices.pages.markdown_page import UnexpectedPageError
from model_prices.pages.pricing_page import PricingPage, read_pricing_page

SONATA_RATIOS = Ratios(
    output=Decimal("5"),
    five_minute_cache_write=Decimal("1.25"),
    one_hour_cache_write=Decimal("2"),
    cache_read=Decimal("0.05"),
)
OTHER_RATIOS = replace(SONATA_RATIOS, cache_read=Decimal("0.1"))
OLD_SONATA = next(line for line in PRICING_PAGE.splitlines(keepends=True) if "Sonata 6.4" in line)
SHORT_BALLAD, LONG_BALLAD, SHORT_BALLAD_BATCH, LONG_BALLAD_BATCH = (
    line for line in PRICING_PAGE.splitlines(keepends=True) if "Ballad 7" in line
)
SONATA_FAST = "| Claude Sonata 7.1 | $18 USD / MTok | $90 USD / MTok |\n"
SONATA_BATCH = "| Claude Sonata 7.1 | $3 / MTok | $15 / MTok |\n"
US_SENTENCE = (
    "For Claude 6.5 and later models, specifying US-only inference through the `inference_geo` parameter incurs a "
    "1.2x multiplier on all token pricing categories"
)


class PricingPageTest(unittest.TestCase):
    def test_every_price_is_read_in_full(self) -> None:
        page: PricingPage = read_pricing_page(PRICING_PAGE)

        self.assertEqual(
            page.prices,
            {
                "Sonata 7.1": Price(
                    base_input_price=Decimal("6"),
                    large_prompt=None,
                    ratios=SONATA_RATIOS,
                    multipliers=Multipliers(fast_mode=Decimal("3"), us_processing=Decimal("1.2"), batch=Decimal("0.5")),
                ),
                "Ballad 7": Price(
                    base_input_price=Decimal("0.4"),
                    large_prompt=LargePromptPrice(above_prompt_tokens=5000, base_input_price=Decimal("1")),
                    ratios=OTHER_RATIOS,
                    multipliers=Multipliers(fast_mode=None, us_processing=Decimal("1.2"), batch=Decimal("0.5")),
                ),
                "Sonata 6.4": Price(
                    base_input_price=Decimal("9"),
                    large_prompt=None,
                    ratios=OTHER_RATIOS,
                    multipliers=Multipliers(fast_mode=None, us_processing=None, batch=None),
                ),
            },
        )

    def test_the_choice_of_the_place_begins_with_the_named_generation(self) -> None:
        for generation, expected in {"7.1": Decimal("1.2"), "7.2": None}.items():
            with self.subTest(generation):
                page: PricingPage = read_pricing_page(
                    changed(PRICING_PAGE, "For Claude 6.5", f"For Claude {generation}")
                )

                self.assertEqual(page.prices["Sonata 7.1"].multipliers.us_processing, expected)

    def test_the_factor_for_the_place_is_the_one_of_the_page(self) -> None:
        page: PricingPage = read_pricing_page(changed(PRICING_PAGE, "1.2x", "2x"))

        self.assertEqual(page.prices["Sonata 7.1"].multipliers.us_processing, Decimal("2"))

    def test_the_footnotes_are_handed_on_without_what_could_steer_a_terminal(self) -> None:
        page: PricingPage = read_pricing_page(changed(PRICING_PAGE, "1 A made-up", "1 A \x1b[31mmade-up"))

        self.assertEqual(page.footnotes, ("1 A ?[31mmade-up remark about Sonata 7.1.",))

    def test_a_model_whose_prices_do_not_make_one_price_is_refused(self) -> None:
        for_all_prompts = LONG_BALLAD.replace(" (for prompts over 5,000 tokens)", "")
        cases = {
            "a model that stands twice": (OLD_SONATA, OLD_SONATA * 2, "Sonata 6.4"),
            "only the long prompts": (SHORT_BALLAD, "", "Ballad 7"),
            "only the short prompts": (LONG_BALLAD, "", "Ballad 7"),
            "two limits": (LONG_BALLAD, LONG_BALLAD.replace("5,000", "6,000"), "Ballad 7"),
            "ratios that change with the prompt": (LONG_BALLAD, LONG_BALLAD.replace("$5 /", "$6 /"), "Ballad 7"),
            "a price for all prompts beside the two": (LONG_BALLAD, LONG_BALLAD + for_all_prompts, "Ballad 7"),
        }
        # Without its batch prices, nothing but the table of the prices can speak against Ballad 7.
        page_without_batch: str = changed(changed(PRICING_PAGE, SHORT_BALLAD_BATCH, ""), LONG_BALLAD_BATCH, "")
        for name, (old, new, message) in cases.items():
            with self.subTest(name):
                page: str = changed(page_without_batch, old, new)

                with self.assertRaisesRegex(UnexpectedPageError, f"Model pricing.*{message}"):
                    read_pricing_page(page)

    def test_a_page_that_says_something_else_is_refused(self) -> None:
        cases = {
            "a ratio without an end": ("$7.50 / MTok", "$7.51 / MTok", "Sonata 7.1"),
            "another discount for the output": (SONATA_BATCH, SONATA_BATCH.replace("$15", "$14"), "Sonata 7.1"),
            "another factor for fast output": (SONATA_FAST, SONATA_FAST.replace("$90", "$60"), "Sonata 7.1"),
            "another discount for long prompts": (
                LONG_BALLAD_BATCH,
                LONG_BALLAD_BATCH.replace("$0.50", "$0.60").replace("$2.50", "$3"),
                "Ballad 7",
            ),
            "a discount for short prompts only": (LONG_BALLAD_BATCH, "", "Ballad 7"),
            "a batch price that stands twice": (SONATA_BATCH, SONATA_BATCH * 2, "Sonata 7.1"),
            "a batch price of an unknown model": (SONATA_BATCH, SONATA_BATCH.replace("7.1", "8"), "Sonata 8"),
            "a fast price without the length of the prompt": (
                SONATA_FAST,
                SONATA_FAST.replace("Sonata 7.1", "Ballad 7"),
                "Ballad 7",
            ),
            "another sentence for the place": (US_SENTENCE, US_SENTENCE.replace("incurs", "may incur"), "US-only"),
            "the sentence for the place twice": (US_SENTENCE, f"{US_SENTENCE} {US_SENTENCE}", "US-only"),
            "a factor for some tokens only": ("on all token", "on all input token", "US-only"),
            "a factor of nothing": ("1.2x", "0x", "US-only"),
            "a mark without its footnote": ("*<sup>1 A", "*<sup>2 A", "footnote"),
            "a mark whose number only begins alike": ("*<sup>1 A", "*<sup>12 A", "footnote"),
            "a footnote with something behind it": ("7.1.</sup>*", "7.1.</sup>* Until March.", "footnote"),
            "no section of the prices": ("## Model pricing", "## Models", "Model pricing"),
            "no section of the batches": ("### Batch processing", "### Batches", "Batch processing"),
            "no section of the fast mode": ("### Fast mode pricing", "### Fast", "Fast mode pricing"),
            "no section of the place": ("### Data residency pricing", "### Place", "Data residency pricing"),
        }
        for name, (old, new, message) in cases.items():
            with self.subTest(name):
                page: str = changed(PRICING_PAGE, old, new)

                with self.assertRaisesRegex(UnexpectedPageError, message):
                    read_pricing_page(page)
