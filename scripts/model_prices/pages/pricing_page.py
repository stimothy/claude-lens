"""Reads what each model charges from the pricing page of Claude's documentation."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal

from model_prices.catalog import LargePromptPrice, Multipliers, Price, Ratios
from model_prices.pages.markdown_page import (
    FOOTNOTE_SIGN,
    UnexpectedPageError,
    has_table,
    paragraphs_of,
    section_of,
    section_without_footnotes,
    table_in,
)
from model_prices.pages.published_values import (
    MODEL_NAME,
    ModelLabel,
    PromptRange,
    exact_ratio,
    read_amount,
    read_model_label,
    version_of,
)

_PRICES = "## Model pricing"
_BATCH = "### Batch processing"
_FAST_MODE = "### Fast mode pricing"
_PLACE = "### Data residency pricing"

_PRICE_COLUMNS = [
    "Model",
    "Base input tokens",
    "5m cache writes",
    "1h cache writes",
    "Cache hits and refreshes",
    "Output tokens",
]
_BATCH_COLUMNS = ["Model", "Batch input", "Batch output"]
_FAST_MODE_COLUMNS = ["Model", "Input", "Output"]

# One name, two with "and" between them, or more with commas and an "and" before the last.
_MODELS = rf"Claude {MODEL_NAME}(?:(?:(?:, Claude {MODEL_NAME})+,?)? and Claude {MODEL_NAME})?"
# The page says only in this paragraph which models charge more for processing in the United States, and how much. All
# that it can say is here, because any other word in it can be an exception or an end.
_US_PROCESSING = re.compile(
    r"For Claude (?P<generation>[0-9]+\.[0-9]+) and later models, specifying US-only inference through the "
    r"`inference_geo` parameter incurs a (?P<factor>[0-9]+(?:\.[0-9]+)?)x multiplier on all "
    r"token pricing categories(?:, including input tokens, output tokens, cache writes, and cache reads)?\."
    rf"(?: On (?P<models>{_MODELS}), the multiplier also applies to the higher prices (?P<prompts>for prompts over "
    r"[0-9,]+ tokens)(?: \(see \[Long context pricing\]\([^()\s]+\)\))?\.)?"
    r"(?: Global routing \(the default\) uses standard pricing\.)?"
)
_FACTOR = re.compile(r"([0-9]+(?:\.[0-9]+)?)x\b")
_FOOTNOTE = re.compile(r"\*<sup>(?P<text>.*)</sup>\*")
_FOOTNOTE_MARK = re.compile(r"(?<=MTok)<sup>([0-9]+)</sup>")


@dataclass(frozen=True)
class PricingPage:
    """What the page says: the price of each model by its name, and the footnotes below the table of the prices."""

    prices: dict[str, Price]
    footnotes: tuple[str, ...]


@dataclass(frozen=True)
class _Row:
    base_input_price: Decimal
    ratios: Ratios


def read_pricing_page(page: str) -> PricingPage:
    """Read the page.

    Raises UnexpectedPageError if anything in it is laid out or worded in another way than expected.
    """
    section: list[str] = section_of(page, _PRICES)
    table: list[list[str]] = table_in(section, _PRICES, _PRICE_COLUMNS)
    rows: dict[ModelLabel, _Row] = _price_rows(table)
    by_name = {name: _with_large_prompt(name, rows) for name in dict.fromkeys(label.name for label in rows)}
    batch: dict[str, Decimal] = _factors(page, _BATCH, _BATCH_COLUMNS, rows)
    fast_mode: dict[str, Decimal] = _factors(page, _FAST_MODE, _FAST_MODE_COLUMNS, rows)
    large_prompts = {name: large.above_prompt_tokens for name, (_, large) in by_name.items() if large is not None}
    first_with_place, us_processing = _us_processing(page, large_prompts)

    prices: dict[str, Price] = {}
    for name, (row, large_prompt) in by_name.items():
        multipliers = Multipliers(
            fast_mode=fast_mode.get(name),
            us_processing=us_processing if version_of(name) >= first_with_place else None,
            batch=batch.get(name),
        )
        prices[name] = Price(row.base_input_price, large_prompt, row.ratios, multipliers)

    marks = [mark for cells in table for cell in cells for mark in _FOOTNOTE_MARK.findall(cell)]

    return PricingPage(prices, _footnotes(section, marks))


def _price_rows(table: list[list[str]]) -> dict[ModelLabel, _Row]:
    rows: dict[ModelLabel, _Row] = {}
    for model, *cells in table:
        label: ModelLabel = read_model_label(model)
        if label in rows:
            raise UnexpectedPageError(f"{_PRICES} lists {label.name} twice.")
        base, five_minutes, one_hour, cache_read, output = (read_amount(_FOOTNOTE_MARK.sub("", cell)) for cell in cells)
        rows[label] = _Row(
            base_input_price=base,
            ratios=Ratios(
                output=exact_ratio(output, base, label.name),
                five_minute_cache_write=exact_ratio(five_minutes, base, label.name),
                one_hour_cache_write=exact_ratio(one_hour, base, label.name),
                cache_read=exact_ratio(cache_read, base, label.name),
            ),
        )

    return rows


def _with_large_prompt(name: str, rows: dict[ModelLabel, _Row]) -> tuple[_Row, LargePromptPrice | None]:
    labels: list[ModelLabel] = _labels_of(name, rows)
    if labels == [ModelLabel(name, None)]:
        return rows[labels[0]], None

    limit: int = max(label.prompts.tokens for label in labels if label.prompts is not None)
    short = ModelLabel(name, PromptRange("up to", limit))
    long = ModelLabel(name, PromptRange("over", limit))
    if set(labels) != {short, long} or rows[short].ratios != rows[long].ratios:
        raise UnexpectedPageError(f"{_PRICES} has prices for {name} that the catalog cannot hold as one price.")

    return rows[short], LargePromptPrice(limit, rows[long].base_input_price)


def _factors(page: str, heading: str, columns: list[str], rows: dict[ModelLabel, _Row]) -> dict[str, Decimal]:
    """Work out what the prices of each model in a table are multiplied by, relative to its normal prices."""
    found: dict[ModelLabel, Decimal] = {}
    for model, input_cell, output_cell in table_in(section_without_footnotes(page, heading), heading, columns):
        label: ModelLabel = read_model_label(model)
        if label in found or label not in rows:
            raise UnexpectedPageError(f"{heading} lists {label.name} twice or in another way than {_PRICES}.")
        base: Decimal = rows[label].base_input_price
        factor: Decimal = exact_ratio(read_amount(input_cell), base, label.name)
        if read_amount(output_cell) != factor * base * rows[label].ratios.output:
            raise UnexpectedPageError(f"{heading} changes the input and the output of {label.name} differently.")
        found[label] = factor

    factors: dict[str, Decimal] = {}
    for name in dict.fromkeys(label.name for label in found):
        of_all_prompts = {found.get(label) for label in _labels_of(name, rows)}
        if len(of_all_prompts) != 1:
            raise UnexpectedPageError(f"{heading} changes the price of {name} differently for long and short prompts.")
        factors[name] = found[_labels_of(name, found)[0]]

    return factors


def _labels_of(name: str, labels: dict[ModelLabel, _Row] | dict[ModelLabel, Decimal]) -> list[ModelLabel]:
    return [label for label in labels if label.name == name]


def _us_processing(page: str, large_prompts: dict[str, int]) -> tuple[tuple[int, int], Decimal]:
    """Read the first generation that offers the choice of the place, and the factor.

    The large prompts are the limit of each model with a price for them. Of these, the page has to
    name every model that has the choice, and no older one.
    """
    section: list[str] = section_without_footnotes(page, _PLACE)
    if has_table(section):
        raise UnexpectedPageError(f"{_PLACE} has a table, which the script does not read there.")
    paragraphs: list[str] = paragraphs_of(section)
    matches = [match for match in map(_US_PROCESSING.fullmatch, paragraphs) if match is not None]
    if len(matches) != 1 or Decimal(matches[0]["factor"]) == 0:
        raise UnexpectedPageError(f"{_PLACE} does not have the one paragraph on US-only inference that is expected.")

    match: re.Match[str] = matches[0]
    first: tuple[int, int] = version_of(match["generation"])
    names: list[str] = re.findall(MODEL_NAME, match["models"] or "")
    named = [read_model_label(f"Claude {name} ({match['prompts']})") for name in names]
    covered = {name: limit for name, limit in large_prompts.items() if version_of(name) >= first}
    priced = [ModelLabel(name, PromptRange("over", limit)) for name, limit in covered.items()]
    if len(named) != len(priced) or set(named) != set(priced):
        raise UnexpectedPageError(
            f"{_PLACE} names the long prompts of {', '.join(names) or 'no model'}, and {_PRICES} has a price for those of "
            f"{', '.join(covered) or 'no model'} from {match['generation']} on. The models and their limit have to be the same."
        )
    factor = Decimal(match["factor"])
    others = [text for paragraph in paragraphs for text in _FACTOR.findall(paragraph) if Decimal(text) != factor]
    if others:
        raise UnexpectedPageError(f"{_PLACE} names another factor than {factor}: {', '.join(others)}")

    return first, factor


def _footnotes(section: list[str], marks: list[str]) -> tuple[str, ...]:
    texts: list[str] = []
    for paragraph in paragraphs_of(section):
        match: re.Match[str] | None = _FOOTNOTE.fullmatch(paragraph)
        if match is not None:
            texts.append(match["text"])
        elif FOOTNOTE_SIGN in paragraph:
            raise UnexpectedPageError(f"{_PRICES} has a footnote with something beside it: {paragraph!r}")
    for mark in marks:
        if not any(text.startswith(f"{mark} ") for text in texts):
            raise UnexpectedPageError(f"{_PRICES} has the mark {mark} but no footnote for it.")

    return tuple(texts)
