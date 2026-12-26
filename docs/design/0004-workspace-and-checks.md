---
id: "0004"
title: Workspace and checks
description: "How the monorepo is laid out and built, how its imports resolve, and how the type check, the linter, the formatter, the tests and the coverage mark hold the code to its conventions, the Python scripts included."
createdAt: 2026-12-24T06:52:18Z
updatedAt: 2026-12-26T18:59:17Z
---

# Workspace and checks

The code of the project is a TypeScript monorepo of npm workspaces, with a few scripts beside it. This document explains how it is built and which checks hold it to the [code conventions](../../.claude/code-conventions/README.md). [Markdown linting](0002-markdown-linting.md) covers the check of the documentation, and [Contributing](../../CONTRIBUTING.md#checking-a-change) lists the commands.

## The packages

Every folder in `packages/` is a package of its own, named `@claude-lens/<folder>`. A package is added when a change needs it. There are four: `packages/contract`, the types that the others share, `packages/server`, the backend, `packages/web`, the [web app](0010-web-app.md), and `packages/cli`, the [command line](0014-command-line.md). The tools are installed once, at the root, and most of their configuration stands there too. A package adds only what differs for it: its scripts `build` and `typecheck`, its `tsconfig` files, and the installed packages that its own code needs when it runs, such as zod for the server and the web app.

The commands `npm run build` and `npm run typecheck` at the root run the script of that name in every package, and `typecheck` then also checks `end-to-end/`, which is no package. npm reports an error for a package that lacks the script, so a new package cannot be left out by mistake. They run in the order in which `workspaces` in [package.json](../../package.json) lists the packages: `contract` first, then `server`, then every other one. A package is built after those that it imports, so one that another package imports is named there before that package.

The project needs Node.js 24.15 or later. The tool itself asks only for version 24, which has SQLite built in, but eslint-plugin-jsdoc needs at least 24.15 of it. Vitest supports versions 24 and 26 and later, but not 25.

### The shared types

`packages/contract` describes what passes between the server and its callers through the API. It holds only types: interfaces, unions of texts where a value is one of a few names, and `Record<string, never>` for an object without a property. It has no enum, constant, function or schema, so its JavaScript is empty and nothing of it reaches the page or the running server. A value that both sides need reaches the web app through the API. The linter refuses anything else in the package, with a rule of the project's own in [eslint.contract.mjs](../../eslint.contract.mjs), and [its tests](../../eslint.contract.test.mjs) hold what has to be refused and what has to be allowed.

## The build

Each package is built into its folder `dist/`, which Git ignores. The build first removes the old `dist/`, so that no file outlives its source. Vite builds the web app, as [Web app](0010-web-app.md) describes. `npm run build` is the small program [build.mjs](../../build.mjs). It runs the script `build` of every package, and when all of them have succeeded, it saves a hash of the source, with which the command line notices [an old build](0014-command-line.md#an-old-or-a-missing-build). When one fails, npm goes on with the others, so the lines of the build can end with the success of a later package. The program therefore says in a last line of its own that the build has failed, and ends with code 1.

The TypeScript compiler builds the server and the command line: it turns `src/` into JavaScript, leaves out the tests and their helpers, and copies a JSON file that the code imports.

The configurations of the compiler build on [tsconfig.base.json](../../tsconfig.base.json). The `tsconfig.json` of each package covers all its code, the tests included, and it is what the type check, the linter and an editor read. That of the web app also covers the configuration of Storybook in `.storybook/`. The `tsconfig.build.json` of each package covers only what is built, without the tests, the stories and their helpers. The server and the command line are compiled with it. For the web app, which Vite builds, it serves only the type check. The [tests of the whole flow](#the-tests-of-the-whole-flow) have a `tsconfig.json` of their own in `end-to-end/`, which builds nothing. The compiler also builds `contract`. The builds of `contract` and `server` write type declarations beside the JavaScript, because other packages import these two.

### How imports resolve

In every package, an import names a file without its extension, as the examples of the code conventions do:

```typescript
import { TokenCounts } from "./token-counts";
```

Vite finds such a file for the web app. Node.js finds it only in the CommonJS module system. In ES modules, every import has to name the file with its extension. The server and the command line are therefore compiled to CommonJS, which `"type": "commonjs"` in their `package.json` says. The source is still written with `import` and `export`, and the compiler turns these into `require` calls.

This has three consequences:

- The code cannot use `import.meta` or an `await` outside a function. The compiler reports both.
- Neither imports its own files with `import()`. Such an import stays an ES module import in the output, so the compiler asks for an extension, and the linter does not find the file under the name with that extension.
- The tests do not run what ships, because Vitest runs the source as ES modules and only the build is CommonJS. The difference shows with an installed package that exists only as ES modules. Node.js 24 can load one with `require`, unless the package has an `await` outside a function. Such a package passes the type check and the tests, and fails only when the built server starts, with the error `ERR_REQUIRE_ASYNC_MODULE`. [The check of the build](#the-check-of-the-build) finds this.

The two alternatives were set aside. ES modules with an extension on every import would not look like the conventions. A bundler or a loader that adds the extensions would be another tool between the source and what runs.

### How packages reach each other

A package imports another one by its name, such as `@claude-lens/contract`. It lists that package among the `dependencies` in its `package.json`, and npm links the name to the folder in `packages/`. For this, the imported package has a `version`, and the importing one lists exactly that version. When the two do not fit, npm asks the public registry for a package of that name, which nobody of this project has published. Where the name leads then depends on who asks. The `exports` in the `package.json` of the imported package name two places:

- **Its source**, `src/index.ts`, under the condition `@claude-lens/source`. [tsconfig.base.json](../../tsconfig.base.json) names this condition in `customConditions`, so the type check, the linter and an editor read the source. They need no build, and they notice a change at once.
- **Its build**, in `dist/`, for everyone else. The `tsconfig.build.json` of the server and that of the command line empty `customConditions`, so their builds read the type declarations that the packages before them have built. Each is then compiled against what the other one ships, and the source of that one is not checked a second time.

[package-sources.test.mjs](../../package-sources.test.mjs) holds the matching versions, and which of the two places each configuration of the compiler reads. The build itself would not show the place, because it also passes from the source. The order of the packages is held by the job `Type check` in CI, which starts without any build: there, the build of the server fails when `contract` is not built before it. On a computer where an earlier build of `contract` is left, a wrong order is not noticed.

An import of a type is gone once the code is compiled, so neither Vitest nor Vite ever looks for `contract`. The command line also imports **values**, those of the server. Without a build, its tests would fail with "Failed to resolve entry for package", and with an old build left behind they would run that one. [vitest.config.mjs](../../vitest.config.mjs) therefore names the condition in `ssr.resolve.conditions`, so the unit and integration tests run the source of every package. The list there replaces the one of Vite, so it also holds Vite's `defaultServerConditions`. The setting `resolve.conditions` has no effect on these tests. It is the one that the component tests would need, in [vitest.component.config.mjs](../../vitest.component.config.mjs) and with `defaultClientConditions`, should the web app ever import a value of another package.

## The type check

`npm run typecheck` runs the compiler over all the code without writing anything. It is strict, and it also treats an entry read from an array as possibly missing. The type declarations of installed packages are not checked, because the project cannot fix an error there. Only the server, the command line and the tests of the whole flow know the types of Node.js, from the package `@types/node`, because their `tsconfig.json` asks for them. Those tests know the types of the browser too, because they also hand code to a page. The stories and the tests of the web app load packages that bring these types in as well, so its script `typecheck` runs the compiler twice: over all the code, and with `tsconfig.build.json` over the app's own code, where these types are then unknown. [web-types.test.mjs](../../web-types.test.mjs) holds this. The major version of that package is that of the oldest Node.js that the project supports, so that the code cannot use what only a newer major version has.

## The linter

ESLint checks what the conventions ask for and a tool can see. [eslint.config.mjs](../../eslint.config.mjs) holds the rules, and [eslint.boundaries.mjs](../../eslint.boundaries.mjs) holds the import boundaries. The table shows what checks each convention.

| Convention | What the linter refuses |
| --- | --- |
| [Types](../../.claude/rules/code-conventions/general/types.md) | `any`, a parameter or a return value without a written type, and a variable or a property without one when its value does not show it. A function that returns a function needs its return type too |
| [Docblocks](../../.claude/rules/code-conventions/general/docblocks.md) | Something exported or public without a docblock, an `export` that stands apart from what it exports, a docblock that only repeats the name, and a function that throws but whose docblock has no `@throws` |
| [File layout](../../.claude/rules/code-conventions/general/file-layout.md) | Imports out of order, and constants, types, classes, functions or class members out of order, and a property declared in the parameters of a constructor |
| [Error handling](../../.claude/rules/code-conventions/general/error-handling.md) | A `catch` that is empty or holds only a comment, and one that only throws the same error again |
| [Testing](../../.claude/rules/code-conventions/general/testing.md) | A comment that turns a check off, a test that is left out with `skip`, `only`, `todo`, `skipIf` or `runIf`, turned around with `fails` or run again with `retry`, and an import of Vitest in a file whose name is not that of a test or a test helper. A [story](0018-stories-and-component-tests.md) that is left out of the component tests or changes the accessibility check. A [test of the whole flow](#the-tests-of-the-whole-flow) that is left out, run again or has a limit of its own |
| [Architecture](../../.claude/rules/code-conventions/general/architecture.md) | An import across a boundary, as the next section explains, and anything but a type in the package `contract` |

The linter also refuses SQL text that begins or ends a transaction, such as `BEGIN` or `COMMIT`, in every package and outside the topic `database`. [Writing to the database](0006-database-and-configuration.md#writing-to-the-database) says what to use instead. The rule is the project's own, because no installed one looks at the text of SQL. It stands in [eslint.transactions.mjs](../../eslint.transactions.mjs), and [its tests](../../eslint.transactions.test.mjs) hold texts that have to be refused and texts that have to be allowed.

In the web app, the linter also refuses `fetch` and the other ways in which a page reaches a server or another page, outside the adapters that [eslint.network.mjs](../../eslint.network.mjs) names. [Web app](0010-web-app.md#the-ways-out-of-a-page) says what this can hold and what it cannot, and [its tests](../../eslint.network.test.mjs), which also cover the rule against the event `storage` in the same file, hold what has to be refused and what has to be allowed.

The [tests of the whole flow](#the-tests-of-the-whole-flow) have rules of the project's own, in [eslint.end-to-end.mjs](../../eslint.end-to-end.mjs). They keep these tests whole, and keep them and the packages apart. [Their tests](../../eslint.end-to-end.test.mjs) hold what has to be refused and what has to be allowed.

The server and the command line may not use the `console`, by the rule `no-console` for all files in `packages/server/src/` and `packages/cli/src/`. What they write has to go through [the one place that quotes nothing of a session](0012-http-server.md#what-the-server-writes). The rule holds for the tests too. It sees only the global `console`: a test can use one that it has made itself or was handed, and can put a spy in the place of a method of the real one. It does not see `process.stdout` and `process.stderr`, which only `NodeProgram` uses, and `main.ts` of the command line.

A value shows its own type when it is written out, as a number or a text is, when it is created with `new`, when it is a function, or when it is cast. Any other value needs a written type, also where a reader might guess it.

Besides these, the linter applies ESLint's own recommended rules, which come from the package `@eslint/js`, the strict, type-aware set of typescript-eslint and, for the web app, the recommended rules of eslint-plugin-react-hooks. A rule that is changed or turned off says why in a comment.

No comment in the code turns off a check. This holds for the linter, the type checker, the coverage count and the formatter: a comment for the linter has no effect and is reported, and the linter refuses the ones for the other three, such as `@ts-expect-error`, `v8 ignore` and `prettier-ignore`. The names of the coverage tools, `v8`, `c8` and `istanbul`, are refused in any comment, because the coverage tool accepts more spellings than the rule can list. Every exception therefore stands in a configuration file, where a review sees it. A test that fits only one operating system needs such an exception too, because `skipIf` and `runIf` are refused.

TypeScript code stands only in `.ts` and `.tsx` files. The linter refuses `.mts` and `.cts` files everywhere, and JavaScript files in the `src/` of a package and in `end-to-end/`, because the import boundaries, the tests and the coverage mark do not look at them.

### Import boundaries

Every import is refused unless a policy allows it. There are three levels, and a file's path and name decide where it belongs. [eslint.boundaries.test.mjs](../../eslint.boundaries.test.mjs) tests the policies: it lints made-up files in a temporary folder and holds imports that have to be allowed and imports that have to be refused for each group of policies. A change to a policy changes this table of imports first.

**Packages.** A package imports another one only by its name, never by a path into its folder.

| Package | May import |
| --- | --- |
| `contract` | Nothing |
| `server` | `contract` |
| `web` | `contract` |
| `cli` | `contract` and `server` |

**Topics.** Each folder directly in `packages/server/src/` is a topic. A topic imports another one only through that topic's entry file, `index.ts`. The list `SERVER_TOPICS` in the configuration puts the topics in an order, and a topic may import only those above it. This makes a circle of topics impossible. A folder that is not in the list can import no topic and be imported by none, so a new topic has to be given its place.

**Layers.** The end of a file's name tells its layer: `-controller`, `-service` or `-repository`. The topic `database` is the data layer. The following diagram shows which layer imports which.

```mermaid
flowchart TD
    controller["*-controller.ts"] -->|imports| service["*-service.ts"]
    service -->|imports| repository["*-repository.ts"]
    repository -->|imports| database["database topic and node:sqlite"]
```

All of them may import files that name no layer, such as domain objects, plain data types, ports and calculations. Such a file may import no layer itself. Code that needs a repository is a service, and its name has to say so. An entry file hands out no controller and no repository, and only a controller or a service may import something from another topic whose name ends in `Service`.

**The HTTP library.** Only a controller and the topic `http-server` may import `hono`, and only that topic its adapter, `@hono/node-server`. A service therefore knows nothing of requests and answers, and the library can be replaced without touching the rules of the product.

**The web app.** Each folder in `packages/web/src/` is a topic too, with the same rule for its entry file, and `WEB_TOPICS` holds their order. It has no layers. It may import no module of Node.js, because it runs in a browser. Only one file of it imports Zod, which it [sets up for all others](0010-web-app.md#checking-the-answers). Only the topic `charts` imports the [chart library](0010-web-app.md#charts), Recharts, so that a page knows charts and not how they are drawn. Only a story or a test helper imports Storybook, and only a story or a test imports a story.

**The command line.** Each folder in `packages/cli/src/` is a topic too, with the same rule for its entry file, and `CLI_TOPICS` holds their order. It has no layers.

The files directly in the `src/` of the server, the web app or the command line are the start-up code, which creates the parts and connects them. They may import every file of their package, and so may their tests. Other tests may import every layer of their own topic. They reach another topic like any other code, and may also use its test helpers. Only tests import test helpers.

A unit test may import neither `node:sqlite` nor the topic `database`, not even an error class of it, because only an integration test opens a real database. [Only an integration test opens a database](#only-an-integration-test-opens-a-database) explains what the linter does not see of this. An integration test may not import `MadeUpClock`, whose single step [waits for nothing real](0013-session-api.md#how-it-is-tested).

### What the linter cannot see

- The launcher of the command and what it loads in `packages/cli/bin/`. These are JavaScript files outside of `src/`, because they have to run when nothing is built. They are linted, and in the two that run before the version of Node.js is checked, the linter also refuses syntax and imports that [an old Node.js](0014-command-line.md#an-old-or-a-missing-build) does not know. But they are beyond the import boundaries, the type check and the coverage mark. They are kept small, and tests at the root run them.
- A file that acts as a layer but does not say so in its name. It is stopped only when it imports a layer.
- The adapter of an outside service, which only start-up code and tests may import. No name marks it.
- An entry file that hands out more than it should, or a service whose name does not end in `Service`.
- Another topic's service, or `MadeUpClock` in an integration test, that is reached through `import *` or `export *`, because these name nothing.
- A name that says too little or is abbreviated, a file name that is not in kebab-case, and a test that does not follow the arrange, act, assert format.
- An abstract member of a class or a default export of an object or another expression without a docblock, a docblock with different words that still say nothing, and an error that a `@throws` leaves out or names wrongly.
- `new Map()` without type arguments, which accepts `any`, because a value created with `new` counts as showing its type.
- A variable above a constant.
- SQL that begins or ends a transaction but is written in small letters, begins with a comment or is put together from pieces.
- An error that is swallowed in another way than by an empty `catch`, such as by logging it or by an empty function given to `.catch()`.
- A test that leaves itself out while it runs, by calling `skip()` on the context that Vitest hands it.
- A test that is left out, turned around or run again through another name, such as `check` after `import { test as check }` or a test made with `test.extend`, or through options held in a variable.
- A test of the whole flow that is left out or gets a limit through options that are held in a variable from elsewhere, through a name that is put together while it runs, or through the command line of Playwright.
- A test of the whole flow that takes `test` through `import *`, `export *` or the name `default`, or that is declared with a method of Playwright's own test, such as `base.describe`, in the file that makes the test of the project. In a file under another name such a test never runs, and one that is made with Playwright's own test ends no server and watches no page.
- A test of the whole flow that starts a browser itself, or changes with `test.use` how the browser is started. Such a browser can have a window, be another one than that of the project, or lack the [proxy](#the-tests-of-the-whole-flow).
- A pause of a test of the whole flow under a name that the rule does not list, such as the option `delay` of a click.
- A test of the whole flow that starts a program itself, past the helper that ends it.
- A unit test that reaches a real edge other than the database, such as the file system. Nothing stops it, and it runs with the unit tests.
- A `prettier-ignore` comment outside the code, as in a YAML file.
- A component that does something but has no story that checks it.

These are left to the review.

## The formatter

Prettier lays out every file it knows, such as code, JSON and YAML, with its own defaults and lines of up to 120 characters, the width that the examples of the conventions need. It leaves out Markdown, which has [a linter of its own](0002-markdown-linting.md), the lock file, which npm writes, and `.claude/`, which belongs mostly to installers. [.prettierignore](../../.prettierignore) lists these. The order of imports is the linter's to check, and nothing else is checked by both.

## The tests

Vitest runs the unit and integration tests of all packages from one configuration, [vitest.config.mjs](../../vitest.config.mjs). A test sits beside the code it tests, except one of the whole flow, and its name tells its kind:

| Name | Kind | Run by |
| --- | --- | --- |
| `<file>.test.ts` | Unit test, which mocks every edge | `test:unit` |
| `<file>.integration.test.ts` | Integration test, which uses a real edge such as a database | `test:integration` |
| `<file>.stories.tsx` | Component test, which shows a component of the web app in a real browser | `test:component` |
| `<flow>.end-to-end.test.ts` | End-to-end test, which runs [the whole flow](#the-tests-of-the-whole-flow), from the transcripts to the screen | `test:end-to-end` |
| `<name>.test-helper.ts` | Not a test, but a helper that several tests share | |

Unit and integration tests end in `.test.ts`, so one pattern finds both. A test under another name, such as `<file>.spec.ts`, would never run. The linter therefore refuses to import Vitest, or the test runner built into Node.js, in any other file, also with `import()`, and refuses the functions that declare a test in a test helper. For TypeScript, this covers only the `src/` of a package and `end-to-end/`, and the linter does not notice a test in a file outside them. Such a test would never run, with one exception: [both-widths.ts](../../packages/web/.storybook/both-widths.ts) and [late-packages.ts](../../packages/web/.storybook/late-packages.ts), two of the setup files of the component tests, import Vitest on purpose, and a test in one of them would run again with every file of stories. No test belongs in either place. The tests of the configuration, of the [colors of the theme](0010-web-app.md#the-theme) and its [named sizes](0010-web-app.md#the-named-sizes), of the [icon of the tab](0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab), of the build of the web app, of the checks of the build and of what the tests of the whole flow rest on end in `.test.mjs`, stand at the root and run with the unit tests.

Vitest stops a test after 5 seconds and a hook such as `beforeAll` after 10, and a busy machine can make a compiler, a build, the loading of the whole linter configuration, several programs in a row or a line of many megabytes that slow. A test that needs one of these, at the root or in a package, therefore does that work at the top level of its file. Vitest sets no limit for that, and an error there fails the file. Two things have to be taken care of there, because Vitest no longer does:

- **Cleaning up.** When the top level throws, or when `-t` chooses no test of the file, Vitest runs no hook. Whatever the top level makes outside the memory of the test, such as a temporary folder, is therefore removed there too, in a `finally`. What the tests themselves still need is made in a hook.
- **An end.** Nothing stops a program that hangs. The tests at the root start their programs through [run-program.test-helper.mjs](../../run-program.test-helper.mjs), which stops a program after two minutes and fails the file with a message that says so. That is no limit for slow work: it is far longer than such a program takes on a very busy machine. Any other top-level work that waits for a program gives it a timeout of its own in the same way.

The unit tests and the integration tests are each a project of their own in the configuration of Vitest, and each command runs one of them. `npx vitest run <file>` finds a test of either kind. The component tests have a configuration of their own, [vitest.component.config.mjs](../../vitest.component.config.mjs), so `npx vitest run --config vitest.component.config.mjs <file>` runs the stories of one file. [Stories and component tests](0018-stories-and-component-tests.md) describes them and the browser that they need.

### Only an integration test opens a database

Two things hold the unit tests to this. The linter refuses the import, as [Import boundaries](#import-boundaries) says. It looks at one file at a time, so it does not see a unit test that opens a database through other code or through a test helper. While the unit tests run, [vitest.sqlite-stub.mjs](../../vitest.sqlite-stub.mjs) therefore stands in for `node:sqlite`. It throws an error when a database is opened, and not when it is imported, so a unit test can still load code that only imports the module.

Some ways lead past both, because they do not go through an import that Vitest sees:

- `process.getBuiltinModule("node:sqlite")`, and a `require` made with `createRequire`;
- another process that the test starts;
- an installed package that opens a database itself.

These are left to the review.

### The tests of the whole flow

These tests use claude-lens as a person does. They write made-up transcripts as Claude Code does, start the built command and open its pages in a real browser, the same one that the component tests use. The test runner of Playwright runs them, with the configuration [playwright.config.mjs](../../playwright.config.mjs). They stand in three files:

- [session-on-screen](../../end-to-end/session-on-screen.end-to-end.test.ts) follows one session from its transcript to the list, to its own page and to the charts there. It adds calls while two pages are open, and expects both to show them. It also expects the [font of the app](0010-web-app.md#the-font) and the [icon of the tab](0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab) to be loaded from the server, a header and a footer that stay in view in the middle of a long page, a menu whose choices can all be reached in a low window, a real path in the address, a choice of theme that holds after the page is loaded anew, and charts that draw each kind of line in a wide and in a narrow window. It ends on the page of [what the figures mean](0016-session-pages.md#what-the-two-figures-mean), which it opens by its address and loads anew. A second test in this file opens the list in a browser with another language and another time zone, and expects the times and the figures to follow both.
- [settings-on-screen](../../end-to-end/settings-on-screen.end-to-end.test.ts) reaches the [page for the settings](0024-page-for-the-settings.md) through the header, with a made-up settings file of Claude Code that holds a secret in every place. It expects the size of the history and the windows of three models, one of which was cut, no secret and no path on the page, a second tab that follows a choice of the look, and no request that changes something.
- [pages-of-a-browser](../../end-to-end/pages-of-a-browser.end-to-end.test.ts) opens three pages and expects them to [share one stream](0015-live-updates.md) and all to show a session that begins while they are open. It holds the leader up and later closes it, stops the server from a page that does not lead, removes a transcript and starts the server again. The pages have to go on by themselves each time. Twice it tells the leader that nobody sees it, while a session ends and while the server starts again, and expects it to ask for nothing until it is seen again.

A test never counts how many streams were ever opened, and never assumes which page leads. A page that hears nothing of the leader for 2 seconds takes its place, and a busy computer can cause that at any moment. It looks which page has an open stream instead, and waits until there is exactly one. One that the server has not answered yet is not open, and the test does not name a page as the leader while there is such a one.

They stand in `end-to-end/` at the root and not in `packages/`, because nothing in this folder is built, and an edit in it does not make the build an old one. They import nothing of the packages. `npm run test:end-to-end` needs what `npm run build` made, and is therefore no part of `npm test`, which needs no build. With no build or an old one, the command says so, and the test fails with these words. A start costs time, so one test goes through several acts. Each is a step with a name and with its own expectations, and the runner tells how long each took.

**Nothing real is touched.** Each test has a home folder of its own in the temporary folder of the system. The command gets a short list of variables and not the environment of the person who runs the test, in which one such as `CLAUDE_CONFIG_DIR` could lead the server to real sessions. The port comes from the system.

**Nothing leaves the computer.** The browser is started with a proxy for every address but `127.0.0.1`, and the server gets the same one. The proxy is part of the test. It notes what is asked of it and answers nothing, so not even a name is looked up. After each test there may be no note, and no page may have asked another address than that of the server. Then the test opens a page at a made-up name, which has to be noted. An upgrade that drops the setting would otherwise pass by hearing nothing. This control is about the browser. For the server, a unit test starts a made-up command in the same way and has it ask an address of this computer, which the proxy has to hear and the address may not. One way past the proxy is not noticed: a server that opens a connection by itself, such as with `node:net`, instead of sending a request with `fetch`.

**Nothing goes wrong unseen.** A test also fails when a server writes more than its address, at an error that nothing catches in a page, and at anything that the [content security policy](0010-web-app.md#what-the-policy-means-for-the-code) refuses. As a control, each page that is still open at the end gets an element with a `style` attribute, which the browser has to report. What has gone wrong is looked at only after these controls, and what the servers wrote and asked once more after their end, because something can go wrong at the last moment too.

**The linter holds them to this.** A file in `end-to-end/` imports only `@playwright/test`, the modules of Node.js except its timers and its test runner, and the files beside it, and no file elsewhere imports that runner. A flow takes `test` from [whole-flow.test-helper.ts](../../end-to-end/whole-flow.test-helper.ts), because the one of Playwright would end no server and watch no page. A test in a file under another name is refused, because it would never run. So are the words `skip`, `only`, `fixme`, `fail`, `slow` and `retries`, on any object, and the names with which Playwright and Node.js set a limit or a pause, such as `timeout`, `actionTimeout` and `waitForTimeout`. [What the linter cannot see](#what-the-linter-cannot-see) names the ways past these rules.

#### Their limits

All limits stand in the configuration. Each is well above what was measured on a Mac whose server looked for new rows as it does on Linux, also with 200 busy processes beside it on 12 threads:

| Limit | For | Longest seen |
| --- | --- | --- |
| 60 seconds | A wait for something that shows, a click, or the opening of a page | 30 seconds for new rows, and 17 for anything else |
| 3 minutes | A whole test, the start of the server included | 78 seconds |

The longest wait is by design: on Linux the server finds a new row only with its [regular sweep](0008-following-transcripts.md), after up to 30 seconds. Rows that belong together are therefore written at once, and each test adds rows only once while its server runs. Nothing runs again after a failure. A failed test writes to the log what each server wrote, what the proxy noted, what each open page shows as text and how long each step took. One that fails only after the end of its servers writes the words of the server that said too much or what the proxy noted, and how long each step took. That has to be enough to find the cause, because the project never runs a failed check again.

**One risk is known.** The second start of the server asks for the port that the first one had, because the open pages know only that address. Another program could take the port in the moment between the two. The system gives out such ports in turn on macOS, and by chance among about 28,000 on Linux. Starting again on the same port works on both systems. On Linux it passed in the first two runs in CI, in about 3 seconds each time. That does not rule out that another program takes the port one day. If the port is taken, the test fails with the words of the command.

#### What they leave behind

Every server is ended and its folder removed after the test, also when the test fails or is interrupted. The clean-up of a test that is interrupted runs beside the test, whose code goes on and can make the folder again. When the process of the test ends, a last step therefore does the same once more. It is also the only clean-up when the process ends without the one of the test. When a signal ends the runner at once, that process goes on for some seconds before it is done.

[end-to-end.test.mjs](../../end-to-end.test.mjs) runs made-up flows with a made-up command to hold this. It waits until such a flow is ready or has ended, however long a busy computer takes for that. Only a flow that hangs is stopped, after 10 minutes, and the error then says so. The file also tests the proxy, that only a stream of events counts as a stream, and that a fault at the last moment fails a flow. It needs neither a build nor a browser and runs with the unit tests.

One case stays open: when the process in which a test runs is itself killed at once, its server goes on, and its folder and that of the browser stay. A person finds the server by its command line, which holds `claude-lens.mjs start --port`, and the folders in the temporary folder of the system by their names: that of the test begins with `claude-lens-end-to-end-`, and that of the browser with `playwright_chromiumdev_profile-`. A server that a person has started with `--port` has the same command line, so make sure that the process has its files open in such a folder before you end it.

### The coverage mark

All the unit, integration and component tests together have to run at least 80% of the lines of each package. No test runs twice for this. `test:unit`, `test:integration` and `test:component` each record which lines their tests ran, in a report in `test-reports/`, which Git ignores. `npm run test:coverage` then adds the reports up and fails below the mark, without running a test. The following diagram shows the steps.

```mermaid
flowchart LR
    unit["test:unit runs the unit tests"] --> unitReport[("unit.json")]
    integration["test:integration runs the integration tests"] --> integrationReport[("integration.json")]
    component["test:component runs the stories"] --> componentReport[("component.json")]
    unitReport --> coverage["test:coverage adds the reports up and holds the mark"]
    integrationReport --> coverage
    componentReport --> coverage
```

`npm test` removes `test-reports/` and then runs the four commands in this order. No report of an earlier run is left to be added up, so it is the one command that tells whether the unit, integration and component tests together reach the mark. `test:coverage` alone removes nothing, because CI downloads the reports before it runs. It uses the reports that are there, so they can be older than the code. The three test commands also show the coverage of their own kind, but hold no mark, because one kind of test is not meant to cover everything.

The tests of the whole flow do not count toward the mark. They run what was built, a shortened script in the browser and compiled files in the server, and Vitest cannot add up what Playwright records of these.

The reports are the `blob` reports of Vitest, which it can merge itself. A line that a unit test and a story both ran counts once. In a `.tsx` file, the browser counts one line more than Node.js does, the first one, which holds what the compiler adds. The mark stands in [vitest.coverage.config.mjs](../../vitest.coverage.config.mjs), which only `test:coverage` uses.

Each package is held to the mark alone, so a well-tested one cannot hide another. The configuration finds the packages by itself, so a new one is held to the mark from its first line of code. `contract` has no line that could run, so it counts for nothing and passes. Every source file counts, also one that no test loads. Only the tests, the stories and the test helpers do not count, and neither does what stands at the root, because it belongs to no package: the configuration, which includes the stand-in for `node:sqlite`, the program that builds, and those that check the build.

## The check of the build

`npm run test:build` checks what was built with four programs. The first loads every entry file that the build made, which is each `index.js` in the `dist/` of a package. It fails when one of them does not load, such as when it needs a package that cannot be loaded with `require` or a file that is missing from `dist/`. It also fails when it finds no entry file in any package. It does not notice a single package without one while another package has some. It loads the files with `require`, as the built server does.

This program runs none of the functions in these files, and it does not see a file that no entry file leads to. It is [load-built-entries.mjs](../../load-built-entries.mjs).

For the web app, [check-built-page.mjs](../../check-built-page.mjs) reads the built page and its styles, as [Web app](0010-web-app.md#what-the-check-of-the-built-page-refuses) explains.

The third one starts the built server, because the tests run the source and not the build. [check-built-server.mjs](../../check-built-server.mjs) runs it four times, each time as a process of its own and on a port that the system gives. All four use one temporary home folder, which holds a made-up transcript, so each also has to start in the folder that the one before it left:

1. The first server has to tell its health, with the hash of a real build, and to serve the page with its policy and the first script of the page. It has to read the transcript, and to tell the title of the session in it and that the session runs. A request then stops it while a page listens to its events, and the stream has to end and not to break off.
2. In the second one, the check writes a text to the console, has Node.js warn of something, and throws an error that nothing catches. Nothing of the three texts may be written, and the server has to end with code 1.
3. A signal stops the third one.
4. Nobody reads what the fourth one writes. It has to stop at a signal like the others.

All but the second have to end with code 0, and what the first three write is compared as a whole. A server that hangs is stopped after two minutes, and none is left running: each ends when the check ends, however that happens. [HTTP server](0012-http-server.md) describes what the check asks for.

The fourth one, [check-built-command.mjs](../../check-built-command.mjs), runs the [command](0014-command-line.md) through the link that `npm ci` makes in `node_modules/.bin/`, so it goes the whole way from the launcher to the server. It starts the server on a port that the system gives, asks for its status, stops it and asks again. It does so twice: first with a server in the terminal, and then with one in the background, which has to warn of a setting that is not known, and whose log it reads at the end. It leaves `claude-lens open` out, because no check may open the browser of the user. While the first server runs, it also asks for the status without reading the answer, and uses the command in a wrong way. What each command writes to the standard output, what it writes to the standard error and the code with which it ends are each compared as a whole, also those of the start. The one exception is the usage, which follows the refusal of a wrong use: only its first line is compared. It first makes sure that the command would use the temporary home folder of the check, because the server would otherwise read and save the sessions of the person who runs it. The environment names a proxy, which has to hear nothing. It has the same limit of two minutes.

This fourth program also ends a server in the background that is left when something goes wrong, by the process ID that its file or the words of the command name. A signal, such as that of Ctrl and C, is one of these cases. When it comes while the server still starts, the program waits up to 10 seconds for the file, because nothing else names the server. It waits at most 5 seconds until a server that it has ended is gone, because in a container whose first process does not look after orphans the process ID can stay. Two cases stay open: a server that takes longer than that, and a check that is itself killed at once. The server then goes on, and its temporary home folder stays. Its command line holds `detached-server.js`, by which a person finds the process and ends it.

The tests of all four programs run with the unit tests. Those of the third use made-up servers with one fault each, and those of the fourth made-up commands.

## The Python scripts

The scripts in `scripts/` that maintain the repository may be written in Python, such as the one that [updates the prices](0019-updating-the-prices.md). A script runs on Python 3.9 or later with the standard library alone, so running one needs no installation. Python 3.9 is what macOS brings along.

Three tools check them: [ruff](https://docs.astral.sh/ruff/) is their linter and formatter, [mypy](https://mypy.readthedocs.io/) checks their types, and [coverage](https://coverage.readthedocs.io/) counts the lines that their tests run. `npm run scripts:install` puts all three into `scripts/.venv`, which Git ignores and no other check looks into. [requirements.txt](../../scripts/requirements.txt) names their exact versions, and those of the five packages that mypy needs, with the hash of every file. A file with another hash is refused, and so is a package that is not named there. The tools need Python 3.11 or later. [install_tools.py](../../scripts/checks/install_tools.py) is the one place that says which Python they get: the first command in its list that is new enough. It never installs a Python.

| Command | What it does |
| --- | --- |
| `npm run test:scripts` | Runs the tests of the bash script, and then those of the Python scripts. It fails when these ran less than 80% of the lines, counted for all Python scripts together and apart from the TypeScript packages. |
| `npm run lint:scripts` | Holds the code to the conventions that ruff can see, such as written types, docblocks and the order of the imports. |
| `npm run format:scripts` | Checks the layout. |
| `npm run typecheck:scripts` | Checks the types of the scripts and of their tests, in the strict mode of mypy. |

The settings of the three tools are in [pyproject.toml](../../scripts/pyproject.toml). ruff sees whether a parameter and a return value have a written type, and mypy checks that the types are right, with no file and no rule left out. It takes the code as Python 3.10, the oldest version that it knows. What Python 3.10 has and 3.9 lacks therefore gets past it, such as a new function of the standard library. ruff finds newer syntax, but nothing finds such a function until the script runs on Python 3.9. mypy also passes over a branch that only an older version runs, such as one below `if sys.version_info < (3, 10):`.

The tests use Python's own `unittest`. They sit beside the code in `test_<file>.py`, and [run_tests.py](../../scripts/checks/run_tests.py) runs them. It fails when a test is skipped or expected to fail, and when it finds none. `unittest` sets no time limit, so the runner sets one of two minutes for all tests together, which normally take a few seconds. Past it, the run ends and shows the line at which it hung. No test reaches the internet, and a test that starts a program gives it a timeout.

As in the TypeScript code, no comment turns off a check. ruff is told to ignore such comments, and the settings of coverage leave it no comment to react to. The formatter and mypy cannot be told, so a test refuses a comment for any of these tools, such as `# type: ignore`. The same test finds a file that uses `unittest` where the runner would not look for it. It also refuses a folder with Python files that has no `__init__.py`, because coverage would leave out a file there that never ran. [source_rules.py](../../scripts/checks/source_rules.py) holds these rules. The decorator `no_type_check` turns the type check off for a function without a comment, and `Any` and `cast` do so for a value. ruff refuses these three names, and the package `typing_extensions`, which has them too. A test holds ruff to this. A value can still be `Any` without the name, such as one from `json.loads` that has no written type.

## The checks in CI

The [code workflow](../../.github/workflows/code.yml) runs on every pull request and has one job for each kind of check: `Type check`, `Lint`, `Format`, `Unit tests`, `Integration tests`, `Component tests`, `Coverage` and `End-to-end tests`. The repository's ruleset requires a check by the name of its job, so the names never change. `Type check` also builds the packages and runs the check of the build, so that a build that fails or does not load is noticed.

`Unit tests`, `Integration tests` and `Component tests` each upload their report as an artifact of the run, which GitHub keeps for one day. A missing report fails the job. `Unit tests` may take 15 minutes and not 5 like most jobs, because a made-up flow [that hangs](#what-they-leave-behind) is stopped only after 10, and the job has to go on until the error has said so. `Component tests` first downloads its browser with `npm run browser:install`. `Coverage` waits for the three jobs, downloads the reports and runs `npm run test:coverage`. When one of them fails, `Coverage` is skipped. GitHub lets a skipped check pass, but the job that failed blocks the merge.

`End-to-end tests` builds the packages itself, downloads the browser and runs the tests of the whole flow. It waits for no other job and uploads nothing, also when it fails: what a failed test has to say stands in its log. Its limit is 10 minutes, so that both tests can reach their own limit and still tell what was wrong.

The [test workflow](../../.github/workflows/test.yml) checks the scripts in four jobs, each of them a required check of its own. All begin with `npm run scripts:install`. Then `Script tests` runs `npm run test:scripts`, `Script lint` runs `npm run lint:scripts`, `Script format` runs `npm run format:scripts`, and `Script type check` runs `npm run typecheck:scripts`. They use the Python that GitHub's runner brings along, because the project [installs none](../decisions/2026-12-26.md#d0126-the-checks-of-the-python-scripts-use-the-python-that-is-already-on-the-machine). When it is older than 3.11, the installation fails and says so.

As with the Markdown linter, the jobs have no path filter and do not run on `master`, for the reasons that [Markdown linting](0002-markdown-linting.md#one-version-and-one-configuration) gives.

The versions of all tools are exact, and [Dependabot](../../.github/dependabot.yml) proposes newer ones. TypeScript stays below version 7 until typescript-eslint supports it.
