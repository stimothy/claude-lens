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
| Name | Price |
| --- | --- |
| Ode | $1 |
## Notes
The end."""


class SectionTest(unittest.TestCase):
    def test_a_section_reaches_to_the_next_heading_of_its_level_or_above(self) -> None:
        cases = {
            "### Rhymes": ("| Name | Price |", "| Ode | $1 |", "## Notes"),
            "## Notes": ("The end.", "The end.", "| Ode | $1 |"),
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

    def test_a_section_with_a_part_that_nobody_reads_is_refused(self) -> None:
        for heading in ("### Rhymes", "#### Rhymes"):
            with self.subTest(heading), self.assertRaisesRegex(UnexpectedPageError, "Prices.*Rhymes"):
                section_of(PAGE.replace("### Rhymes", heading), "## Prices")


class TableTest(unittest.TestCase):
    def test_the_rows_of_a_table_are_read(self) -> None:
        lines: list[str] = PAGE[: PAGE.index("### Rhymes")].split("\n")

        rows: list[list[str]] = table_in(lines, "Prices", ["Name", "Price"])

        self.assertEqual(rows, [["Ode", "$1"], ["Elegy", ""]])

    def test_a_table_can_end_with_its_section_or_at_a_line_of_spaces(self) -> None:
        for end in ([], [""], ["  ", "After the table."]):
            with self.subTest(end):
                rows: list[list[str]] = table_in(
                    ["| Name | Price |", "| --- | --- |", "| Ode | $1 |", *end], "Poems", ["Name", "Price"]
                )

                self.assertEqual(rows, [["Ode", "$1"]])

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
            "a row without a beginning": ["| Name | Price |", "| --- | --- |", "| Ode | $1 |", "Elegy | $2 |"],
            "an indented row": ["| Name | Price |", "| --- | --- |", "| Ode | $1 |", " | Elegy | $2 |"],
            "a text right below the rows": ["| Name | Price |", "| --- | --- |", "| Ode | $1 |", "Until March."],
            "a text right above the header": ["Until March:", "| Name | Price |", "| --- | --- |", "| Ode | $1 |"],
            "another table": [
                *("| Name | Price |", "| --- | --- |", "| Ode | $1 |", ""),
                *("| Name | Price from March |", "| --- | --- |", "| Ode | $2 |"),
            ],
            "another table without outer marks": [
                *("| Name | Price |", "| --- | --- |", "| Ode | $1 |", ""),
                *("Name | Price from March", "--- | ---", "Ode | $2"),
            ],
        }
        for name, lines in cases.items():
            with self.subTest(name), self.assertRaisesRegex(UnexpectedPageError, "Poems"):
                table_in(lines, "Poems", ["Name", "Price"])
