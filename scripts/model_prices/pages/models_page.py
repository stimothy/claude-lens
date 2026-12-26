"""Reads the ID, the context window and the main prices of each model from the models page of Claude's documentation."""

from __future__ import annotations

import re
from dataclasses import dataclass, replace
from decimal import Decimal

from model_prices.pages.markdown_page import (
    UnexpectedPageError,
    section_without_footnotes,
    table_in,
    table_of,
)
from model_prices.pages.published_values import ModelLabel, read_amount, read_model_label

_LATEST = "## Latest models"
_ALL = "## All models"
_ALL_COLUMNS = [
    "Model",
    "Capabilities: Context window",
    "Capabilities: Max output",
    "Base tokens: Input",
    "Base tokens: Output",
]
_FEATURE = "Feature"
_ID_FEATURE = "Claude API ID"
_PRICING_FEATURE = "Pricing"
_WINDOW_FEATURE = "Context window"
# The catalog holds nothing of these. A feature that is not known stops the script, as an unknown column does.
_OTHER_FEATURES = {
    "Description",
    "Model page",
    "Comparative latency",
    "Thinking",
    "Default effort",
    "Max output",
    "Reliable knowledge cutoff",
    "Training data cutoff",
    "Retirement",
    "Claude API alias",
    "Amazon Bedrock ID",
    "Claude Models on Google Cloud (Google managed) ID",
    "Microsoft Foundry ID",
    "Claude Platform on AWS ID",
    "Claude Models on Google Cloud (Anthropic managed) ID",
}
_LINK = re.compile(r"\[(?P<text>[^\[\]]+)\]\([^()\s]+\)")
_LATEST_PRICES = re.compile(r"(?P<input>[^,]+) / input MTok, (?P<output>[^,]+) / output MTok")
_ID = re.compile(r"`(?P<id>claude(?:-[a-z0-9]+)+?)(?:-[0-9]{8})?`")
_CONTEXT_WINDOW = re.compile(r"(?P<count>[1-9][0-9]*)(?P<unit>[KM]) tokens")
_TOKENS_IN = {"K": 1_000, "M": 1_000_000}
_LOWEST = "From "


@dataclass(frozen=True)
class ListedModel:
    """What the page says of a model. It gives an ID only for the latest ones, and here it has no date at its end."""

    id: str | None
    context_window_in_tokens: int
    input_price: Decimal
    output_price: Decimal
    costs_more_for_long_prompts: bool


def read_models_page(page: str) -> dict[str, ListedModel]:
    """Read every model of the page by its name.

    Raises UnexpectedPageError if anything in it is laid out or worded in another way than expected.
    """
    models: dict[str, ListedModel] = {}
    table: list[list[str]] = table_in(section_without_footnotes(page, _ALL), _ALL, _ALL_COLUMNS)
    for model, context_window, _, input_price, output_price in table:
        name: str = _name(model, _ALL)
        if name in models:
            raise UnexpectedPageError(f"{_ALL} lists {name} twice.")
        models[name] = _listed_model(name, None, context_window, (input_price, output_price))

    latest: dict[str, ListedModel] = _latest_models(section_without_footnotes(page, _LATEST))
    for name, model_with_id in latest.items():
        if name not in models:
            raise UnexpectedPageError(f"{_LATEST} names a model that {_ALL} lacks: {name}")
        if models[name] != replace(model_with_id, id=None):
            raise UnexpectedPageError(
                f"{name} has another price or another context window in {_LATEST} than in {_ALL}."
            )

    return {**models, **latest}


def _latest_models(section: list[str]) -> dict[str, ListedModel]:
    """Read the table with a column for each model and a row for each feature."""
    (corner, *models), *rows = table_of(section, _LATEST)
    names = [_name(cell, _LATEST) for cell in models]
    features: dict[str, list[str]] = {}
    for title, *cells in rows:
        link: re.Match[str] | None = _LINK.fullmatch(title)
        feature: str = title if link is None else link["text"]
        if feature in features:
            raise UnexpectedPageError(f"{_LATEST} has two rows named {feature!r}.")
        features[feature] = cells
    unexpected = (features.keys() ^ {_ID_FEATURE, _PRICING_FEATURE, _WINDOW_FEATURE}) - _OTHER_FEATURES
    if corner != _FEATURE or unexpected:
        raise UnexpectedPageError(
            f"{_LATEST} has no table of the known features. Unknown or missing: {', '.join(sorted(unexpected))}"
        )

    ids = [_id(cell) for cell in features[_ID_FEATURE]]
    for values in (names, ids):
        for value in values:
            if values.count(value) > 1:
                raise UnexpectedPageError(f"{_LATEST} has {value} twice.")

    return {
        name: _listed_model(name, model_id, context_window, _latest_prices(pricing))
        for name, model_id, context_window, pricing in zip(
            names, ids, features[_WINDOW_FEATURE], features[_PRICING_FEATURE]
        )
    }


def _latest_prices(text: str) -> tuple[str, str]:
    match: re.Match[str] | None = _LATEST_PRICES.fullmatch(text)
    if match is None:
        raise UnexpectedPageError(f"{_LATEST} has prices in another form than expected: {text!r}")

    return f"{match['input']} / MTok", f"{match['output']} / MTok"


def _listed_model(name: str, model_id: str | None, context_window: str, prices: tuple[str, str]) -> ListedModel:
    # A model with another price for long prompts is listed with its lowest one, which the word in front of it says.
    lowest = {price.startswith(_LOWEST) for price in prices}
    if len(lowest) != 1:
        raise UnexpectedPageError(f"Only one of the two prices of {name} is called its lowest.")
    input_price, output_price = (read_amount(price.removeprefix(_LOWEST)) for price in prices)

    return ListedModel(model_id, _context_window(context_window), input_price, output_price, lowest.pop())


def _name(text: str, place: str) -> str:
    label: ModelLabel = read_model_label(text)
    if label.prompts is not None:
        raise UnexpectedPageError(f"{place} lists {label.name} for some prompts only.")

    return label.name


def _id(text: str) -> str:
    match: re.Match[str] | None = _ID.fullmatch(text)
    if match is None:
        raise UnexpectedPageError(f"This is not the ID of a model: {text!r}")

    return match["id"]


def _context_window(text: str) -> int:
    match: re.Match[str] | None = _CONTEXT_WINDOW.fullmatch(text)
    if match is None:
        raise UnexpectedPageError(f"This is not the size of a context window: {text!r}")

    return int(match["count"]) * _TOKENS_IN[match["unit"]]
