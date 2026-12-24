"""Brings together what the two pages say of each model, and refuses pages that disagree."""

from __future__ import annotations

from dataclasses import dataclass

from model_prices.catalog import Price
from model_prices.pages.markdown_page import UnexpectedPageError
from model_prices.pages.models_page import ListedModel, read_models_page
from model_prices.pages.pricing_page import PricingPage, read_pricing_page


@dataclass(frozen=True)
class PublishedModel:
    """What Claude's documentation says of a model today. The ID is None where the models page gives none."""

    name: str
    id: str | None
    context_window_in_tokens: int
    price: Price


@dataclass(frozen=True)
class PublishedModels:
    """Every model of the pages in their order, and the footnotes of the prices, which only a person can judge."""

    models: tuple[PublishedModel, ...]
    footnotes: tuple[str, ...]


def read_published_models(pricing_page: str, models_page: str) -> PublishedModels:
    """Read both pages.

    Raises UnexpectedPageError if a page is not as expected, or if the two name other models or other prices.
    """
    pricing: PricingPage = read_pricing_page(pricing_page)
    listed: dict[str, ListedModel] = read_models_page(models_page)
    if pricing.prices.keys() != listed.keys():
        only_on_one: list[str] = sorted(pricing.prices.keys() ^ listed.keys())
        raise UnexpectedPageError(f"Only one of the two pages lists these models: {', '.join(only_on_one)}")

    models: list[PublishedModel] = []
    for name, price in pricing.prices.items():
        model: ListedModel = listed[name]
        output_price = price.base_input_price * price.ratios.output
        if (model.input_price, model.output_price) != (price.base_input_price, output_price):
            raise UnexpectedPageError(f"The two pages name different prices for {name}.")
        if model.costs_more_for_long_prompts != (price.large_prompt is not None):
            raise UnexpectedPageError(f"Only one of the two pages has another price for long prompts of {name}.")
        models.append(PublishedModel(name, model.id, model.context_window_in_tokens, price))

    return PublishedModels(tuple(models), pricing.footnotes)
