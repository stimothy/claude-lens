"""The catalog of models and prices: what it holds, and how its file is read and written.

The rules of the file belong to the server, which checks them in parse-model-catalog.ts. This module refuses only what
the script could not work with or would lose, and figures of Claude Code that the server would refuse.
"""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import NoReturn


class InvalidCatalogError(Exception):
    """The file of the catalog holds something that the script does not understand."""


@dataclass(frozen=True)
class LargePromptPrice:
    """The other base price that a model charges for the whole call once its prompt is long."""

    above_prompt_tokens: int
    base_input_price: Decimal


@dataclass(frozen=True)
class Ratios:
    """What a token of each kind costs relative to one of uncached input."""

    output: Decimal
    five_minute_cache_write: Decimal
    one_hour_cache_write: Decimal
    cache_read: Decimal


@dataclass(frozen=True)
class Multipliers:
    """What the base price is multiplied by for a way of running a call, or None for a way that is not offered."""

    fast_mode: Decimal | None
    us_processing: Decimal | None
    batch: Decimal | None


@dataclass(frozen=True)
class Price:
    """Everything that decides what a model charges at one time. The base price is in dollars for a million tokens."""

    base_input_price: Decimal
    large_prompt: LargePromptPrice | None
    ratios: Ratios
    multipliers: Multipliers


@dataclass(frozen=True)
class DatedPrice:
    """A price with the day it starts to apply, or None for the first price of a model."""

    applies_from: date | None
    price: Price


@dataclass(frozen=True)
class ClaudeCodeFigures:
    """How Claude Code runs a model by default. The script only keeps this, because its pages say nothing of it.

    Without its suffix, a model can have less context than its own window. This is None when it has all of it anyway.
    """

    read_on: date
    default_auto_compact_window_in_tokens: int
    context_window_without_suffix_in_tokens: int | None


@dataclass(frozen=True)
class CatalogModel:
    """A model with all its known prices, from the oldest to the newest. There is always at least one.

    What Claude Code does with it is None when that is not known, as for a model that the script has just added.
    """

    id: str
    name: str
    context_window_in_tokens: int
    prices: tuple[DatedPrice, ...]
    claude_code: ClaudeCodeFigures | None = None


@dataclass(frozen=True)
class Catalog:
    """Claude's models, the page that their prices come from and the day it was last read."""

    source: str
    read_on: date
    models: tuple[CatalogModel, ...]


def read_catalog(text: str) -> Catalog:
    """Read the content of the file.

    Raises InvalidCatalogError if something in it is missing, unknown or of the wrong type, or if writing the catalog
    again would change the file in another place than the one that changed.
    """
    try:
        content: object = json.loads(text, parse_float=Decimal, parse_int=Decimal, parse_constant=_refuse_constant)
    except ValueError as error:
        raise InvalidCatalogError(f"The catalog is not valid JSON: {error}") from error

    catalog: Catalog = _catalog(content)
    if catalog_text(catalog) != text:
        raise InvalidCatalogError(
            "The catalog names a property twice or does not have the layout of JSON.stringify with two spaces."
        )

    return catalog


def catalog_text(catalog: Catalog) -> str:
    """Give the content of the file as JSON.stringify writes it, with two spaces and a line break at the end."""
    content = {
        "source": catalog.source,
        "readOn": catalog.read_on.isoformat(),
        "models": [
            {
                "id": model.id,
                "name": model.name,
                "contextWindowInTokens": model.context_window_in_tokens,
                **_claude_code_content(model.claude_code),
                "prices": [
                    {
                        "appliesFrom": dated.applies_from and dated.applies_from.isoformat(),
                        **_price_content(dated.price),
                    }
                    for dated in model.prices
                ],
            }
            for model in catalog.models
        ],
    }

    return json.dumps(content, indent=2, ensure_ascii=False, default=_json_number) + "\n"


def price_figures(price: Price) -> dict[str, str]:
    """Give every figure of a price under the name that it has in the file, such as ratios.cacheRead."""
    figures: dict[str, str] = {}
    for name, value in _price_content(price).items():
        if isinstance(value, dict):
            figures.update({f"{name}.{part}": str(_json_number(figure)) for part, figure in value.items()})
        else:
            figures[name] = str(_json_number(value))

    return figures


