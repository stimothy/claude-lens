// Keeps every story a whole test, as docs/design/0018-stories-and-component-tests.md describes.

const EVERY_STORY_IS_A_TEST =
  "Every story is a test with the accessibility check: change the component or the story instead of leaving out either.";

// The settings of the accessibility check, and the two lists that hide a story from Storybook.
const WEAKENS_A_STORY = "/^(a11y|excludeStories|includeStories)$/";

const named = (path) =>
  `:matches([${path}.name=${WEAKENS_A_STORY}], [${path}.value=${WEAKENS_A_STORY}], [${path}.quasis.0.value.cooked=${WEAKENS_A_STORY}])`;

/** Selectors for no-restricted-syntax, for the files that hold stories. */
export const everyStoryIsATest = [
  // The tag that takes a story out of the component tests.
  { selector: 'Literal[value="!test"]', message: EVERY_STORY_IS_A_TEST },
  { selector: 'TemplateElement[value.cooked="!test"]', message: EVERY_STORY_IS_A_TEST },
  { selector: `Property${named("key")}`, message: EVERY_STORY_IS_A_TEST },
  { selector: `MemberExpression${named("property")}`, message: EVERY_STORY_IS_A_TEST },
];
