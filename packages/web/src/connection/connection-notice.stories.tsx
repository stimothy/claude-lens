import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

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
    expect(notice).toHaveTextContent(
      /^This page gets no updates at the moment, so what it shows can be out of date\. If claude-lens was stopped, start it again with claude-lens start\. If its address stays the same, this page then goes on by itself\.$/,
    ),
  );
  await expect(within(notice).getByRole("code")).toHaveTextContent(/^claude-lens start$/);
  live.become("open");
  await waitFor((): Promise<void> => expect(notice).toBeEmptyDOMElement());
  live.become("stopped");

  await waitFor((): Promise<void> =>
    expect(notice).toHaveTextContent(/^claude-lens has stopped\. Start it again with claude-lens start\.$/),
  );
  await expect(within(notice).getByRole("code")).toHaveTextContent(/^claude-lens start$/);
}
