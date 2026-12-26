import { expect, test } from "vitest";

import { KnownFields } from "../known-fields";
import { readRow } from "../read-row";
import {
  AGENT_ID,
  callIteration,
  callRow,
  CallRowChanges,
  fieldsNamed,
  MadeUpRow,
  rowLine,
  toolCallBlock,
  writtenByAgent,
} from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";
import { ASSISTANT_FIELDS } from "./call-row";

// What a call cannot be told apart or priced without. A call is refused for these fields and for no other.
const NEEDED: ReadonlySet<string> = new Set([
  "cwd",
  "message",
  "message.id",
  "message.model",
  "message.usage",
  "message.usage.cache_creation",
  "message.usage.cache_creation_input_tokens",
  "message.usage.cache_read_input_tokens",
  "message.usage.inference_geo",
  "message.usage.input_tokens",
  "message.usage.output_tokens",
  "message.usage.server_tool_use",
  "message.usage.server_tool_use.web_search_requests",
  "message.usage.service_tier",
  "message.usage.speed",
  "sessionId",
  "timestamp",
  "type",
  "uuid",
]);

// The other fields that are read, and what is reported when one holds something unexpected. The rest is not looked at.
const REPORTED: ReadonlyMap<string, string> = new Map([
  ...[
    "agentId",
    "apiBlockIndex",
    "attributionAgent",
    "attributionSkill",
    "effort",
    "entrypoint",
    "forkedFrom",
    "gitBranch",
    "isSidechain",
    "message.stop_reason",
    "message.usage.fallback_credit",
    "message.usage.iterations",
    "message.usage.output_tokens_details",
    "message.usage.output_tokens_details.thinking_tokens",
    "parentUuid",
    "promptId",
    "requestRef",
    "sessionKind",
    "version",
  ].map((path: string): [string, string] => [path, path]),
  ["message.content", "message.content[].type"],
]);

// Taken from the known names, so that a field that is added to them later is tried here as well. A field that is read
// although no row of a call is known to have it, such as promptId, has to be added by hand.
const NOT_NEEDED: string[] = [
  "promptId",
  ...namesIn("", ASSISTANT_FIELDS),
  ...namesIn("message.", ASSISTANT_FIELDS.message),
  ...namesIn("message.usage.", ASSISTANT_FIELDS.message?.usage),
  ...namesIn("message.usage.output_tokens_details.", ASSISTANT_FIELDS.message?.usage?.output_tokens_details),
  ...namesIn("message.usage.server_tool_use.", ASSISTANT_FIELDS.message?.usage?.server_tool_use),
].filter((path: string): boolean => !NEEDED.has(path));

test("the row of a call says what the call is, what it used and what its price depends on", (): void => {
  const row: MadeUpRow = callRow({
    row: {
      requestRef: "request-7",
      apiBlockIndex: 2,
      timestamp: "2026-01-15T10:30:00.250Z",
      attributionAgent: "bakery:baker",
      attributionSkill: "bakery:knead",
      effort: "low",
    },
    message: { id: "msg_7", model: "claude-example-7", stop_reason: "tool_use", content: [toolCallBlock()] },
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
    agentType: "bakery:baker",
    skill: "bakery:knead",
    model: "claude-example-7",
    stopReason: "tool_use",
    effort: "low",
    tokens: { uncachedInput: 11, output: 22, fiveMinuteCacheWrite: 44, oneHourCacheWrite: 55, cacheRead: 33 },
    thinkingTokens: 9,
    speed: "fast",
    processingPlace: "us",
    serviceTier: "priority",
    webSearches: 3,
    toolCalls: [{ toolUseId: "toolu_made_up_1", name: "Bash", skill: null, inputSize: 25 }],
    unknownUsageParts: [],
  });
});

test("the row of a call of an agent names the agent and has no unknown parts", (): void => {
  const row: MadeUpRow = writtenByAgent(callRow({ row: { attributionAgent: "baker" } }));

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", context: { agentId: AGENT_ID }, unknownParts: [] });
});

test("a call of an agent that does not name the type of the agent is read, and that is reported as unknown", (): void => {
  const row: MadeUpRow = { ...writtenByAgent(callRow()), attributionAgent: undefined };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { agentType: null }, unknownParts: ["attributionAgent"] });
});

