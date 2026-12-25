import { expect, test } from "vitest";

import { followedFileAt, isNamedLikeTranscript, mayLeadToTranscripts, sessionAt } from "./transcript-path";

test.each([
  { path: "bakery/session-1.jsonl", sessionId: "session-1", agentId: null },
  { path: "bakery/session-1/subagents/agent-7.jsonl", sessionId: "session-1", agentId: "7" },
  { path: "bakery/session-1/subagents/night/shift/agent-7.jsonl", sessionId: "session-1", agentId: "7" },
])("$path is a transcript", ({ path, sessionId, agentId }: TranscriptCase): void => {
  expect(followedFileAt(path)).toEqual({ kind: "transcript", path, transcript: { path, sessionId, agentId } });
});

test.each([
  { folder: "bakery/session-1/subagents", agentId: "7" },
  { folder: "bakery/session-1/subagents/night", agentId: "7" },
])(
  "the file about an agent in $folder belongs to the transcript beside it",
  ({ folder, agentId }: AgentFileCase): void => {
    const path = `${folder}/agent-7.meta.json`;

    expect(followedFileAt(path)).toEqual({
      kind: "agentFile",
      path,
      transcript: { path: `${folder}/agent-7.jsonl`, sessionId: "session-1", agentId },
    });
  },
);

test.each([
  "session-1.jsonl",
  "bakery/.jsonl",
  "bakery/agent-7.jsonl",
  "bakery/session-1.json",
  "bakery/session-1.jsonl.record",
  "bakery/session-1/agent-7.jsonl",
  "bakery/session-1/tool-results/agent-7.jsonl",
  "bakery/session-1/subagents",
  "bakery/session-1/subagents/calls-of-agent-7.jsonl",
  "bakery/session-1/subagents/agent-.jsonl",
  "bakery/session-1/subagents/agent-.meta.json",
  "bakery/session-1/subagents/agent-7.json",
  "bakery/session-1/subagents/calls/calls.jsonl.record",
])("%s is not followed", (path: string): void => {
  expect(followedFileAt(path)).toBeNull();
});

test.each([
  { path: "bakery", leads: true },
  { path: "bakery/session-1", leads: true },
  { path: "bakery/session-1.jsonl", leads: true },
  { path: "bakery/session-1/subagents", leads: true },
  { path: "bakery/session-1/subagents/night/agent-7.jsonl", leads: true },
  { path: "bakery/session-1/tool-results", leads: false },
  { path: "bakery/session-1/tool-results/subagents", leads: false },
])("whether $path may lead to transcripts: $leads", ({ path, leads }: { path: string; leads: boolean }): void => {
  expect(mayLeadToTranscripts(path)).toBe(leads);
});

test.each([
  { path: "bakery/session-1/notes.jsonl", isNamedLikeOne: true },
  { path: "bakery/session-1/notes.jsonl.record", isNamedLikeOne: false },
])("whether $path is named like a transcript: $isNamedLikeOne", ({ path, isNamedLikeOne }: NameCase): void => {
  expect(isNamedLikeTranscript(path)).toBe(isNamedLikeOne);
});

test.each([
  { path: "bakery/session-1.jsonl", sessionId: "session-1" },
  { path: "bakery/session-1/subagents", sessionId: "session-1" },
  { path: "bakery/session-1/subagents/night/notes.jsonl", sessionId: "session-1" },
  { path: "bakery/session-1/notes.jsonl", sessionId: null },
  { path: "bakery/memory", sessionId: null },
  { path: "bakery", sessionId: null },
  { path: ".", sessionId: null },
])("$path belongs to the session $sessionId", ({ path, sessionId }: SessionCase): void => {
  expect(sessionAt(path)).toBe(sessionId);
});

interface AgentFileCase {
  folder: string;
  agentId: string;
}

interface NameCase {
  path: string;
  isNamedLikeOne: boolean;
}

interface SessionCase {
  path: string;
  sessionId: string | null;
}

interface TranscriptCase {
  path: string;
  sessionId: string;
  agentId: string | null;
}
