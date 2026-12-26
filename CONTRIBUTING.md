# Contributing

Thank you for your interest in this project. The first of its eight milestones is done, and the [Roadmap](docs/design/0017-roadmap.md) says what comes next. This guide covers what is settled so far. Everyone who takes part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

## Opening an issue

Search the [existing issues](https://github.com/stimothy/claude-lens/issues) first. If yours is not there, [open a new one](https://github.com/stimothy/claude-lens/issues/new/choose) with the bug report or feature request form, or a blank issue if neither fits.

Never report a security vulnerability in an issue. Follow the [security policy](SECURITY.md) instead.

## Proposing a change

For anything larger than a small fix, open an issue first, so that the idea can be discussed before you spend time on it.

1. Fork the repository and create a branch in your fork.
2. Make your change, and keep it to one topic. Update any documentation the change affects. Code follows the project's [code conventions](.claude/code-conventions/README.md), and documentation follows its [documentation rules](.claude/rules/documentation.md).
3. Run the checks that your change affects, as [Checking a change](#checking-a-change) explains. The same checks run on every pull request, and the required ones must pass on a branch that contains the latest `master` before the pull request can merge.
4. Open a pull request against `master` and fill in the template. Write its title in the [Conventional Commits](https://www.conventionalcommits.org/) form, such as `docs: explain the setup`. Pull requests are squash merged, so the title becomes the commit message.
5. Answer the review comments. Every review conversation must be resolved before the pull request can be merged.

The `master` branch changes only by pull request. The maintainer, [@stimothy](https://github.com/stimothy), decides whether a pull request is valid, and reviews, approves and merges it.

## Development setup

The project needs [Node.js](https://nodejs.org/) 24.15 or later, but not version 25, which Vitest does not support. Install the dependencies with the first command, and build the packages with the second:

```sh
npm ci --ignore-scripts
npm run build
```

`npm test` also shows the parts of the web app in a real browser, and `npm run test:end-to-end` opens the built app in it. Download that browser once, and again when the version of Playwright changes:

```sh
npm run browser:install
```

It fetches Chromium without its window, about 230 MB on disk, and puts it where Playwright keeps its browsers, by default in your home folder. The variable `PLAYWRIGHT_BROWSERS_PATH` names another folder, for this command and for everything that uses the browser. After a change of the logo, `npm run icon:make` draws the icon of the browser's tab anew in it, as [Frame of the web app](docs/design/0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab) explains.

The scripts in `scripts/` run without any setup. The tools that check them need Python 3.11 or later and go into a folder of their own, `scripts/.venv`:

```sh
npm run scripts:install
```

The command looks for a Python that is new enough among those on your computer and installs none. Run it again when `scripts/requirements.txt` has changed.

To run your build, link the command once with `npm link` and use it as the [README](README.md#using-it) describes. It reads your real sessions and saves its history in your home folder. To try a change without touching that, name another home folder and let the system choose a port:

```sh
HOME=/tmp/claude-lens-trial node_modules/.bin/claude-lens start --port 0
```

The other commands find that server with the same `HOME`. One that you start with `--detached` goes on until you stop it. After a change, build again, or the command warns that its build is old.

To look at the parts of the web app and try them by hand, start Storybook, which shows each of them in every state that has a story:

```sh
npm run storybook
```

Then open `http://localhost:6006` in your browser. Only your own computer can reach this page. Storybook itself fetches news from its makers when the page is opened, and keeps its settings in the folder `.storybook` in your home folder, as [Stories and component tests](docs/design/0018-stories-and-component-tests.md#what-storybook-sends-and-loads) explains.

### Checking a change

| Command | What it checks | Fixes what it can |
| --- | --- | --- |
| `npm run typecheck` | The types of the code and its tests | |
| `npm run lint` | The code against the project's conventions | `npm run lint:fix` |
| `npm run format` | The layout of every file except Markdown | `npm run format:fix` |
| `npm test` | The unit, integration and component tests, with the four commands below; needs the browser | |
| `npm run test:unit` | The unit tests, and the import boundaries of the linter | |
| `npm run test:integration` | The integration tests | |
| `npm run test:component` | The components of the web app, in the browser | |
| `npm run test:coverage` | That the last run of all three kinds of tests ran at least 80% of the lines of each package | |
| `npm run test:build` | That what `npm run build` made can be loaded, that the built web app loads nothing from outside, that the built server starts, answers and stops, and that the command `claude-lens` runs it, in the terminal and in the background; run the build first | |
| `npm run test:end-to-end` | That what `npm run build` made works as a whole, from the files of a session to the pages in the browser; run the build first; needs the browser | |
| `npm run lint:md` | The Markdown files | `npm run lint:md:fix` |
| `npm run test:scripts` | The scripts in `scripts/`, and that the tests ran at least 80% of the lines of the Python ones; needs bash, [jq](https://jqlang.org/) and `npm run scripts:install` | |
| `npm run lint:scripts` | The Python scripts against the project's conventions; needs `npm run scripts:install` | `npm run lint:scripts:fix` |
| `npm run format:scripts` | The layout of the Python scripts; needs `npm run scripts:install` | `npm run format:scripts:fix` |
| `npm run typecheck:scripts` | The types of the Python scripts and their tests; needs `npm run scripts:install` | |

While you work on one test, `npx vitest run <file>` runs only that file and leaves the mark of 80% out. For a component test, it is `npx vitest run --config vitest.component.config.mjs <file>`, and for a test of the whole flow `npx playwright test <file>`.

A unit test sits beside the code it tests, in `<file>.test.ts`. An integration test uses something real outside the code, such as a database or a folder, and is named `<file>.integration.test.ts`. Only an integration test may open a database. A component of the web app is tested by its stories, which stand beside it in `<file>.stories.tsx`, as [Stories and component tests](docs/design/0018-stories-and-component-tests.md) explains. A test of the whole flow stands in `end-to-end/`, in `<flow>.end-to-end.test.ts`. It knows the tool only from the outside, and has [rules of its own](docs/design/0004-workspace-and-checks.md#the-tests-of-the-whole-flow). A test under another name is never run, so the linter refuses it. [Workspace and checks](docs/design/0004-workspace-and-checks.md) explains this and the rules of the linter, among them which file may import which.

## Finding your way around

The [documentation index](docs/README.md) lists the project's documentation.

The maintainer develops this project with the [Claude War Table](.claude/war-table/README.md), a team of AI agents. You do not need to use it to contribute.

## License

By contributing, you agree that your contributions are licensed under the project's [MIT license](LICENSE).
