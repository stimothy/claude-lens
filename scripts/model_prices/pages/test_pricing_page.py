from __future__ import annotations

import unittest
from collections.abc import Sequence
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
    line for line in PRICING_PAGE.splitlines(keepends=True) if "| Claude Ballad 7" in line
)
SONATA_FAST = "| Claude Sonata 7.1 | $18 USD / MTok | $90 USD / MTok |\n"
SONATA_BATCH = "| Claude Sonata 7.1 | $3 / MTok | $15 / MTok |\n"
US_SENTENCE = (
    "For Claude 6.5 and later models, specifying US-only inference through the `inference_geo` parameter incurs a "
    "1.2x multiplier on all token pricing categories"
)
LONG_PROMPTS = " On Claude Ballad 7, the multiplier also applies to the higher prices for prompts over 5,000 tokens."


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
                    changed(_page_without_long_prompts(), "For Claude 6.5", f"For Claude {generation}")
                )

                self.assertEqual(page.prices["Sonata 7.1"].multipliers.us_processing, expected)

    def test_the_factor_for_the_place_is_the_one_of_the_page(self) -> None:
        page: PricingPage = read_pricing_page(changed(PRICING_PAGE, "1.2x", "2x"))

        self.assertEqual(page.prices["Sonata 7.1"].multipliers.us_processing, Decimal("2"))

    def test_every_footnote_is_handed_on(self) -> None:
        footnote = "*<sup>1 A made-up remark about Sonata 7.1.</sup>*"
        page: PricingPage = read_pricing_page(
            changed(PRICING_PAGE, footnote, f"{footnote}\n\n*<sup>Without a mark.</sup>*\n\n*<sup>2 Unused.</sup>*")
        )

        self.assertEqual(page.footnotes, ("1 A made-up remark about Sonata 7.1.", "Without a mark.", "2 Unused."))

    def test_the_paragraph_on_the_place_can_say_more_that_is_known(self) -> None:
        tokens = ", including input tokens, output tokens, cache writes, and cache reads"
        linked: str = LONG_PROMPTS[:-1] + " (see [Long context pricing](https://example.com/long))."
        default = " Global routing (the default) uses standard pricing."
        for ending in (
            f"{tokens}.{LONG_PROMPTS}",
            f".{linked}",
            f".{LONG_PROMPTS}{default}",
            f"{tokens}.{linked}{default}",
        ):
            with self.subTest(ending):
                page: PricingPage = read_pricing_page(
                    changed(
                        PRICING_PAGE,
                        f"{US_SENTENCE}.{LONG_PROMPTS}",
                        f"{US_SENTENCE}{ending}\n\nIt is 1.2x or nothing.",
                    )
                )

                self.assertEqual(page, read_pricing_page(PRICING_PAGE))

    def test_the_sentence_on_long_prompts_can_name_several_models(self) -> None:
        cases = {
            ("Epic 8",): ("Claude Ballad 7 and Claude Epic 8", "Claude Epic 8 and Claude Ballad 7"),
            ("Epic 8", "Ode 6.5"): (
                "Claude Ballad 7, Claude Epic 8, and Claude Ode 6.5",
                "Claude Ode 6.5, Claude Ballad 7 and Claude Epic 8",
            ),
            ("Epic 8", "Ode 6.5", "Ode 7"): ("Claude Ballad 7, Claude Epic 8, Claude Ode 6.5, and Claude Ode 7",),
        }
        for others, lists in cases.items():
            for names in lists:
                with self.subTest(names):
                    page: PricingPage = read_pricing_page(_page_with_long_prompts_of(others, names))

                    factors = {page.prices[name].multipliers.us_processing for name in ("Ballad 7", *others)}
                    self.assertEqual(factors, {Decimal("1.2")})

    def test_a_model_before_the_first_generation_is_not_named_for_its_long_prompts(self) -> None:
        only_older: str = changed(PRICING_PAGE, LONG_PROMPTS, "")
        cases = {
            "beside one that is named": (_page_with_long_prompts_of(["Epic 6.4"], "Claude Ballad 7"), "Epic 6.4"),
            "without the sentence": (changed(only_older, "For Claude 6.5", "For Claude 7.1"), "Ballad 7"),
        }
        for name, (text, older) in cases.items():
            with self.subTest(name):
                page: PricingPage = read_pricing_page(text)

                self.assertIsNotNone(page.prices[older].large_prompt)
                self.assertIsNone(page.prices[older].multipliers.us_processing)

    def test_a_sentence_on_long_prompts_that_does_not_fit_the_prices_is_refused(self) -> None:
        both = "Claude Ballad 7 and Claude Epic 8"
        cases = {
            "a model before the first generation": _page_with_long_prompts_of(
                ["Epic 6.4"], "Claude Ballad 7 and Claude Epic 6.4"
            ),
            "only a model before the first generation": changed(PRICING_PAGE, "For Claude 6.5", "For Claude 7.1"),
            "a model that is left out": _page_with_long_prompts_of(["Epic 8"], "Claude Ballad 7"),
            "another model that is left out": _page_with_long_prompts_of(["Epic 8"], "Claude Epic 8"),
            "no sentence": changed(PRICING_PAGE, LONG_PROMPTS, ""),
            "a sentence where no model has such a price": _page_without_long_prompts(LONG_PROMPTS),
            "a model with one price for all prompts": _page_with_long_prompts_of(
                [], "Claude Ballad 7 and Claude Sonata 7.1"
            ),
            "a model that is not on the page": _page_with_long_prompts_of([], both),
            "a model that is named twice": _page_with_long_prompts_of([], "Claude Ballad 7 and Claude Ballad 7"),
            "a model that is named twice in place of another": _page_with_long_prompts_of(
                ["Epic 8"], "Claude Ballad 7 and Claude Ballad 7"
            ),
            "another limit": changed(PRICING_PAGE, "prices for prompts over 5,000", "prices for prompts over 6,000"),
            "a second model with another limit": _page_with_long_prompts_of(["Epic 8"], both)
            .replace("Epic 8 (for prompts up to 5,000", "Epic 8 (for prompts up to 6,000")
            .replace("Epic 8 (for prompts over 5,000", "Epic 8 (for prompts over 6,000"),
        }
        for name, page in cases.items():
            with (
                self.subTest(name),
                self.assertRaisesRegex(UnexpectedPageError, "Data residency pricing.*long prompts"),
            ):
                read_pricing_page(page)

    def test_a_list_of_models_in_another_form_is_refused(self) -> None:
        lists = [
            "Claude Ballad 7, Claude Epic 8",
            "Claude Ballad 7, and Claude Epic 8",
            "Claude Ballad 7 or Claude Epic 8",
            "Claude Ballad 7 and Epic 8",
            "Claude Ballad 7 and Claude Epic 8 and later",
            "Claude Ballad 7 and Claude Epic",
            "Claude Ballad 7 and Claude Epic 8 (until March)",
            "Claude Ballad 7, Claude Epic 8, but not Claude Sonata 7.1",
            "Claude Ballad 7 Claude Epic 8",
        ]
        for names in lists:
            with self.subTest(names), self.assertRaisesRegex(UnexpectedPageError, "US-only"):
                read_pricing_page(_page_with_long_prompts_of(["Epic 8"], names))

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
            "a text before the sentence for the place": (
                US_SENTENCE,
                f"Until March 2030 only: {US_SENTENCE}",
                "US-only",
            ),
            "a line before the sentence for the place": (US_SENTENCE, f"Until March 2030:\n{US_SENTENCE}", "US-only"),
            "an exception in the sentence for the place": (
                f"{US_SENTENCE}.",
                f"{US_SENTENCE}, except for Claude Ballad 7, which costs 1.2x.",
                "US-only",
            ),
            "some tokens only in the sentence for the place": (
                f"{US_SENTENCE}.",
                f"{US_SENTENCE}, including input tokens and output tokens.",
                "US-only",
            ),
            "a sentence behind the one for the place": (
                f"{US_SENTENCE}.",
                f"{US_SENTENCE}. From March 2030 it is more.",
                "US-only",
            ),
            "a line behind the sentence for the place": (
                f"{US_SENTENCE}.",
                f"{US_SENTENCE}.\nFrom March 2030 it is more.",
                "US-only",
            ),
            "another factor for the place": (LONG_PROMPTS, f"{LONG_PROMPTS}\n\nOn Ballad 7, it is 1.5x.", "1.5"),
            "a table for the place": (
                f"{US_SENTENCE}.",
                f"{US_SENTENCE}.\n\n| Model | Factor |\n| --- | --- |\n| Claude Ballad 7 | 2 |",
                "Data residency pricing.*table",
            ),
            "a mark at a batch price": ("$15 / MTok |", "$15 / MTok<sup>1</sup> |", "Batch processing.*footnote"),
            "a mark at a fast price": ("$90 USD / MTok", "$90 USD / MTok<sup>1</sup>", "Fast mode pricing.*footnote"),
            "a footnote below the batch prices": (
                SONATA_BATCH + SHORT_BALLAD_BATCH + LONG_BALLAD_BATCH,
                f"{SONATA_BATCH}{SHORT_BALLAD_BATCH}{LONG_BALLAD_BATCH}\n*<sup>Until March.</sup>*\n",
                "Batch processing.*footnote",
            ),
            "a footnote for the place": (
                f"{US_SENTENCE}.",
                f"{US_SENTENCE}.\n\n*<sup>Until March.</sup>*",
                "Data residency pricing.*footnote",
            ),
            "a footnote without a mark and with something behind it": (
                "* **MTok:**",
                "*<sup>Without a mark.</sup>* Until March.\n\n* **MTok:**",
                "footnote",
            ),
            "a footnote that goes on in another line": ("7.1.</sup>*", "7.1.</sup>*\nUntil March.", "footnote"),
            "a second mark at an amount": ("MTok<sup>1</sup>", "MTok<sup>1</sup><sup>1</sup>", "amount"),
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


def _page_with_long_prompts_of(others: Sequence[str], named: str) -> str:
    """Give other models the prices of Ballad 7, and name these models in the sentence on long prompts."""
    rows = "".join((SHORT_BALLAD + LONG_BALLAD).replace("Ballad 7", name) for name in others)
    page: str = changed(PRICING_PAGE, LONG_BALLAD, LONG_BALLAD + rows)

    return changed(page, "On Claude Ballad 7,", f"On {named},")


def _page_without_long_prompts(sentence: str = "") -> str:
    page: str = changed(PRICING_PAGE, LONG_PROMPTS, sentence)
    for row in (LONG_BALLAD, LONG_BALLAD_BATCH):
        page = changed(page, row, "")

    return page.replace(" (for prompts up to 5,000 tokens)", "")
