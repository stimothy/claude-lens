---
id: "Q0029"
area: Product
question: "Does the list of sessions get a search, a filter or a choice of order, and when?"
rank: R1
priority: P4
raisedBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# A search, a filter or an order for the list of sessions

## Context

The trial by a first-time user at the end of the second milestone met a list that can only be loaded part after part. The request names no search, and no milestone plans one. What the tool is to become is the Commander's to say, so this is asked and not decided. The gap [G0067](../backlog/G0067-the-list-of-sessions-has-no-search-filter-or-sort.md) holds what is missing.

## Details

The list shows the sessions by their last activity, newest first, in parts of 50, and the Commander had that behavior stay when the look was picked. A user with hundreds of sessions finds an older one only by loading parts until it shows. The sixth milestone of [the roadmap](../design/0017-roadmap.md) brings statistics for each project, and it plans no way to narrow the list either.

A filter and a search run in the server, over the history, because the list is loaded in parts. A search in the titles looks at no other text of a session, and no route shows a text of a session other than its title.

## Options

- **A. A filter by project and a search in the titles, as a change of its own after the third milestone.** It is the smallest step that lets a user find a session, and it needs no decision on statistics. The Quartermaster suggests this option.
- **B. With the sixth milestone.** The statistics for each project bring a view of one project, and the filter of the list is built with it. Until then the list stays as it is.
- **C. A choice of order as well.** As A, and the list can also be ordered by cost, by BITE or by its start. It is more to build and to test, in the server and on the page.
- **D. Nothing for now.** The list stays as it is, and the gap is closed as not wanted.
