from __future__ import annotations

import unittest
from dataclasses import replace
from datetime import date
from decimal import Decimal

from model_prices.catalog import Catalog, CatalogModel, DatedPrice, Multipliers, Price, Ratios
from model_prices.comparison import Answers, Comparison, compare
from model_prices.pages.published_models import PublishedModel, PublishedModels

SOURCE = "https://example.com/prices.md"
LAST_READ = date(2030, 1, 10)
TODAY = date(2030, 1, 20)
OLD_PRICE = Price(
    base_input_price=Decimal("6"),
    large_prompt=None,
    ratios=Ratios(Decimal("5"), Decimal("1.25"), Decimal("2"), Decimal("0.1")),
    multipliers=Multipliers(fast_mode=Decimal("2"), us_processing=None, batch=Decimal("0.5")),
)
NEW_PRICE = replace(OLD_PRICE, base_input_price=Decimal("4"), multipliers=Multipliers(None, None, Decimal("0.5")))
SONATA = CatalogModel("claude-sonata-7", "Sonata 7", 5000, (DatedPrice(None, OLD_PRICE),))
BALLAD = CatalogModel("claude-ballad-7", "Ballad 7", 5000, (DatedPrice(None, OLD_PRICE),))
CATALOG = Catalog(SOURCE, LAST_READ, (SONATA, BALLAD))
SAME_SONATA = PublishedModel("Sonata 7", "claude-sonata-7", 5000, OLD_PRICE)
SAME_BALLAD = PublishedModel("Ballad 7", None, 5000, OLD_PRICE)
CHANGED_SONATA = replace(SAME_SONATA, price=NEW_PRICE)
NEW_BALLAD = PublishedModel("Ballad 8", "claude-ballad-8", 9000, NEW_PRICE)


