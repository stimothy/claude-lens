import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { NoticeBox, NoticeBoxProps } from "./notice-box";

/** The box while it says something. */
export const WithNotice: StoryObj<typeof NoticeBox> = {
  args: { children: "This page gets no updates at the moment." },
};

/** The box while there is nothing to say. It is there for a screen reader and takes no room. */
export const Empty: StoryObj<typeof NoticeBox> = { args: { children: null }, play: expectNoRoom };

export default { component: NoticeBox } satisfies Meta<typeof NoticeBox>;

async function expectNoRoom({ canvas }: StoryContext<NoticeBoxProps>): Promise<void> {
  const box: HTMLElement = canvas.getByRole("status");

  const { borderTopWidth, marginBottom }: CSSStyleDeclaration = getComputedStyle(box);

  await expect(box.offsetHeight).toBe(0);
  await expect([borderTopWidth, marginBottom]).toEqual(["0px", "0px"]);
}
