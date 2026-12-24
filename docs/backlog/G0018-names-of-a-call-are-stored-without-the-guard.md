---
id: "G0018"
area: Security
summary: "The reader stores six names of a call and two of a request as the transcript has them, without the guard for names that D0055 asks for."
priority: C3
foundBy: Assayer
createdAt: 2026-12-24T23:03:09Z
---

# Names of a call are stored without the guard

## Impact

A name leaves a row of a transcript only through the guard for names, so that no text of a session reaches the history by way of a field that is meant to hold a name. For a call, the reader stores the model, the stop reason, the effort, the speed, the place and the tier as they stand, and for a request its model and its source. Whatever text stands in one of these eight fields of a transcript is kept in the history. The routes of the sessions guard the model of a call when they read it, so no answer shows such a text, and no route shows the other seven. The text still stands in the database file.

## Details

The validation of the session API found it. [D0055](../decisions/2026-12-24.md#d0055-of-a-sessions-text-only-the-first-prompt-the-titles-and-the-recaps-leave-a-row-or-reach-the-history) has everything that leaves a row besides the named texts be a figure, an ID, a guarded name or a hash. [Transcripts](../design/0007-transcripts.md) says that the model of a cost total passes the guard, and does not say that the model of a call passes none. A model ID of a cloud provider can hold a colon or an at sign, which the guard refuses, so such a model would show as withheld.

## Proposed fix

Decide what a model ID may look like, so that the IDs of cloud providers pass. Then have the reader guard the eight names, raise `READER_VERSION` so that the transcripts that still exist are read again, and correct design doc 0007.