class ComparisonTest(unittest.TestCase):
    def test_pages_that_say_the_same_only_move_the_day_of_the_reading(self) -> None:
        comparison: Comparison = _compare([SAME_SONATA, SAME_BALLAD])

        self.assertEqual(comparison, Comparison(replace(CATALOG, read_on=TODAY), (), (), ()))

    def test_a_price_that_changed_is_added_with_its_date_and_the_old_one_stays(self) -> None:
        for day in (LAST_READ, date(2030, 1, 15), TODAY):
            with self.subTest(day):
                comparison: Comparison = _compare(
                    [CHANGED_SONATA, SAME_BALLAD], Answers(changed_on={"claude-sonata-7": day})
                )

                prices = (DatedPrice(None, OLD_PRICE), DatedPrice(day, NEW_PRICE))
                self.assertEqual(comparison.catalog.models, (replace(SONATA, prices=prices), BALLAD))
                self.assertEqual(comparison.open_points, ())
                self.assertEqual(
                    comparison.changes,
                    (
                        f"Sonata 7: the price changes on {day}.\n"
                        "    baseInputPriceInDollarsPerMillionTokens: 6 -> 4\n"
                        "    multipliers.fastMode: 2 -> none",
                    ),
                )

    def test_a_price_can_change_on_the_day_of_the_last_reading(self) -> None:
        answers = Answers(changed_on={"claude-sonata-7": TODAY})

        comparison: Comparison = _compare([CHANGED_SONATA, SAME_BALLAD], answers, last_read_on=TODAY)

        self.assertEqual((comparison.open_points, len(comparison.changes)), ((), 1))

    def test_a_price_that_changed_without_a_day_in_the_window_is_an_open_point(self) -> None:
        cases = {
            "no day": {},
            "too early": {"claude-sonata-7": date(2030, 1, 9)},
            "too late": {"claude-sonata-7": date(2030, 1, 21)},
        }
        for name, changed_on in cases.items():
            with self.subTest(name):
                comparison: Comparison = _compare([CHANGED_SONATA, SAME_BALLAD], Answers(changed_on=changed_on))

                self.assertEqual(comparison.changes, ())
                self.assertEqual(len(comparison.open_points), 1)
                self.assertIn("--changed-on claude-sonata-7=DATE", comparison.open_points[0])
                self.assertIn("from 2030-01-10 to 2030-01-20", comparison.open_points[0])
                self.assertIn("6 -> 4", comparison.open_points[0])

    def test_a_new_price_begins_after_the_one_before_it(self) -> None:
        sonata: CatalogModel = _sonata_with_a_price_from(date(2030, 1, 15))
        cases = {date(2030, 1, 15): 1, date(2030, 1, 16): 0}
        for day, open_points in cases.items():
            with self.subTest(day):
                comparison: Comparison = _compare(
                    [CHANGED_SONATA, SAME_BALLAD], Answers(changed_on={"claude-sonata-7": day}), sonata
                )

                self.assertEqual(len(comparison.open_points), open_points)

    def test_a_price_that_changed_when_no_day_is_left_for_it_is_an_open_point(self) -> None:
        begun_today: CatalogModel = _sonata_with_a_price_from(TODAY)
        cases = {
            "the price before it began today": (
                begun_today,
                LAST_READ,
                1,
                "already holds one from 2030-01-20.*by hand",
            ),
            "the pages are too old": (SONATA, date(2030, 1, 21), 2, "older than the catalog"),
        }
        for name, (sonata, last_read_on, open_points, message) in cases.items():
            with self.subTest(name):
                comparison: Comparison = _compare(
                    [CHANGED_SONATA, SAME_BALLAD],
                    Answers(changed_on={"claude-sonata-7": TODAY}),
                    sonata,
                    last_read_on,
                )

                self.assertEqual(comparison.changes, ())
                self.assertEqual(len(comparison.open_points), open_points)
                self.assertRegex(comparison.open_points[-1], message)
                self.assertNotIn("--changed-on", comparison.open_points[-1])

    def test_the_price_of_today_is_compared_and_not_a_later_one(self) -> None:
        for day, price_of_today in {TODAY: NEW_PRICE, date(2030, 1, 21): OLD_PRICE}.items():
            with self.subTest(day):
                sonata = replace(SONATA, prices=(DatedPrice(None, OLD_PRICE), DatedPrice(day, NEW_PRICE)))

                comparison: Comparison = _compare(
                    [replace(SAME_SONATA, price=price_of_today), SAME_BALLAD], sonata=sonata
                )

                self.assertEqual((comparison.changes, comparison.open_points), ((), ()))

    def test_a_change_before_a_recorded_later_price_is_left_to_a_person(self) -> None:
        later: CatalogModel = _sonata_with_a_price_from(date(2030, 2, 1))

        comparison: Comparison = _compare(
            [CHANGED_SONATA, SAME_BALLAD], Answers(changed_on={"claude-sonata-7": TODAY}), later
        )

        self.assertEqual(comparison.changes, ())
        self.assertEqual(len(comparison.open_points), 1)
        self.assertIn("by hand", comparison.open_points[0])

    def test_a_new_model_goes_in_front_of_its_family(self) -> None:
        epic = PublishedModel("Epic 1", "claude-epic-1", 9000, NEW_PRICE)

        comparison: Comparison = _compare([SAME_SONATA, NEW_BALLAD, SAME_BALLAD, epic])

        prices = (DatedPrice(None, NEW_PRICE),)
        new_ballad = CatalogModel("claude-ballad-8", "Ballad 8", 9000, prices)
        new_epic = CatalogModel("claude-epic-1", "Epic 1", 9000, prices)
        self.assertEqual(comparison.catalog.models, (SONATA, new_ballad, BALLAD, new_epic))
        self.assertEqual(comparison.open_points, ())
        self.assertEqual(len(comparison.changes), 2)
        self.assertIn("Ballad 8 (claude-ballad-8) is new", comparison.changes[0])
        self.assertIn("contextWindowInTokens: 9000", comparison.changes[0])
        self.assertIn("ratios.cacheRead: 0.1", comparison.changes[0])

    def test_new_models_of_a_family_keep_the_order_of_the_page(self) -> None:
        newest = replace(NEW_BALLAD, name="Ballad 9", id="claude-ballad-9")
        oldest = replace(NEW_BALLAD, name="Ballad 6", id="claude-ballad-6")

        comparison: Comparison = _compare([newest, SAME_SONATA, NEW_BALLAD, SAME_BALLAD, oldest])

        names = [model.name for model in comparison.catalog.models]
        self.assertEqual(names, ["Sonata 7", "Ballad 9", "Ballad 8", "Ballad 7", "Ballad 6"])

    def test_a_new_model_without_a_listed_id_waits_for_the_person(self) -> None:
        pages = [SAME_SONATA, replace(NEW_BALLAD, id=None), SAME_BALLAD]

        waiting: Comparison = _compare(pages)
        answered: Comparison = _compare(pages, Answers(model_ids={"Ballad 8": "claude-ballad-8"}))

        self.assertEqual(waiting.catalog.models, CATALOG.models)
        self.assertEqual(len(waiting.open_points), 1)
        self.assertIn('--model-id "Ballad 8=ID"', waiting.open_points[0])
        self.assertEqual(answered.open_points, ())
        self.assertEqual(answered.catalog.models[1].id, "claude-ballad-8")

    def test_an_id_that_belongs_to_another_model_is_an_open_point(self) -> None:
        comparison: Comparison = _compare([SAME_SONATA, SAME_BALLAD, replace(NEW_BALLAD, id="claude-ballad-7")])

        self.assertEqual(comparison.catalog.models, CATALOG.models)
        self.assertEqual(len(comparison.open_points), 1)
        self.assertIn("claude-ballad-7", comparison.open_points[0])

    def test_a_listed_id_that_the_catalog_does_not_have_is_an_open_point(self) -> None:
        comparison: Comparison = _compare([replace(SAME_SONATA, id="claude-sonata-7-0"), SAME_BALLAD])

        self.assertEqual(len(comparison.open_points), 1)
        self.assertIn("claude-sonata-7-0", comparison.open_points[0])

    def test_a_context_window_is_replaced(self) -> None:
        comparison: Comparison = _compare([SAME_SONATA, replace(SAME_BALLAD, context_window_in_tokens=8000)])

        self.assertEqual(comparison.catalog.models, (SONATA, replace(BALLAD, context_window_in_tokens=8000)))
        self.assertEqual(comparison.changes, ("Ballad 7: contextWindowInTokens: 5000 -> 8000",))

    def test_a_model_that_the_pages_no_longer_list_stays_and_is_named(self) -> None:
        comparison: Comparison = _compare([SAME_SONATA])

        self.assertEqual(comparison.catalog.models, CATALOG.models)
        self.assertEqual((comparison.changes, comparison.open_points), ((), ()))
        self.assertEqual(len(comparison.notices), 1)
        self.assertIn("Ballad 7", comparison.notices[0])

    def test_an_answer_that_nothing_asked_for_is_an_open_point(self) -> None:
        cases = {
            "a price that did not change": Answers(changed_on={"claude-ballad-7": TODAY}),
            "an unknown model": Answers(changed_on={"claude-ode-1": TODAY}),
            "the ID of a known model": Answers(model_ids={"Ballad 7": "claude-ballad-7"}),
            "an ID that the page gives": Answers(model_ids={"Ballad 8": "claude-ballad-8"}),
        }
        for name, answers in cases.items():
            with self.subTest(name):
                comparison: Comparison = _compare([SAME_SONATA, SAME_BALLAD, NEW_BALLAD], answers)

                self.assertEqual(len(comparison.open_points), 1)
                self.assertIn("not needed", comparison.open_points[0])

    def test_an_answer_with_the_name_that_belongs_to_the_other_option_is_an_open_point(self) -> None:
        day_for_a_name = Answers({"claude-sonata-7": TODAY, "Ballad 8": TODAY}, {"Ballad 8": "claude-ballad-8"})
        id_for_an_id = Answers({"claude-sonata-7": TODAY}, {"claude-sonata-7": "a", "Ballad 8": "claude-ballad-8"})
        cases = {"--changed-on.*Ballad 8": day_for_a_name, "--model-id.*claude-sonata-7": id_for_an_id}
        for message, answers in cases.items():
            with self.subTest(message):
                comparison: Comparison = _compare([CHANGED_SONATA, SAME_BALLAD, replace(NEW_BALLAD, id=None)], answers)

                self.assertEqual(len(comparison.open_points), 1)
                self.assertRegex(comparison.open_points[0], message)

    def test_pages_from_before_the_last_reading_are_an_open_point(self) -> None:
        comparison: Comparison = compare(
            replace(CATALOG, read_on=date(2030, 1, 21)),
            PublishedModels((SAME_SONATA, SAME_BALLAD), ()),
            SOURCE,
            TODAY,
            Answers(),
        )

        self.assertEqual(len(comparison.open_points), 1)
        self.assertIn("2030-01-21", comparison.open_points[0])

    def test_another_address_of_the_page_is_recorded(self) -> None:
        comparison: Comparison = compare(
            CATALOG, PublishedModels((SAME_SONATA, SAME_BALLAD), ()), "https://example.com/new.md", TODAY, Answers()
        )

        self.assertEqual(comparison.catalog.source, "https://example.com/new.md")
        self.assertEqual(comparison.changes, (f"source: {SOURCE} -> https://example.com/new.md",))


def _compare(
    models: list[PublishedModel],
    answers: Answers | None = None,
    sonata: CatalogModel = SONATA,
    last_read_on: date = LAST_READ,
) -> Comparison:
    return compare(
        Catalog(SOURCE, last_read_on, (sonata, BALLAD)),
        PublishedModels(tuple(models), ()),
        SOURCE,
        TODAY,
        answers or Answers(),
    )


def _sonata_with_a_price_from(day: date) -> CatalogModel:
    other: Price = replace(OLD_PRICE, base_input_price=Decimal("5"))

    return replace(SONATA, prices=(DatedPrice(None, OLD_PRICE), DatedPrice(day, other)))
