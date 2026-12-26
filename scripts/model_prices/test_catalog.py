from __future__ import annotations

import json
import unittest
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Callable

from model_prices.catalog import (
    Catalog,
    CatalogModel,
    ClaudeCodeFigures,
    DatedPrice,
    InvalidCatalogError,
    LargePromptPrice,
    Multipliers,
    Price,
    Ratios,
    catalog_text,
    price_figures,
    read_catalog,
)

SHIPPED_CATALOG = Path(__file__).resolve().parents[2] / "packages/server/src/pricing/catalog/claude-models.json"

FULL_PRICE = Price(
    base_input_price=Decimal("0.5"),
    large_prompt=LargePromptPrice(above_prompt_tokens=1000, base_input_price=Decimal("2")),
    ratios=Ratios(
        output=Decimal("5"),
        five_minute_cache_write=Decimal("1.25"),
        one_hour_cache_write=Decimal("2"),
        cache_read=Decimal("0.025"),
    ),
    multipliers=Multipliers(fast_mode=Decimal("2"), us_processing=Decimal("1.1"), batch=Decimal("0.5")),
)
SMALL_PRICE = Price(
    base_input_price=Decimal("3"),
    large_prompt=None,
    ratios=FULL_PRICE.ratios,
    multipliers=Multipliers(None, None, None),
)
CATALOG = Catalog(
    source="https://example.com/prices.md",
    read_on=date(2030, 1, 31),
    models=(
        CatalogModel(
            id="claude-poem-2",
            name="Poem 2",
            context_window_in_tokens=5000,
            prices=(DatedPrice(None, SMALL_PRICE), DatedPrice(date(2030, 1, 5), FULL_PRICE)),
            claude_code=ClaudeCodeFigures(
                read_on=date(2030, 1, 20),
                default_auto_compact_window_in_tokens=1500,
                context_window_without_suffix_in_tokens=2000,
            ),
        ),
        CatalogModel("claude-ode-1", "Ode 1", 4000, (DatedPrice(None, SMALL_PRICE),)),
    ),
)
CATALOG_TEXT = """{
  "source": "https://example.com/prices.md",
  "readOn": "2030-01-31",
  "models": [
    {
      "id": "claude-poem-2",
      "name": "Poem 2",
      "contextWindowInTokens": 5000,
      "claudeCode": {
        "readOn": "2030-01-20",
        "defaultAutoCompactWindowInTokens": 1500,
        "contextWindowWithoutSuffixInTokens": 2000
      },
      "prices": [
        {
          "appliesFrom": null,
          "baseInputPriceInDollarsPerMillionTokens": 3,
          "ratios": {
            "output": 5,
            "fiveMinuteCacheWrite": 1.25,
            "oneHourCacheWrite": 2,
            "cacheRead": 0.025
          },
          "multipliers": {}
        },
        {
          "appliesFrom": "2030-01-05",
          "baseInputPriceInDollarsPerMillionTokens": 0.5,
          "largePrompt": {
            "abovePromptTokens": 1000,
            "baseInputPriceInDollarsPerMillionTokens": 2
          },
          "ratios": {
            "output": 5,
            "fiveMinuteCacheWrite": 1.25,
            "oneHourCacheWrite": 2,
            "cacheRead": 0.025
          },
          "multipliers": {
            "fastMode": 2,
            "usProcessing": 1.1,
            "batch": 0.5
          }
        }
      ]
    },
    {
      "id": "claude-ode-1",
      "name": "Ode 1",
      "contextWindowInTokens": 4000,
      "prices": [
        {
          "appliesFrom": null,
          "baseInputPriceInDollarsPerMillionTokens": 3,
          "ratios": {
            "output": 5,
            "fiveMinuteCacheWrite": 1.25,
            "oneHourCacheWrite": 2,
            "cacheRead": 0.025
          },
          "multipliers": {}
        }
      ]
    }
  ]
}
"""


