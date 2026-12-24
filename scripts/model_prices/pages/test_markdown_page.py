from __future__ import annotations

import unittest

from model_prices.pages.markdown_page import UnexpectedPageError, section_of, table_in

PAGE = """# Poems

## Prices
Before the table.

| Name | Price |
| :---- | ----- |
| Ode |  $1  |
|Elegy||
After the table.

### Rhymes
Inside.

#### Couplets

Deep inside.
## Notes
| Name | Price |"""


class SectionTest(unittest.TestCase):
    def test_a_section_reaches_to_the_next_heading_of_its_level_or_above(self) -> None:
        cases = {
            "## Prices": ("Before the table.", "Deep inside.", "## Notes"),
            "### Rhymes": ("Inside.", "Deep inside.", "## Notes"),
            "## Notes": ("| Name | Price |", "| Name | Price |", "Inside."),
        }
        for heading, (first, last, outside) in cases.items():
            with self.subTest(heading):
                lines: list[str] = section_of(PAGE, heading)

                self.assertEqual((lines[0], lines[-1]), (first, last))
                self.assertNotIn(outside, lines)

    def test_a_heading_that_is_not_there_exactly_once_is_refused(self) -> None:
        cases = {"## Price": PAGE, "Prices": PAGE, "## Notes": PAGE + "\n## Notes"}
        for heading, page in cases.items():
            with self.subTest(heading), self.assertRaisesRegex(UnexpectedPageError, heading):
                section_of(page, heading)


class TableTest(unittest.TestCase):
    def test_the_rows_of_a_table_are_read(self) -> None:
        rows: list[list[str]] = table_in(section_of(PAGE, "## Prices"), "Prices", ["Name", "Price"])

        self.assertEqual(rows, [["Ode", "$1"], ["Elegy", ""]])

    def test_another_table_is_refused(self) -> None:
        cases = {
            "another column": ["| Name | Cost |", "| --- | --- |", "| Ode | $1 |"],
            "another order": ["| Price | Name |", "| --- | --- |", "| $1 | Ode |"],
            "one column more": ["| Name | Price | Since |", "| --- | --- | --- |", "| Ode | $1 | 2030 |"],
            "a header without a beginning": ["XName | Price |", "| --- | --- |", "| Ode | $1 |"],
            "two tables": ["| Name | Price |", "| --- | --- |", "| Ode | $1 |", ""] * 2,
            "no line below the header": ["| Name | Price |", "| Ode | $1 |", "| Elegy | $2 |"],
            "nothing below the header": ["| Name | Price |"],
            "no row": ["| Name | Price |", "| --- | --- |"],
            "a row with one cell more": ["| Name | Price |", "| --- | --- |", "| Ode | $1 | $2 |"],
            "a row with one cell less": ["| Name | Price |", "| --- | --- |", "| Ode |"],
            "a row without an end": ["| Name | Price |", "| --- | --- |", "| Ode | $1"],
        }
        for name, lines in cases.items():
            with self.subTest(name), self.assertRaisesRegex(UnexpectedPageError, "Poems"):
                table_in(lines, "Poems", ["Name", "Price"])
