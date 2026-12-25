import { Formats } from "../figures";
import { UnfoldingNotice } from "./unfolding-notice";
import { WORDING } from "./wording";
import { Excerpt } from "@claude-lens/contract";

/** What the notice needs to tell of a list. */
export interface ExcerptNoticeProps<Item> {
  /** The start of the list. */
  excerpt: Excerpt<Item>;
  /** Says what the list is about, from the number of its items and whether that is one. */
  summary: (items: string, isOne: boolean) => string;
  /** Says what one item is. */
  textOf: (item: Item) => string;
  /** Writes the numbers. */
  formats: Formats;
}

/** Says how many things are in a list of the reading, and unfolds to them. An empty list shows nothing. */
export function ExcerptNotice<Item>(props: ExcerptNoticeProps<Item>): React.ReactElement | null {
  const { excerpt, summary, textOf, formats }: ExcerptNoticeProps<Item> = props;
  const { items, total }: Excerpt<Item> = excerpt;
  if (total === 0) {
    return null;
  }

  return (
    <UnfoldingNotice summary={summary(formats.count(total), total === 1)}>
      <ul>
        {items.map((item: Item, index: number): React.ReactElement => (
          // Two items can be the same, and none has anything that it keeps from one answer to the next.
          <li key={index}>{textOf(item)}</li>
        ))}
      </ul>
      {items.length < total && <p>{WORDING.onlyTheFirst(formats.count(items.length))}</p>}
    </UnfoldingNotice>
  );
}
