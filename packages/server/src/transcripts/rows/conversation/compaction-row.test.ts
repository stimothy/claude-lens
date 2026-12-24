import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { compactionRow, MadeUpRow, rowLine } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

const NOTHING_SAID: MadeUpRow = {
  kind: "compaction",
  trigger: null,
  tokensBefore: null,
  tokensAfter: null,
  droppedTokensSoFar: null,
  durationInMilliseconds: null,
  wasPrepared: null,
};

test("the row of a compaction says what set it off, what it dropped and which row it follows", (): void => {
  const row: MadeUpRow = {
    ...compactionRow({
      trigger: "manual",
      preTokens: 5000,
      postTokens: 700,
      cumulativeDroppedTokens: 9300,
      durationMs: 45,
      precomputed: true,
    }),
    logicalParentUuid: "row-6",
    timestamp: "2026-01-15T10:30:00.250Z",
  };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ context: { parentUuid: null, time: new Date("2026-01-15T10:30:00.250Z") } });
  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", {
    kind: "compaction",
    trigger: "manual",
    tokensBefore: 5000,
    tokensAfter: 700,
    droppedTokensSoFar: 9300,
    durationInMilliseconds: 45,
    wasPrepared: true,
    followsUuid: "row-6",
  });
});

test("a compaction that was not prepared does not have to say so", (): void => {
  const row: MadeUpRow = compactionRow({ precomputed: undefined });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { wasPrepared: null }, unknownParts: [] });
});

test.each([undefined, null])(
  "a compaction whose figures are all %s is still one, and each missing figure is reported",
  (nothing: undefined | null): void => {
    const row: MadeUpRow = {
      ...compactionRow({
        trigger: nothing,
        preTokens: nothing,
        postTokens: nothing,
        cumulativeDroppedTokens: nothing,
        durationMs: nothing,
      }),
      logicalParentUuid: nothing,
    };

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { ...NOTHING_SAID, followsUuid: null },
      unknownParts: [
        "logicalParentUuid",
        "compactMetadata.trigger",
        "compactMetadata.preTokens",
        "compactMetadata.postTokens",
        "compactMetadata.cumulativeDroppedTokens",
        "compactMetadata.durationMs",
      ],
    });
  },
);

test.each([undefined, null])(
  "a compaction that says %s about itself is still one",
  (compactMetadata: undefined | null): void => {
    const row: MadeUpRow = { ...compactionRow(), compactMetadata };

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: NOTHING_SAID, unknownParts: ["compactMetadata"] });
  },
);

test("a trigger that looks like no name is withheld and reported, and unknown fields are reported by their path", (): void => {
  const row: MadeUpRow = { ...compactionRow({ trigger: "SECRET trigger", crust: 1 }), isMeta: true, ovenLight: "on" };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { trigger: "<withheld>" },
    unknownParts: ["compactMetadata.trigger", "compactMetadata.crust", "ovenLight"],
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("a compaction is refused when any of its fields is malformed", (): void => {
  const line: string = rowLine({
    ...compactionRow({
      trigger: 7,
      preTokens: -1,
      postTokens: 0.5,
      cumulativeDroppedTokens: "many",
      durationMs: -1,
      precomputed: "yes",
    }),
    logicalParentUuid: 7,
  });

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("system/compact_boundary", [
      "logicalParentUuid",
      "compactMetadata.trigger",
      "compactMetadata.preTokens",
      "compactMetadata.postTokens",
      "compactMetadata.cumulativeDroppedTokens",
      "compactMetadata.durationMs",
      "compactMetadata.precomputed",
    ]),
  );
});
