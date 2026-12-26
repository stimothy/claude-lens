"""Reads single values from the cells of the pages: the name of a model, an amount of money and a ratio of two."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal

from model_prices.pages.markdown_page import UnexpectedPageError

MODEL_NAME = r"[A-Z][a-z]+ [0-9]+(?:\.[0-9]+)?"
"""The pattern of a model's name as the pages write it, without the word Claude in front of it."""

# The name of a platform, whose words begin with a capital letter, so that a limit such as "until March" is none.
_PLATFORM = r"[A-Z][a-z]+(?: (?:on )?[A-Z][A-Za-z]*)*(?: \([A-Za-z -]+\))?"
_PLATFORMS = rf"{_PLATFORM}(?:(?:, and|,| and) {_PLATFORM})*"
# What stands beside a name without changing its price. The text of the link says it.
_REMARK = rf"\[(?:limited availability|retired(?:, except on {_PLATFORMS})?)\]\([^()\s]+\)"
_PROMPTS = r"for prompts (?P<side>up to|over) (?P<limit>[0-9]{1,3}(?:,[0-9]{3})*) tokens"
_LABEL = re.compile(
    rf"(?:Claude (?P<name>{MODEL_NAME})|\[Claude (?P<linked>{MODEL_NAME})\]\([^()\s]+\))(?: \((?:{_REMARK}|{_PROMPTS})\))?"
)
_AMOUNT = re.compile(r"\$(?P<dollars>[0-9]+(?:\.[0-9]{1,4})?)(?: USD)? / MTok")
_SMALLEST_STEP = Decimal("0.0001")


@dataclass(frozen=True)
class PromptRange:
    """The prompts that a row holds for: those up to a number of tokens, or those over it."""

    side: str
    tokens: int


@dataclass(frozen=True)
class ModelLabel:
    """What a row names: a model, without the word Claude, and the prompts that the row holds for if it says so."""

    name: str
    prompts: PromptRange | None


def read_model_label(text: str) -> ModelLabel:
    """Read which model a row is about.

    Raises UnexpectedPageError if anything stands beside the name that is not known, because it can limit the price.
    """
    match: re.Match[str] | None = _LABEL.fullmatch(text)
    if match is None:
        raise UnexpectedPageError(f"This is not a model as the script knows it: {text!r}")
    name: str = match["name"] or match["linked"]
    if match["limit"] is None:
        return ModelLabel(name, None)

    tokens = int(match["limit"].replace(",", ""))
    if tokens == 0:
        raise UnexpectedPageError(f"This model has a price for prompts of no length: {text!r}")

    return ModelLabel(name, PromptRange(match["side"], tokens))


def version_of(name: str) -> tuple[int, int]:
    """Give the version at the end of a model's name, so that versions can be compared."""
    major, _, minor = name.split(" ")[-1].partition(".")

    return int(major), int(minor or 0)


def read_amount(text: str) -> Decimal:
    """Read a price in dollars for a million tokens.

    Raises UnexpectedPageError if the text is not such a price or is one of nothing.
    """
    match: re.Match[str] | None = _AMOUNT.fullmatch(text)
    if match is None or Decimal(match["dollars"]) == 0:
        raise UnexpectedPageError(f"This is not an amount for a million tokens: {text!r}")

    return Decimal(match["dollars"])


def exact_ratio(amount: Decimal, base: Decimal, place: str) -> Decimal:
    """Divide two prices. The place is what an error calls them.

    Raises UnexpectedPageError if the result needs more than four decimals, because rounding it would change the price.
    """
    ratio: Decimal = (amount / base).quantize(_SMALLEST_STEP)
    if ratio * base != amount:
        raise UnexpectedPageError(f"{place}: {amount} is no exact multiple of the base price {base}.")

    return ratio
