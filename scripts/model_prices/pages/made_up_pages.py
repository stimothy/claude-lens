"""Made-up pages in the shape of the two real ones, for the tests. Their models and prices exist nowhere else."""

from __future__ import annotations

PRICING_PAGE = """# Prices of poems

## Model pricing

| Model | Base input tokens | 5m cache writes | 1h cache writes | Cache hits and refreshes | Output tokens |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Claude Sonata 7.1 | $6 / MTok | $7.50 / MTok | $12 / MTok | $0.30 / MTok<sup>1</sup> | $30 / MTok |
| Claude Ballad 7 (for prompts up to 5,000 tokens) | $0.40 / MTok | $0.50 / MTok | $0.80 / MTok | $0.04 / MTok | $2 / MTok |
| Claude Ballad 7 (for prompts over 5,000 tokens) | $1 / MTok | $1.25 / MTok | $2 / MTok | $0.10 / MTok | $5 / MTok |
| Claude Sonata 6.4 ([retired](https://example.com/gone)) | $9 / MTok | $11.25 / MTok | $18 / MTok | $0.90 / MTok | $45 / MTok |

*<sup>1 A made-up remark about Sonata 7.1.</sup>*

* **MTok:** A made-up remark that is no footnote.

## Feature-specific pricing

### Data residency pricing

For Claude 6.5 and later models, specifying US-only inference through the `inference_geo` parameter incurs a 1.2x multiplier on all token pricing categories. On Claude Ballad 7, the multiplier also applies to the higher prices for prompts over 5,000 tokens.

### Fast mode pricing

| Model | Input | Output |
| ----- | ----- | ----- |
| Claude Sonata 7.1 | $18 USD / MTok | $90 USD / MTok |

### Batch processing

| Model | Batch input | Batch output |
| :---- | :---- | :---- |
| Claude Sonata 7.1 | $3 / MTok | $15 / MTok |
| Claude Ballad 7 (for prompts up to 5,000 tokens) | $0.20 / MTok | $1 / MTok |
| Claude Ballad 7 (for prompts over 5,000 tokens) | $0.50 / MTok | $2.50 / MTok |
"""

MODELS_PAGE = """# Poems

## Latest models

| Feature | Claude Sonata 7.1 | Claude Ballad 7 |
| :---- | :---- | :---- |
| Description | Long | Short |
| [Pricing](https://example.com/prices) | $6 / input MTok, $30 / output MTok | From $0.40 / input MTok, From $2 / output MTok |
| Claude API ID | `claude-sonata-7-1` | `claude-ballad-7-20300101` |
| [Context window](https://example.com/windows) | 2M tokens | 300K tokens |
| Claude API alias | `claude-sonata-7-1` | `claude-ballad-7` |

## All models

| Model | Capabilities: Context window | Capabilities: Max output | Base tokens: Input | Base tokens: Output |
| :---- | :---- | :---- | :---- | :---- |
| [Claude Sonata 7.1](https://example.com/sonata-7-1) | 2M tokens | 9K tokens | $6 / MTok | $30 / MTok |
| [Claude Ballad 7](https://example.com/ballad-7) | 300K tokens | 9K tokens | From $0.40 / MTok | From $2 / MTok |
| Claude Sonata 6.4 ([retired](https://example.com/gone)) | 300K tokens | 9K tokens | $9 / MTok | $45 / MTok |
"""


def changed(page: str, old: str, new: str) -> str:
    """Change the one place of a page that holds the old text, so that no test goes on with an unchanged page."""
    if page.count(old) != 1:
        raise ValueError(f"The page holds {old!r} {page.count(old)} times, not once.")

    return page.replace(old, new)
