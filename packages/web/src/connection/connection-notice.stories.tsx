import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { LiveUpdatesInMemory } from "../live/live-updates-in-memory.test-helper";
import { ConnectionNotice, ConnectionNoticeProps } from "./connection-notice";

/** The notice says when the page is cut off from the server and why, and nothing while it is not. */
export const EveryConnection: StoryObj<typeof ConnectionNotice> = { play: expectEveryConnection };

export default { component: ConnectionNotice } satisfies Meta<typeof ConnectionNotice>;

async function expectEveryConnection({ canvas, mount }: StoryContext<ConnectionNoticeProps>): Promise<void> {
  const live = new LiveUpdatesInMemory();
  live.connection = "connecting";
  await mount(<ConnectionNotice live={live} />);
  const notice: HTMLElement = canvas.getByRole("status");
  await expect(notice).toBeEmptyDOMElement();

  live.become("lost");
  await waitFor((): Promise<void> =>
    expect(notice).toHaveTextContent("If claude-lens was stopped, start it again. This page then goes on by itself."),
  );
  live.become("open");
  await waitFor((): Promise<void> => expect(notice).toBeEmptyDOMElement());
  live.become("stopped");

  await waitFor((): Promise<void> => expect(notice).toHaveTextContent("claude-lens has stopped."));
}
