import { expect, Mock, test, vi } from "vitest";

import { ServerController } from "./server-controller";
import { ServerHealth } from "@claude-lens/contract";

const HEALTH: ServerHealth = {
  name: "claude-lens",
  build: "0123456789ab",
  startedAt: "2026-01-01T00:00:00.000Z",
  processId: 42,
  webApp: "ready",
};

test("the health of the server is told without stopping it", async (): Promise<void> => {
  const requestStop: Mock<() => void> = vi.fn<() => void>();

  const answer: Response = await new ServerController(HEALTH, requestStop).routes().request("/health");

  expect(await answer.json()).toEqual(HEALTH);
  expect(requestStop).not.toHaveBeenCalled();
});

test("a stop is asked for once and answered before it is done", async (): Promise<void> => {
  const requestStop: Mock<() => void> = vi.fn<() => void>();

  const answer: Response = await new ServerController(HEALTH, requestStop)
    .routes()
    .request("/stop", { method: "POST" });

  expect(answer.status).toBe(202);
  expect(await answer.json()).toEqual({ stopping: true });
  expect(requestStop).toHaveBeenCalledTimes(1);
});

test("a request that only reads never stops the server", async (): Promise<void> => {
  const requestStop: Mock<() => void> = vi.fn<() => void>();

  const answer: Response = await new ServerController(HEALTH, requestStop).routes().request("/stop");

  expect(answer.status).toBe(404);
  expect(requestStop).not.toHaveBeenCalled();
});
