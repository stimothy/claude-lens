---
id: "B0010"
area: Product
summary: "On a chart over several days, the label of a day stands in the middle of the day, so calls of a day are drawn left of its label and days seem to be skipped. The figures of one axis have unequal digits."
priority: C4
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# The days of a chart stand in the middle of the day

## Impact

A reader of a chart over several days takes a call for one of the day before, and wonders where a day went. Nothing is counted wrong.

## Details

The equal distances between the labels are as [Web app](../design/0010-web-app.md) describes them. In the trial an axis read Dec 21, 22, 23, 25, 26, and the calls of Dec 22 and 23 stood left of their own labels. The axis of the cost read "$0.2, $0.15, $0.1".

## Proposed fix

Put the labels of days at midnight and give the figures of one axis the same number of digits. It fits the third milestone, which changes the charts.
