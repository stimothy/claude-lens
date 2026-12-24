import { expect, test } from "vitest";

import { emptyStore, Row, rowsOf, Store } from "../history.test-helper";
import { aCall, anApiError, aRequest, aSection, aTurn, MAIN } from "../transcript-section.test-helper";
import { ApiCall } from "./api-call";

test.each<[string, Partial<ApiCall>, Row]>([
  ["a later time", { time: new Date(4500) }, {}],
  ["an earlier time", { time: new Date(3500) }, { answered_at: 3500 }],
  ["another model", { model: "claude-example-2" }, { model: "claude-example-2" }],
  [
    "other token counts",
    { tokens: { uncachedInput: 0, output: 21, fiveMinuteCacheWrite: 1, oneHourCacheWrite: 2, cacheRead: 3 } },
    {
      uncached_input_tokens: 0,
      output_tokens: 21,
      five_minute_cache_write_tokens: 1,
      one_hour_cache_write_tokens: 2,
      cache_read_tokens: 3,
    },
  ],
  ["no unknown parts any more", { unknownUsageParts: [] }, { unknown_usage_parts: "[]" }],
  [
    "other optional values",
    {
      turn: { owner: MAIN, turnIndex: 2 },
      requestId: "request-9",
      skill: "bakery:bake",
      stopReason: "tool_use",
      effort: "low",
      thinkingTokens: 0,
      speed: "fast",
      processingPlace: "us",
      serviceTier: "batch",
      webSearches: 0,
    },
    {
      turn_index: 2,
      request_id: "request-9",
      skill: "bakery:bake",
      stop_reason: "tool_use",
      effort: "low",
      thinking_tokens: 0,
      speed: "fast",
      processing_place: "us",
      service_tier: "batch",
      web_searches: 0,
    },
  ],
  [
    "no optional values",
    {
      turn: null,
      requestId: null,
      skill: null,
      stopReason: null,
      effort: null,
      thinkingTokens: null,
      speed: null,
      processingPlace: null,
      serviceTier: null,
      webSearches: null,
    },
    {},
  ],
])(
  "a call that comes again with %s is still one call",
  (_case: string, changes: Partial<ApiCall>, expectedChanges: Row): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(
      aSection({ turns: [aTurn(), aTurn({ turnIndex: 2, promptRowUuid: "prompt-2" })], calls: [aCall()] }),
    );
    const [callBefore]: Row[] = rowsOf(database, "api_call");

    repository.save(aSection({ calls: [aCall(changes)] }));

    expect(rowsOf(database, "api_call")).toEqual([{ ...callBefore, ...expectedChanges }]);
  },
);

test("a call is saved without the properties that the history does not know", (): void => {
  const { database, repository }: Store = emptyStore();
  const callWithMore: ApiCall & { blockIndex: number } = { ...aCall({ turn: null }), blockIndex: 0 };

  repository.save(aSection({ calls: [callWithMore] }));

  expect(rowsOf(database, "api_call")).toHaveLength(1);
});

test("a request and an error that are read again are changed in their place", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ turns: [aTurn()], requests: [aRequest()], apiErrors: [anApiError()] }));

  repository.save(
    aSection({
      requests: [aRequest({ turn: null, time: new Date(3001), model: "claude-example-2", source: "compact" })],
      apiErrors: [anApiError({ turn: null, requestId: "request-9", time: new Date(5001), errorCode: null })],
    }),
  );

  expect(rowsOf(database, "api_request")).toEqual([
    {
      request_id: "request-1",
      agent_id: 1,
      turn_index: null,
      sent_at: 3001,
      model: "claude-example-2",
      source: "compact",
    },
  ]);
  expect(rowsOf(database, "api_error")).toEqual([
    {
      row_uuid: "error-1",
      agent_id: 1,
      turn_index: null,
      request_id: "request-9",
      occurred_at: 5001,
      error_code: null,
    },
  ]);
});
