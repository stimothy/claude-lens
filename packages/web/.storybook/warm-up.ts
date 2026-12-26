// The component tests load this file before the stories. Storybook loads React DOM and the accessibility check only when a
// story first needs them. That takes long on a busy computer, and it would count against the time limit of the first story
// of each file. An empty story therefore runs here, where Vitest sets no limit. docs/design/0018-stories-and-component-tests.md explains it.

import * as accessibilityCheck from "@storybook/addon-a11y/preview";
import { composeStory } from "@storybook/react-vite";
import { Fragment } from "react";

await composeStory({}, { component: Fragment }, accessibilityCheck).run();