def read_day(text: str) -> date:
    """Read a day such as 2030-01-31, and no other form of a date.

    Raises ValueError if the text is not such a day.
    """
    if re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", text) is None:
        raise ValueError(f"{text!r} is not a day such as 2030-01-31.")

    return date.fromisoformat(text)


def _refuse_constant(name: str) -> NoReturn:
    raise ValueError(f"{name} is no number of JSON.")


def _claude_code_content(figures: ClaudeCodeFigures | None) -> dict[str, dict[str, str | int]]:
    if figures is None:
        return {}
    content: dict[str, str | int] = {
        "readOn": figures.read_on.isoformat(),
        "defaultAutoCompactWindowInTokens": figures.default_auto_compact_window_in_tokens,
    }
    if figures.context_window_without_suffix_in_tokens is not None:
        content["contextWindowWithoutSuffixInTokens"] = figures.context_window_without_suffix_in_tokens

    return {"claudeCode": content}


def _price_content(price: Price) -> dict[str, Decimal | dict[str, Decimal]]:
    content: dict[str, Decimal | dict[str, Decimal]] = {
        "baseInputPriceInDollarsPerMillionTokens": price.base_input_price
    }
    if price.large_prompt is not None:
        content["largePrompt"] = {
            "abovePromptTokens": Decimal(price.large_prompt.above_prompt_tokens),
            "baseInputPriceInDollarsPerMillionTokens": price.large_prompt.base_input_price,
        }
    content["ratios"] = {
        "output": price.ratios.output,
        "fiveMinuteCacheWrite": price.ratios.five_minute_cache_write,
        "oneHourCacheWrite": price.ratios.one_hour_cache_write,
        "cacheRead": price.ratios.cache_read,
    }
    multipliers = {
        "fastMode": price.multipliers.fast_mode,
        "usProcessing": price.multipliers.us_processing,
        "batch": price.multipliers.batch,
    }
    content["multipliers"] = {name: value for name, value in multipliers.items() if value is not None}

    return content


def _json_number(value: Decimal) -> int | float:
    return int(value) if value == value.to_integral_value() else float(value)


def _catalog(content: object) -> Catalog:
    properties = _properties(content, "The catalog", {"source", "readOn", "models"})
    models = tuple(
        _model(model, f"models[{index}]") for index, model in enumerate(_items(properties["models"], "models"))
    )
    for values in ([model.id for model in models], [model.name for model in models]):
        for value in values:
            if values.count(value) > 1:
                raise InvalidCatalogError(f"The catalog lists {value} more than once.")

    return Catalog(_text(properties["source"], "source"), _day(properties["readOn"], "readOn"), models)


def _model(content: object, place: str) -> CatalogModel:
    properties = _properties(content, place, {"id", "name", "contextWindowInTokens", "prices"}, {"claudeCode"})
    prices = tuple(
        _dated_price(price, f"{place}.prices[{index}]")
        for index, price in enumerate(_items(properties["prices"], f"{place}.prices"))
    )
    if not _are_in_order([dated.applies_from for dated in prices]):
        raise InvalidCatalogError(f"The prices of {place} are missing or not in order.")

    window: int = _whole_number(properties["contextWindowInTokens"], f"{place}.contextWindowInTokens")

    return CatalogModel(
        id=_text(properties["id"], f"{place}.id"),
        name=_text(properties["name"], f"{place}.name"),
        context_window_in_tokens=window,
        prices=prices,
        claude_code=_claude_code(properties["claudeCode"], f"{place}.claudeCode", window)
        if "claudeCode" in properties
        else None,
    )


