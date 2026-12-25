import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { EventSourceListener } from "../sharing/event-source";
import { BrowserEventSource } from "./browser-event-source";

const CONNECTING = 0;
const CLOSED = 2;

let sources: MadeUpEventSource[];

// Stands in for the one of the browser, which Node.js lacks. What the browser itself does with a stream is not tested.
class MadeUpEventSource extends EventTarget {
  static readonly CLOSED: number = CLOSED;
  readonly address: string;
  readyState: number = CONNECTING;

  constructor(address: string) {
    super();
    this.address = address;
    sources.push(this);
  }

  close(): void {
    this.readyState = CLOSED;
  }
}

beforeEach((): void => {
  sources = [];
  vi.stubGlobal("EventSource", MadeUpEventSource);
});

afterEach((): void => {
  vi.unstubAllGlobals();
});

test("the stream of the server is opened, and all that it says is passed on", (): void => {
  const heard: unknown[] = [];
  new BrowserEventSource().open(listenerThatKeeps(heard));

  const [source]: MadeUpEventSource[] = sources;
  source?.dispatchEvent(new Event("open"));
  source?.dispatchEvent(new Event("error"));
  source?.dispatchEvent(new MessageEvent("sessions", { data: '{"sessionIds":null}' }));
  source?.dispatchEvent(new MessageEvent("reading", { data: "{}" }));
  source?.dispatchEvent(new MessageEvent("running", { data: "{}" }));

  expect(source?.address).toBe("/api/events");
  expect(heard).toEqual([
    ["open"],
    ["loss", false],
    ["sessions", '{"sessionIds":null}'],
    ["reading", "{}"],
    ["running", "{}"],
  ]);
});

test("a source that has closed itself has given up", (): void => {
  const heard: unknown[] = [];
  new BrowserEventSource().open(listenerThatKeeps(heard));

  const [source]: MadeUpEventSource[] = sources;
  source?.close();
  source?.dispatchEvent(new Event("error"));

  expect(heard).toEqual([["loss", true]]);
});

test("a stream that the page ends is closed", (): void => {
  const close: () => void = new BrowserEventSource().open(listenerThatKeeps([]));

  close();

  expect(sources.map(({ readyState }: MadeUpEventSource): number => readyState)).toEqual([CLOSED]);
});

function listenerThatKeeps(heard: unknown[]): EventSourceListener {
  return {
    onOpen: (): void => void heard.push(["open"]),
    onLoss: (hasGivenUp: boolean): void => void heard.push(["loss", hasGivenUp]),
    onEvent: (kind: string, data: string): void => void heard.push([kind, data]),
  };
}
