---
id: "G0015"
area: Database
summary: "The mark of a session that misses rows is kept in memory only, so after a start the session looks complete until the reading meets the obstacle again."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-24T18:37:23Z
---

# No stored mark for a file set aside

## Impact

When the history refuses a section of a transcript, or a section cannot be made, the ingestion sets the file aside and reads no more of it. The session then misses everything after that point: its sums are too low and its end looks earlier than it was. While the server runs, the routes mark such a session as incomplete, and the state of the reading names the file. The mark is kept in memory only. After a new start the file is tried again, and the session looks complete until it fails again. A transcript that is deleted while it is set aside is never tried again, so what it held after that point is lost without a sign.

## Details

[D0076](../decisions/2026-12-24.md#d0076-a-refused-section-sets-its-file-aside-and-a-failure-of-the-database-pauses-the-reading) keeps the set of files set aside in memory only. The status names each with its session, its agent, its path and the failure. The attack on the design of the ingestion found the gap. [Ingestion](../design/0011-ingestion.md) describes what is set aside and when it is tried again.

## Proposed fix

The routes show the mark and the files set aside while the server runs. If that is not enough, a later migration gives the progress of a file a mark that says it was set aside, with the class and the code of the failure, so that a page can say that a session is incomplete.
