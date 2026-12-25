# claude-lens

claude-lens is going to be a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost: their context, their tokens and their cost over time, live and as a history. The project is at its very start. What is built so far is a local server that reads the files in which Claude Code keeps its sessions into a history of its own as they grow, works out what each API call costs from the prices of Claude's models, answers what a page can ask about the sessions and tells it when something changes, and a web app that lists these sessions but does not update by itself yet. No command starts the server yet. The [design study](docs/study/S0001-product-architecture-and-roadmap.md) sets out what is planned.

## Status

There is no tool to run yet, and nothing has been released. The repository is set up as a TypeScript monorepo with npm workspaces, and `packages/` holds its first three packages: the server, the web app and the types that the two share.

## Setting up

The project needs [Node.js](https://nodejs.org/) 24.15 or later, but not version 25, which Vitest does not support. Install its dependencies and build it:

```sh
npm ci --ignore-scripts
npm run build
```

[Contributing](CONTRIBUTING.md#checking-a-change) lists the commands that check a change. The main one, `npm test`, also needs a browser of its own, which `npm run browser:install` downloads. [Workspace and checks](docs/design/0004-workspace-and-checks.md) explains how the build and the checks work, [Web app](docs/design/0010-web-app.md) how the web app does, and [HTTP server](docs/design/0012-http-server.md) how the server does. The repository also holds a script, [wait-for-pr.sh](scripts/wait-for-pr.sh), which waits for the checks and reviews of a pull request and is explained in [Waiting for pull requests](docs/design/0003-waiting-for-pull-requests.md).

## Finding your way around

- The [documentation index](docs/README.md) lists the project's documentation.
- [Contributing](CONTRIBUTING.md) explains how to open an issue or propose a change.
- The [security policy](SECURITY.md) explains how to report a vulnerability privately.
- The [code of conduct](CODE_OF_CONDUCT.md) applies to everyone who takes part.

## License

This project is available under the [MIT license](LICENSE).
