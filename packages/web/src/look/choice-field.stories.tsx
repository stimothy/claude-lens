import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";

import { ChoiceField, ChoiceFieldProps } from "./choice-field";

/** The field hands over another choice, and goes on showing its value until it gets a new one. */
export const OwnedByTheParent: StoryObj<typeof ChoiceField<Size>> = { play: chooseAnother };

type Size = "large" | "small";

export default {
  component: ChoiceField<Size>,
  args: {
    label: "Size",
    options: ["small", "large"],
    optionLabels: { small: "Small loaf", large: "Large loaf" },
    value: "small",
    onChoose: fn(),
  },
} satisfies Meta<typeof ChoiceField<Size>>;

async function chooseAnother({ args, canvas }: StoryContext<ChoiceFieldProps<Size>>): Promise<void> {
  const field: HTMLElement = canvas.getByRole("combobox", { name: "Size" });

  await userEvent.selectOptions(field, "Large loaf");

  await expect(args.onChoose).toHaveBeenCalledExactlyOnceWith("large");
  await expect(field).toHaveDisplayValue("Small loaf");
}
