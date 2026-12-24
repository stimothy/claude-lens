import { expect, test } from "vitest";

import { readRow } from "./read-row";
import { AGENT_ID, callIteration, callRow, MadeUpRow, rowLine, writtenByAgent } from "./row-builders.test-helper";
import { RowReading } from "./row-reading";
import { UnreadableRowError } from "./unreadable-row-error";

test("the row of a call says what the call is, what it used and what its price depends on", (): void => {
  const row: MadeUpRow = callRow({
    row: { requestRef: "request-7", apiBlockIndex: 2, timestamp: "2026-01-15T10:30:00.250Z", effort: "low" },
    message: { id: "msg_7", model: "claude-example-7", stop_reason: "tool_use" },
    usage: {
      input_tokens: 11,
      output_tokens: 22,
      output_tokens_details: { thinking_tokens: 9 },
      cache_read_input_tokens: 33,
      cache_creation_input_tokens: 99,
      cache_creation: { ephemeral_5m_input_tokens: 44, ephemeral_1h_input_tokens: 55 },
      speed: "fast",
      inference_geo: "us",
      service_tier: "priority",
      server_tool_use: { web_search_requests: 3, web_fetch_requests: 0 },
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", {
    kind: "call",
    messageId: "msg_7",
    requestId: "request-7",
    blockIndex: 2,
    time: new Date("2026-01-15T10:30:00.250Z"),
    model: "claude-example-7",
    stopReason: "tool_use",
    effort: "low",
    tokens: { uncachedInput: 11, output: 22, fiveMinuteCacheWrite: 44, oneHourCacheWrite: 55, cacheRead: 33 },
    thinkingTokens: 9,
    speed: "fast",
    processingPlace: "us",
    serviceTier: "priority",
    webSearches: 3,
  });
});

test("the row of a call of an agent names the agent and has no unknown parts", (): void => {
  const row: MadeUpRow = writtenByAgent(callRow({ row: { attributionAgent: "baker" } }));

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", context: { agentId: AGENT_ID }, unknownParts: [] });
});

test("what a call does not say of its price, effort, thinking and request stays open", (): void => {
  const row: MadeUpRow = callRow({
    row: { effort: undefined, requestRef: undefined },
    usage: {
      speed: undefined,
      inference_geo: undefined,
      service_tier: undefined,
      server_tool_use: undefined,
      output_tokens_details: undefined,
      iterations: undefined,
      fallback_credit: undefined,
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty(
    "fact",
    expect.objectContaining({
      effort: null,
      requestId: null,
      speed: null,
      processingPlace: null,
      serviceTier: null,
      webSearches: null,
      thinkingTokens: null,
    }),
  );
});

test("fields that the reading does not know are reported by their path at every level that it looks at", (): void => {
  const row: MadeUpRow = callRow({
    row: { ovenLight: "on" },
    message: { crust: 1, constructor: 1 },
    usage: {
      flour_tokens: 5,
      cache_creation: { ephemeral_5m_input_tokens: 400, ephemeral_1h_input_tokens: 100, ephemeral_1d_input_tokens: 0 },
      iterations: [callIteration({ yeast: 1 })],
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    outcome: "fact",
    unknownParts: [
      "message.usage.cache_creation.ephemeral_1d_input_tokens",
      "message.usage.iterations[].yeast",
      "message.usage.flour_tokens",
      "message.crust",
      "message.constructor",
      "ovenLight",
    ],
  });
});

test("a call that was billed in several iterations is read, and each unknown part of them is reported once", (): void => {
  const row: MadeUpRow = callRow({ usage: { iterations: [callIteration({ yeast: 1 }), callIteration({ yeast: 2 })] } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    outcome: "fact",
    unknownParts: ["message.usage.iterations[].yeast", "message.usage.iterations"],
  });
});

test("a call with an iteration of another type is read, and the iterations are reported as unknown", (): void => {
  const row: MadeUpRow = callRow({ usage: { iterations: [callIteration({ type: "compaction" })] } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["message.usage.iterations"] });
});

test("a credit in the usage, which was always empty so far, is reported as unknown", (): void => {
  const row: MadeUpRow = callRow({ usage: { fallback_credit: { tokens: 5 } } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["message.usage.fallback_credit"] });
});

test("a call without the split of its cache writes is read when it wrote nothing to the cache", (): void => {
  const row: MadeUpRow = callRow({ usage: { cache_creation_input_tokens: 0, cache_creation: undefined } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { tokens: { fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0 } } });
});

test("a call that wrote to the cache is refused without the split of its cache writes", (): void => {
  const line: string = rowLine(callRow({ usage: { cache_creation: undefined } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", ["message.usage.cache_creation"]),
  );
});

test("a call is refused when the parts of its cache writes do not add up to their total", (): void => {
  const line: string = rowLine(callRow({ usage: { cache_creation_input_tokens: 501 } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", ["message.usage.cache_creation_input_tokens"]),
  );
});

test("a call is refused when token counts are missing, negative, fractional or no numbers", (): void => {
  const line: string = rowLine(
    callRow({
      usage: {
        input_tokens: undefined,
        output_tokens: -1,
        cache_read_input_tokens: "8000",
        output_tokens_details: { thinking_tokens: 0.5 },
      },
    }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", [
      "message.usage.input_tokens",
      "message.usage.output_tokens",
      "message.usage.output_tokens_details.thinking_tokens",
      "message.usage.cache_read_input_tokens",
    ]),
  );
});

test("a message that Claude Code made up itself does not count as a call", (): void => {
  const row: MadeUpRow = callRow({ message: { model: "<synthetic>" } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({ outcome: "unknownRow", rowType: "assistant/<synthetic>" });
});
