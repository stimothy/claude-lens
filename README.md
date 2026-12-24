# claude-lens

claude-lens is going to be a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost: their context, their tokens and their cost over time, live and as a history. The project is at its very start: only the following of the files in which Claude Code keeps its sessions, the reading of their single rows, the prices of Claude's models, the calculation of what one API call costs, the saving of a session in a history of its own and an empty frame of the web app are built, and nothing uses them yet. The [design study](docs/study/S0001-product-architecture-and-roadmap.md) sets out what is planned.

## Status

There is no tool to run yet, and nothing has been released. The repository is set up as a TypeScript monorepo with npm workspaces, and `packages/` holds its first two packages, the server and the web app.

## Setting up

The project needs [Node.js](https://nodejs.org/) 24.15 or later, but not version 25, which Vitest does not support. Install its dependencies and build it:

```sh
npm ci --ignore-scripts
npm run build
```

[Contributing](CONTRIBUTING.md#checking-a-change) lists the commands that check a change. The main one, `npm test`, also needs a browser of its own, which `npm run browser:install` downloads. The tests of one part of the web app run with `npx vitest run --config vitest.component.config.mjs <file>`, where the file is one that ends in `.stories.tsx`. [Workspace and checks](docs/design/0004-workspace-and-checks.md) explains how the build and the checks work, and [Web app](docs/design/0010-web-app.md) how the web app does. The repository also holds a script, [wait-for-pr.sh](scripts/wait-for-pr.sh), which waits for the checks and reviews of a pull request and is explained in [Waiting for pull requests](docs/design/0003-waiting-for-pull-requests.md).

## Finding your way around

- The [documentation index](docs/README.md) lists the project's documentation.
- [Contributing](CONTRIBUTING.md) explains how to open an issue or propose a change.
- The [security policy](SECURITY.md) explains how to report a vulnerability privately.
- The [code of conduct](CODE_OF_CONDUCT.md) applies to everyone who takes part.

## License

This project is available under the [MIT license](LICENSE).