def _claude_code(content: object, place: str, context_window_in_tokens: int) -> ClaudeCodeFigures:
    default, without_suffix = "defaultAutoCompactWindowInTokens", "contextWindowWithoutSuffixInTokens"
    properties = _properties(content, place, {"readOn", default}, {without_suffix})
    figures = ClaudeCodeFigures(
        read_on=_day(properties["readOn"], f"{place}.readOn"),
        default_auto_compact_window_in_tokens=_token_count(properties[default], f"{place}.{default}"),
        context_window_without_suffix_in_tokens=_token_count(properties[without_suffix], f"{place}.{without_suffix}")
        if without_suffix in properties
        else None,
    )
    used_window: int = figures.context_window_without_suffix_in_tokens or context_window_in_tokens
    if not figures.default_auto_compact_window_in_tokens <= used_window <= context_window_in_tokens:
        raise InvalidCatalogError(f"{place} has a larger window than the context window that it has to fit in.")

    return figures


def _are_in_order(days: list[date | None]) -> bool:
    later = [day for day in days[1:] if day is not None]

    return days[:1] == [None] and len(later) == len(days) - 1 and later == sorted(set(later))


def _dated_price(content: object, place: str) -> DatedPrice:
    base = "baseInputPriceInDollarsPerMillionTokens"
    properties = _properties(content, place, {"appliesFrom", base, "ratios", "multipliers"}, {"largePrompt"})
    applies_from: object = properties["appliesFrom"]

    return DatedPrice(
        applies_from=None if applies_from is None else _day(applies_from, f"{place}.appliesFrom"),
        price=Price(
            base_input_price=_number(properties[base], f"{place}.{base}"),
            large_prompt=_large_prompt(properties["largePrompt"], f"{place}.largePrompt")
            if "largePrompt" in properties
            else None,
            ratios=_ratios(properties["ratios"], f"{place}.ratios"),
            multipliers=_multipliers(properties["multipliers"], f"{place}.multipliers"),
        ),
    )


def _large_prompt(content: object, place: str) -> LargePromptPrice:
    base = "baseInputPriceInDollarsPerMillionTokens"
    properties = _properties(content, place, {"abovePromptTokens", base})

    return LargePromptPrice(
        above_prompt_tokens=_whole_number(properties["abovePromptTokens"], f"{place}.abovePromptTokens"),
        base_input_price=_number(properties[base], f"{place}.{base}"),
    )


def _ratios(content: object, place: str) -> Ratios:
    names = ("output", "fiveMinuteCacheWrite", "oneHourCacheWrite", "cacheRead")
    properties = _properties(content, place, set(names))

    return Ratios(*(_number(properties[name], f"{place}.{name}") for name in names))


def _multipliers(content: object, place: str) -> Multipliers:
    names = ("fastMode", "usProcessing", "batch")
    properties = _properties(content, place, set(), set(names))

    return Multipliers(
        *(_number(properties[name], f"{place}.{name}") if name in properties else None for name in names)
    )


def _properties(
    content: object, place: str, required: set[str], optional: frozenset[str] | set[str] = frozenset()
) -> Mapping[str, object]:
    if not isinstance(content, dict):
        raise InvalidCatalogError(f"{place} is not an object.")
    missing = sorted(required - content.keys())
    unknown = sorted(content.keys() - required - optional)
    if missing or unknown:
        raise InvalidCatalogError(f"{place} lacks the properties {missing} or has the unknown properties {unknown}.")

    return content


def _items(content: object, place: str) -> list[object]:
    if not isinstance(content, list):
        raise InvalidCatalogError(f"{place} is not a list.")

    return content


def _text(content: object, place: str) -> str:
    if not isinstance(content, str):
        raise InvalidCatalogError(f"{place} is not a text.")

    return content


def _number(content: object, place: str) -> Decimal:
    if not isinstance(content, Decimal):
        raise InvalidCatalogError(f"{place} is not a number.")

    return content


def _whole_number(content: object, place: str) -> int:
    number: Decimal = _number(content, place)
    if number != number.to_integral_value():
        raise InvalidCatalogError(f"{place} is not a whole number.")

    return int(number)


def _token_count(content: object, place: str) -> int:
    count: int = _whole_number(content, place)
    if count <= 0:
        raise InvalidCatalogError(f"{place} is not above zero.")

    return count


def _day(content: object, place: str) -> date:
    try:
        return read_day(_text(content, place))
    except ValueError as error:
        raise InvalidCatalogError(f"{place} is not a day: {error}") from error
