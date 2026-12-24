"""Compares the catalog with what the pages say, and works out the catalog that holds both."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from datetime import date, timedelta

from model_prices.catalog import Catalog, CatalogModel, DatedPrice, Price, price_figures
from model_prices.pages.published_models import PublishedModel, PublishedModels


@dataclass(frozen=True)
class Answers:
    """What only a person can say: the day a price changed by the ID of its model, and the ID of a model by its name."""

    changed_on: Mapping[str, date] = field(default_factory=dict)
    model_ids: Mapping[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class Comparison:
    """The updated catalog and what is to be said about it, one text for each finding.

    While there is an open point, the catalog lacks something that the pages say, so it must not be written.
    """

    catalog: Catalog
    changes: tuple[str, ...]
    open_points: tuple[str, ...]
    notices: tuple[str, ...]


@dataclass
class _Findings:
    answers: Answers
    read_on: date
    last_read_on: date
    changes: list[str] = field(default_factory=list)
    open_points: list[str] = field(default_factory=list)
    needed_days: set[str] = field(default_factory=set)
    needed_ids: set[str] = field(default_factory=set)


def compare(catalog: Catalog, published: PublishedModels, source: str, read_on: date, answers: Answers) -> Comparison:
    """Work out what the pages change in the catalog. What they do not say and nobody answered becomes an open point."""
    findings = _Findings(answers, read_on, catalog.read_on)
    if read_on < catalog.read_on:
        findings.open_points.append(f"The pages are from {read_on}, but the catalog was compared on {catalog.read_on}.")
    if source != catalog.source:
        findings.changes.append(f"source: {catalog.source} -> {source}")

    models: list[CatalogModel] = list(catalog.models)
    for position, page_model in enumerate(published.models):
        index: int | None = next((i for i, model in enumerate(models) if model.name == page_model.name), None)
        if index is None:
            newer = {model.name for model in published.models[:position]}
            _add_new_model(models, page_model, newer, findings)
        else:
            models[index] = _updated_model(models[index], page_model, findings)

    for option, given, needed in (
        ("--changed-on", answers.changed_on, findings.needed_days),
        ("--model-id", answers.model_ids, findings.needed_ids),
    ):
        findings.open_points += [
            f"The answer {option} for {name} is not needed. Leave it out, or correct its name."
            for name in given
            if name not in needed
        ]

    listed = {model.name for model in published.models}
    notices = [
        f"{model.name} is no longer on the pages. It stays in the catalog."
        for model in models
        if model.name not in listed
    ]

    return Comparison(
        catalog=replace(catalog, source=source, read_on=read_on, models=tuple(models)),
        changes=tuple(findings.changes),
        open_points=tuple(findings.open_points),
        notices=tuple(notices),
    )


def _add_new_model(
    models: list[CatalogModel], page_model: PublishedModel, newer: set[str], findings: _Findings
) -> None:
    name: str = page_model.name
    model_id: str | None = page_model.id
    if model_id is None:
        model_id = findings.answers.model_ids.get(name)
        findings.needed_ids.add(name)
    if model_id is None:
        findings.open_points.append(
            f'{name} is new, and the models page gives no ID for it. Give it with --model-id "{name}=ID".'
        )
        return
    for model in models:
        if model.id == model_id:
            findings.open_points.append(f"{name} is new, but its ID {model_id} already belongs to {model.name}.")
            return

    window: int = page_model.context_window_in_tokens
    models.insert(
        _place_of(name, models, newer), CatalogModel(model_id, name, window, (DatedPrice(None, page_model.price),))
    )
    figures = {"contextWindowInTokens": str(window), **price_figures(page_model.price)}
    findings.changes.append(
        "\n".join([f"{name} ({model_id}) is new.", *(f"    {key}: {value}" for key, value in figures.items())])
    )


def _place_of(name: str, models: list[CatalogModel], newer: set[str]) -> int:
    """Find the place in the catalog, where a family stands together in the order of the page, with the newest first."""
    family = [index for index, model in enumerate(models) if model.name.split(" ")[0] == name.split(" ")[0]]
    behind = [index + 1 for index in family if models[index].name in newer]

    # Behind the last one that is newer, or else in front of the family, or else at the end.
    return max(behind, default=min(family, default=len(models)))


def _updated_model(model: CatalogModel, page_model: PublishedModel, findings: _Findings) -> CatalogModel:
    if page_model.id not in (None, model.id):
        findings.open_points.append(
            f"{model.name} has the ID {page_model.id} on the page and {model.id} in the catalog."
        )

    window: int = page_model.context_window_in_tokens
    if window != model.context_window_in_tokens:
        findings.changes.append(f"{model.name}: contextWindowInTokens: {model.context_window_in_tokens} -> {window}")

    return replace(model, context_window_in_tokens=window, prices=_updated_prices(model, page_model.price, findings))


def _updated_prices(model: CatalogModel, published: Price, findings: _Findings) -> tuple[DatedPrice, ...]:
    started = [dated for dated in model.prices if dated.applies_from is None or dated.applies_from <= findings.read_on]
    current: DatedPrice = started[-1]
    if published == current.price:
        return model.prices

    findings.needed_days.add(model.id)
    difference: str = _difference(current.price, published)
    newest: date | None = model.prices[-1].applies_from
    if newest is not None and newest >= findings.read_on:
        findings.open_points.append(
            f"{model.name}: the price has changed, but the catalog already holds one from {newest}. "
            f"Change it by hand.{difference}"
        )
        return model.prices
    if findings.read_on < findings.last_read_on:
        findings.open_points.append(
            f"{model.name}: the pages have another price, but they are older than the catalog.{difference}"
        )
        return model.prices

    # On the day it was last read, the page still showed the old price, so the new one cannot have begun earlier.
    earliest: date = findings.last_read_on
    if current.applies_from is not None:
        earliest = max(earliest, current.applies_from + timedelta(days=1))
    day: date | None = findings.answers.changed_on.get(model.id)
    if day is None or not earliest <= day <= findings.read_on:
        findings.open_points.append(
            f"{model.name}: the price has changed. Say on which day with --changed-on {model.id}=DATE, "
            f"from {earliest} to {findings.read_on}.{difference}"
        )
        return model.prices

    findings.changes.append(f"{model.name}: the price changes on {day}.{difference}")

    return (*model.prices, DatedPrice(day, published))


def _difference(old: Price, new: Price) -> str:
    before: dict[str, str] = price_figures(old)
    after: dict[str, str] = price_figures(new)
    lines = [
        f"\n    {name}: {before.get(name, 'none')} -> {after.get(name, 'none')}"
        for name in {**before, **after}
        if before.get(name) != after.get(name)
    ]

    return "".join(lines)