class CatalogTest(unittest.TestCase):
    def test_a_catalog_is_written_as_json_stringify_does(self) -> None:
        text: str = catalog_text(CATALOG)

        self.assertEqual(text, CATALOG_TEXT)

    def test_a_catalog_is_read(self) -> None:
        catalog: Catalog = read_catalog(CATALOG_TEXT)

        self.assertEqual(catalog, CATALOG)

    def test_the_catalog_that_ships_is_read_and_written_again_as_it_is(self) -> None:
        shipped: str = SHIPPED_CATALOG.read_bytes().decode("utf-8")

        written_again: str = catalog_text(read_catalog(shipped))

        self.assertEqual(written_again, shipped)

    def test_a_name_with_other_letters_is_written_as_it_is(self) -> None:
        text: str = CATALOG_TEXT.replace("Ode 1", "Öde 1")

        self.assertEqual(catalog_text(read_catalog(text)), text)

    def test_a_catalog_that_the_script_does_not_understand_in_full_is_refused(self) -> None:
        first_model = "models[0]"
        cases: dict[str, tuple[Callable[[dict[str, object]], object], str]] = {
            "a property is missing": (lambda content: content.pop("source"), "source"),
            "an unknown property": (lambda content: content.update(extra=1), "extra"),
            "an unknown property of a model": (lambda content: _model(content).update(extra=1), "extra"),
            "an unknown multiplier": (lambda content: _multipliers(content).update(slow=1), "slow"),
            "a missing ratio": (lambda content: _ratios(content).pop("output"), "output"),
            "no object": (lambda content: _price(content, 1).update(ratios=[]), "ratios"),
            "no list": (lambda content: content.update(models={}), "models"),
            "no text": (lambda content: _model(content).update(name=5), f"{first_model}.name"),
            "no number": (lambda content: _ratios(content).update(output="5"), "output"),
            "a truth value as a number": (lambda content: _ratios(content).update(output=True), "output"),
            "no whole number": (lambda content: _model(content).update(contextWindowInTokens=1.5), "Tokens"),
            "no date": (lambda content: content.update(readOn="2030-02-30"), "readOn"),
            "a date in another form": (lambda content: content.update(readOn="20300131"), "readOn"),
            "a model without a price": (lambda content: _model(content).update(prices=[]), first_model),
            "a first price with a date": (lambda content: _price(content, 0).update(appliesFrom="2029-01-01"), "order"),
            "a later price without a date": (lambda content: _price(content, 1).update(appliesFrom=None), "order"),
            "an ID that stands twice": (lambda content: _model(content).update(id="claude-ode-1"), "ode-1"),
            "a name that stands twice": (lambda content: _model(content).update(name="Ode 1"), "Ode 1"),
        }
        for name, (break_it, message) in cases.items():
            with self.subTest(name):
                content: dict[str, object] = json.loads(CATALOG_TEXT)
                break_it(content)

                with self.assertRaisesRegex(InvalidCatalogError, message.replace("[", r"\[")):
                    read_catalog(json.dumps(content, indent=2) + "\n")

    def test_figures_of_claude_code_that_the_server_would_refuse_are_refused(self) -> None:
        day, default, without_suffix = (
            "readOn",
            "defaultAutoCompactWindowInTokens",
            "contextWindowWithoutSuffixInTokens",
        )
        cases: dict[str, tuple[Callable[[dict[str, object]], object], str]] = {
            "no day": (lambda figures: figures.pop(day), day),
            "a day that does not exist": (lambda figures: figures.update({day: "2030-02-30"}), day),
            "no default window": (lambda figures: figures.pop(default), default),
            "a default window as text": (lambda figures: figures.update({default: "1500"}), default),
            "a default window with a fraction": (lambda figures: figures.update({default: 1500.5}), default),
            "a default window of zero": (lambda figures: figures.update({default: 0}), default),
            "no number for the window without the suffix": (
                lambda figures: figures.update({without_suffix: None}),
                without_suffix,
            ),
            "a negative window without the suffix": (
                lambda figures: figures.update({without_suffix: -2000}),
                without_suffix,
            ),
            "an unknown figure": (lambda figures: figures.update(extra=1), "extra"),
            "a default beyond the window without the suffix": (
                lambda figures: figures.update({default: 2001}),
                "context window",
            ),
            "a window without the suffix beyond the model's own": (
                lambda figures: figures.update({without_suffix: 5001}),
                "context window",
            ),
        }
        for name, (break_it, message) in cases.items():
            with self.subTest(name):
                content: dict[str, object] = json.loads(CATALOG_TEXT)
                break_it(_object(_model(content)["claudeCode"]))

                with self.assertRaisesRegex(InvalidCatalogError, message):
                    read_catalog(json.dumps(content, indent=2) + "\n")

    def test_claude_code_cannot_fill_more_than_the_whole_context_window_of_a_model_without_a_suffix(self) -> None:
        whole_window: str = _with_the_default_as_the_only_figure(5000)

        self.assertEqual(catalog_text(read_catalog(whole_window)), whole_window)
        with self.assertRaisesRegex(InvalidCatalogError, "context window"):
            read_catalog(_with_the_default_as_the_only_figure(5001))

    def test_prices_out_of_order_are_refused(self) -> None:
        for later in ("2030-01-05", "2030-01-04"):
            with self.subTest(later):
                content: dict[str, object] = json.loads(CATALOG_TEXT)
                prices: list[dict[str, object]] = _objects(_model(content)["prices"])
                _model(content).update(prices=[*prices, {**prices[1], "appliesFrom": later}])

                with self.assertRaisesRegex(InvalidCatalogError, "order"):
                    read_catalog(json.dumps(content, indent=2) + "\n")

    def test_a_file_that_would_change_by_being_written_again_is_refused(self) -> None:
        cases = {
            "a property that stands twice": CATALOG_TEXT.replace(
                '"name": "Ode 1"', '"name": "Ode 1",\n"name": "Ode 1"'
            ),
            "another layout": json.dumps(json.loads(CATALOG_TEXT)),
            "no line break at the end": CATALOG_TEXT.rstrip(),
        }
        for name, text in cases.items():
            with self.subTest(name), self.assertRaisesRegex(InvalidCatalogError, "layout"):
                read_catalog(text)

    def test_a_file_that_is_no_json_is_refused(self) -> None:
        for text in ("", "{", CATALOG_TEXT.replace("0.025", "NaN")):
            with self.subTest(text[:10]), self.assertRaisesRegex(InvalidCatalogError, "JSON"):
                read_catalog(text)

    def test_the_figures_of_a_price_carry_the_names_of_the_file(self) -> None:
        self.assertEqual(
            price_figures(FULL_PRICE),
            {
                "baseInputPriceInDollarsPerMillionTokens": "0.5",
                "largePrompt.abovePromptTokens": "1000",
                "largePrompt.baseInputPriceInDollarsPerMillionTokens": "2",
                "ratios.output": "5",
                "ratios.fiveMinuteCacheWrite": "1.25",
                "ratios.oneHourCacheWrite": "2",
                "ratios.cacheRead": "0.025",
                "multipliers.fastMode": "2",
                "multipliers.usProcessing": "1.1",
                "multipliers.batch": "0.5",
            },
        )


def _with_the_default_as_the_only_figure(tokens: int) -> str:
    content: dict[str, object] = json.loads(CATALOG_TEXT)
    _model(content).update(claudeCode={"readOn": "2030-01-20", "defaultAutoCompactWindowInTokens": tokens})

    return json.dumps(content, indent=2) + "\n"


def _model(content: dict[str, object]) -> dict[str, object]:
    return _objects(content["models"])[0]


def _price(content: dict[str, object], index: int) -> dict[str, object]:
    return _objects(_model(content)["prices"])[index]


def _ratios(content: dict[str, object]) -> dict[str, object]:
    return _object(_price(content, 1)["ratios"])


def _multipliers(content: dict[str, object]) -> dict[str, object]:
    return _object(_price(content, 1)["multipliers"])


def _objects(value: object) -> list[dict[str, object]]:
    if not isinstance(value, list):
        raise TypeError(f"{value!r} is not a list.")

    return [_object(item) for item in value]


def _object(value: object) -> dict[str, object]:
    if not isinstance(value, dict):
        raise TypeError(f"{value!r} is not an object.")

    return value
