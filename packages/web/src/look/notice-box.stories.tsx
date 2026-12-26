import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "./button";
import { NoticeBox } from "./notice-box";

/** A failure about which the user can do nothing. */
export const TextAlone: StoryObj<typeof NoticeBox> = {};

/** A failure with something to press. Where the box is narrow, that stands below the text. */
export const WithAButton: StoryObj<typeof NoticeBox> = {
  args: { children: <Button onClick={(): void => undefined}>Try again</Button> },
};

export default {
  component: NoticeBox,
  args: { text: "The bread could not be baked, because nobody has lit the oven yet." },
} satisfies Meta<typeof NoticeBox>;
