"""Reads the ID, the context window and the main prices of each model from the models page of Claude's documentation."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal

from model_prices.pages.markdown_page import UnexpectedPageError, section_of, table_in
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
_ID_ROW = "Claude API ID"
_ID = re.compile(r"`(?P<id>claude(?:-[a-z0-9]+)+?)(?:-[0-9]{8})?`")
_CONTEXT_WINDOW = re.compile(r"(?P<count>[1-9][0-9]*)(?P<unit>[KM]) tokens")
_TOKENS_IN = {"K": 1_000, "M": 1_000_000}


@dataclass(frozen=True)
class ListedModel:
    """What the page says of a model. It gives an ID only for the latest ones, and here it has no date at its end."""

    id: str | None
    context_window_in_tokens: int
    input_price: Decimal
    output_price: Decimal


def read_models_page(page: str) -> dict[str, ListedModel]:
    """Read every model of the page by its name.

    Raises UnexpectedPageError if anything in it is laid out or worded in another way than expected.
    """
    ids: dict[str, str] = _latest_ids(section_of(page, _LATEST))
    models: dict[str, ListedModel] = {}
    for model, context_window, _, input_price, output_price in table_in(section_of(page, _ALL), _ALL, _ALL_COLUMNS):
        name: str = _name(model, _ALL)
        if name in models:
            raise UnexpectedPageError(f"{_ALL} lists {name} twice.")
        models[name] = ListedModel(
            id=ids.get(name),
            context_window_in_tokens=_context_window(context_window),
            # A model with another price for long prompts is listed with its lowest one, which the word says.
            input_price=read_amount(input_price.removeprefix("From ")),
            output_price=read_amount(output_price.removeprefix("From ")),
        )
    if not ids.keys() <= models.keys():
        raise UnexpectedPageError(f"{_LATEST} names a model that {_ALL} lacks: {sorted(ids.keys() - models.keys())}")

    return models


def _latest_ids(section: list[str]) -> dict[str, str]:
    headers = [line for line in section if line.startswith("| Feature |")]
    if len(headers) != 1:
        raise UnexpectedPageError(f"{_LATEST} has {len(headers)} tables of features, not one.")
    columns: list[str] = [cell.strip() for cell in headers[0].strip("|").split("|")]
    names = [_name(cell, _LATEST) for cell in columns[1:]]
    rows = [cells for feature, *cells in table_in(section, _LATEST, columns) if feature == _ID_ROW]
    if len(rows) != 1:
        raise UnexpectedPageError(f"{_LATEST} has {len(rows)} rows named {_ID_ROW!r}, not one.")

    ids = [_id(cell) for cell in rows[0]]
    for values in (names, ids):
        for value in values:
            if values.count(value) > 1:
                raise UnexpectedPageError(f"{_LATEST} has {value} twice.")

    return dict(zip(names, ids))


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
