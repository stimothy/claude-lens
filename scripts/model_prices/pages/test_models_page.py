from __future__ import annotations

import unittest
from decimal import Decimal

from model_prices.pages.made_up_pages import MODELS_PAGE, changed
from model_prices.pages.markdown_page import UnexpectedPageError
from model_prices.pages.models_page import ListedModel, read_models_page


class ModelsPageTest(unittest.TestCase):
    def test_every_model_is_read_and_an_id_loses_its_date(self) -> None:
        models: dict[str, ListedModel] = read_models_page(MODELS_PAGE)

        self.assertEqual(
            models,
            {
                "Sonata 7.1": ListedModel("claude-sonata-7-1", 2_000_000, Decimal("6"), Decimal("30")),
                "Ballad 7": ListedModel("claude-ballad-7", 300_000, Decimal("0.4"), Decimal("2")),
                "Sonata 6.4": ListedModel(None, 300_000, Decimal("9"), Decimal("45")),
            },
        )

    def test_a_page_that_says_something_else_is_refused(self) -> None:
        cases = {
            "a model that stands twice": ("[Claude Ballad 7]", "[Claude Sonata 7.1]", "Sonata 7.1"),
            "a price for some prompts": (
                "[Claude Ballad 7](https://example.com/ballad-7)",
                "Claude Ballad 7 (for prompts up to 5 tokens)",
                "Ballad 7",
            ),
            "a window in words": ("| 2M tokens", "| 2 million tokens", "context window"),
            "a window of nothing": ("| 2M tokens", "| 0M tokens", "context window"),
            "a window with something behind it": ("| 2M tokens", "| 2M tokens (beta)", "context window"),
            "a latest model that is not among all": (
                "| Feature | Claude Sonata 7.1",
                "| Feature | Claude Sonata 8",
                "Sonata 8",
            ),
            "a latest model that stands twice": (
                "| Feature | Claude Sonata 7.1",
                "| Feature | Claude Ballad 7",
                "Ballad 7",
            ),
            "an ID in another form": ("`claude-ballad-7-20300101`", "claude-ballad-7", "ID"),
            "an ID without its first mark": ("`claude-ballad-7-20300101`", "claude-ballad-7`", "ID"),
            "an ID without its last mark": ("`claude-ballad-7-20300101`", "`claude-ballad-7", "ID"),
            "an ID with something behind it": ("`claude-ballad-7-20300101`", "`claude-ballad-7` (soon)", "ID"),
            "an ID with a space in a part": ("`claude-ballad-7-20300101`", "`claude-bal lad-7`", "ID"),
            "an ID with a space": ("`claude-ballad-7-20300101`", "`claude ballad 7`", "ID"),
            "an ID of a cloud provider": ("`claude-ballad-7-20300101`", "`shelf.claude-ballad-7`", "ID"),
            "an ID for two models": ("`claude-ballad-7-20300101`", "`claude-sonata-7-1`", "claude-sonata-7-1"),
            "no row of the IDs": ("| Claude API ID", "| API ID", "Claude API ID"),
            "two rows of the IDs": ("| Claude API alias", "| Claude API ID", "Claude API ID"),
            "no table of the latest models": ("| Feature ", "| Property ", "Latest models"),
            "no section of all models": ("## All models", "## Older models", "All models"),
        }
        for name, (old, new, message) in cases.items():
            with self.subTest(name):
                page: str = changed(MODELS_PAGE, old, new)

                with self.assertRaisesRegex(UnexpectedPageError, message):
                    read_models_page(page)
