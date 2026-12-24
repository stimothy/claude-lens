import type { StorybookConfig } from "@storybook/react-vite";

export default {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-vitest", "@storybook/addon-a11y"],
  // Without this line, every run of the component tests reports to Storybook's makers.
  core: { disableTelemetry: true },
} satisfies StorybookConfig;