test("the names of the agent's type and the skill of a call are withheld and reported when they look like none", (): void => {
  const row: MadeUpRow = callRow({ row: { attributionAgent: "SECRET agent", attributionSkill: "SECRET skill" } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { agentType: "<withheld>", skill: "<withheld>" },
    unknownParts: ["attributionAgent", "attributionSkill"],
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("what a call does not say of its agent, skill, price, effort, thinking and request stays open", (): void => {
  const row: MadeUpRow = callRow({
    row: { effort: undefined, requestRef: undefined },
    message: { stop_reason: undefined },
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
      agentType: null,
      skill: null,
      effort: null,
      requestId: null,
      stopReason: null,
      speed: null,
      processingPlace: null,
      serviceTier: null,
      webSearches: null,
      thinkingTokens: null,
    }),
  );
});

test.each([
  { output_tokens_details: {}, server_tool_use: {}, iterations: [] },
  { output_tokens_details: null, server_tool_use: null, iterations: null },
  { output_tokens_details: { thinking_tokens: null }, server_tool_use: { web_search_requests: null } },
])(
  "details of the usage that say nothing leave the thinking and the web searches open: %o",
  (usage: MadeUpRow): void => {
    const row: MadeUpRow = callRow({ usage });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { thinkingTokens: null, webSearches: null }, unknownParts: [] });
  },
);

test("the fields that only some calls have are known", (): void => {
  const row: MadeUpRow = callRow({
    row: fieldsNamed(
      "attributionMcpServer",
      "attributionMcpTool",
      "slug",
      "staysIfReplyIsCut",
      "thinkingDisplay",
      "thinkingDurationMs",
      "toolInputStreamMs",
      "wireIngestContext",
      "wireToolInputs",
    ),
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
});

test.each([undefined, null])(
  "a call whose block has the index %s is read, and the index is reported as unknown",
  (apiBlockIndex: undefined | null): void => {
    const row: MadeUpRow = callRow({ row: { apiBlockIndex } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { kind: "call", blockIndex: null, unknownUsageParts: [] },
      unknownParts: ["apiBlockIndex"],
    });
  },
);

test("fields that the reading does not know are reported by their path at every level that it looks at", (): void => {
  const row: MadeUpRow = callRow({
    row: { ovenLight: "on" },
    message: { crust: 1, constructor: 1 },
    usage: {
      flour_tokens: 5,
      cache_creation: { ephemeral_5m_input_tokens: 400, ephemeral_1h_input_tokens: 100, ephemeral_1d_input_tokens: 0 },
      iterations: [callIteration({ yeast: 1, cache_creation: { salt_tokens: 1 } })],
      output_tokens_details: { crumb_tokens: 1 },
      server_tool_use: { oven_requests: 1 },
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    outcome: "fact",
    unknownParts: [
      "message.usage.output_tokens_details.crumb_tokens",
      "message.usage.server_tool_use.oven_requests",
      "message.usage.cache_creation.ephemeral_1d_input_tokens",
      "message.usage.iterations[].cache_creation.salt_tokens",
      "message.usage.iterations[].yeast",
      "message.usage.flour_tokens",
      "message.crust",
      "message.constructor",
      "ovenLight",
    ],
  });
});

test("a call carries the unknown parts of its usage and only those, because they put its price in doubt", (): void => {
  const row: MadeUpRow = callRow({ message: { usage_note: 1 }, usage: { flour_tokens: 5, fallback_credit: 1 } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { unknownUsageParts: ["message.usage.flour_tokens", "message.usage.fallback_credit"] },
    unknownParts: ["message.usage.flour_tokens", "message.usage_note", "message.usage.fallback_credit"],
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

test.each([
  ["another type", [callIteration({ type: "compaction" })]],
  ["no type", [callIteration({ type: undefined })]],
  ["nothing in its place", [null]],
  ["a text in its place", ["message"]],
  ["a list in its place", [[callIteration()]]],
  ["no list around it", callIteration()],
])(
  "a call with an iteration that has %s is read, and the iterations are reported as unknown",
  (_reason: string, iterations: unknown): void => {
    const row: MadeUpRow = callRow({ usage: { iterations } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["message.usage.iterations"] });
  },
);

test("a credit in the usage, which was always empty so far, is reported as unknown", (): void => {
  const row: MadeUpRow = callRow({ usage: { fallback_credit: { tokens: 5 } } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["message.usage.fallback_credit"] });
});

test.each([undefined, null])(
  "a call whose split of the cache writes is %s is read when it wrote nothing to the cache",
  (split: undefined | null): void => {
    const row: MadeUpRow = callRow({ usage: { cache_creation_input_tokens: 0, cache_creation: split } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { tokens: { fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0 } } });
  },
);

test("a call that wrote to the cache is refused without the split of its cache writes", (): void => {
  const line: string = rowLine(callRow({ usage: { cache_creation: undefined } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", ["message.usage.cache_creation"]),
  );
});

test.each([499, 501])(
  "a call is refused when the parts of its cache writes add up to 500 and not to their total of %i",
  (total: number): void => {
    const line: string = rowLine(callRow({ usage: { cache_creation_input_tokens: total } }));

    expect((): RowReading => readRow(line)).toThrow(
      new UnreadableRowError("assistant", ["message.usage.cache_creation_input_tokens"]),
    );
  },
);

test("the error of a sum that fails also names the unknown kinds of cache write, but no value", (): void => {
  const split: MadeUpRow = {
    ephemeral_5m_input_tokens: 400,
    ephemeral_1h_input_tokens: 100,
    ephemeral_1d_input_tokens: 50,
    "SECRET kind": 1,
  };
  const line: string = rowLine(callRow({ usage: { cache_creation_input_tokens: 550, cache_creation: split } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", [
      "message.usage.cache_creation_input_tokens",
      "message.usage.cache_creation.ephemeral_1d_input_tokens",
      "message.usage.cache_creation.<withheld>",
    ]),
  );
});

test("a call is refused when it lacks its ID, its model, a token count or a kind of cache write", (): void => {
  const line: string = rowLine(
    callRow({
      message: { id: undefined, model: undefined },
      usage: {
        input_tokens: undefined,
        output_tokens: undefined,
        cache_read_input_tokens: undefined,
        cache_creation_input_tokens: undefined,
        cache_creation: {},
      },
    }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", [
      "message.id",
      "message.model",
      "message.usage.input_tokens",
      "message.usage.output_tokens",
      "message.usage.cache_read_input_tokens",
      "message.usage.cache_creation_input_tokens",
      "message.usage.cache_creation.ephemeral_5m_input_tokens",
      "message.usage.cache_creation.ephemeral_1h_input_tokens",
    ]),
  );
});

test.each(NOT_NEEDED)("a call is read with its tokens when its %s holds something unexpected", (path: string): void => {
  const line: string = rowLine(callWith(path, ["SECRET"]));

  const reading: RowReading = readRow(line);

  expect(reading).toMatchObject({ fact: { kind: "call", tokens: { uncachedInput: 1000, output: 300 } } });
  expect(reading).toHaveProperty("unknownParts", REPORTED.has(path) ? [REPORTED.get(path)] : []);
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test.each([-1, 0.25, "2"])("a block index and thinking tokens of %o are open and reported", (count: unknown): void => {
  const row: MadeUpRow = callRow({
    row: { apiBlockIndex: count },
    usage: { output_tokens_details: { thinking_tokens: count } },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { blockIndex: null, thinkingTokens: null },
    unknownParts: ["apiBlockIndex", "message.usage.output_tokens_details.thinking_tokens"],
  });
});

test.each([-1, 0.25])("a call is refused when its counts are %o", (count: number): void => {
  const line: string = rowLine(
    callRow({
      usage: {
        input_tokens: count,
        output_tokens: count,
        cache_read_input_tokens: count,
        cache_creation_input_tokens: count + count,
        cache_creation: { ephemeral_5m_input_tokens: count, ephemeral_1h_input_tokens: count },
        server_tool_use: { web_search_requests: count },
      },
    }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", [
      "message.usage.input_tokens",
      "message.usage.output_tokens",
      "message.usage.cache_read_input_tokens",
      "message.usage.cache_creation_input_tokens",
      "message.usage.cache_creation.ephemeral_5m_input_tokens",
      "message.usage.cache_creation.ephemeral_1h_input_tokens",
      "message.usage.server_tool_use.web_search_requests",
    ]),
  );
});

test("a count that is malformed and also breaks the sum of the cache writes is named once", (): void => {
  const line: string = rowLine(callRow({ usage: { cache_creation_input_tokens: -1 } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", ["message.usage.cache_creation_input_tokens"]),
  );
});

test.each(["8000", null])("a call is refused when a token count is %o", (count: unknown): void => {
  const line: string = rowLine(callRow({ usage: { cache_read_input_tokens: count } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", ["message.usage.cache_read_input_tokens"]),
  );
});

test("a call is refused when its ID, its model or anything that its price depends on is malformed", (): void => {
  const line: string = rowLine(
    callRow({
      message: { id: 7, model: 7 },
      usage: {
        cache_creation: 7,
        speed: 7,
        inference_geo: 7,
        service_tier: 7,
        server_tool_use: 7,
      },
    }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("assistant", [
      "message.id",
      "message.model",
      "message.usage.cache_creation",
      "message.usage.speed",
      "message.usage.inference_geo",
      "message.usage.service_tier",
      "message.usage.server_tool_use",
    ]),
  );
});

test.each([
  ["message", { row: { message: undefined } }],
  ["message.usage", { message: { usage: undefined } }],
])("a call is refused when it lacks its %s", (field: string, changes: CallRowChanges): void => {
  const line: string = rowLine(callRow(changes));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("assistant", [field]));
});

test("a message that Claude Code made up itself does not count as a call", (): void => {
  const row: MadeUpRow = callRow({ message: { model: "<synthetic>" } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({ outcome: "unknownRow", rowType: "assistant/<synthetic>" });
});

function namesIn(path: string, fields: KnownFields | null | undefined): string[] {
  return Object.keys(fields ?? {}).map((name: string): string => path + name);
}

function callWith(path: string, value: unknown): MadeUpRow {
  return withValue(callRow(), path.split("."), value);
}

function withValue(fields: unknown, [name = "", ...namesInside]: string[], value: unknown): MadeUpRow {
  const others: MadeUpRow = typeof fields === "object" ? { ...fields } : {};

  return { ...others, [name]: namesInside.length === 0 ? value : withValue(others[name], namesInside, value) };
}
