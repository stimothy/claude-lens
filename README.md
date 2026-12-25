# claude-lens

claude-lens is a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost, live and as a history. It is built in eight milestones, and the first is done. What exists is a command that starts a local server, opens its page and stops it. The server reads the files in which Claude Code keeps its sessions into a history of its own as they grow, works out what each API call costs from the prices of Claude's models, answers what a page can ask about the sessions and tells it when something changes. A web app lists these sessions, shows what is known of each and how its cost grew, and keeps all of this up to date by itself. The [Roadmap](docs/design/0017-roadmap.md) says what comes next, such as the final look, charts of every call, a start together with a Claude session and statistics over all sessions.

## Status

Nothing has been released, so the tool runs from a checkout of this repository. The repository is set up as a TypeScript monorepo with npm workspaces, and `packages/` holds its four packages: the command line, the server, the web app and the types that they share.

## Setting up

The project needs [Node.js](https://nodejs.org/) 24.15 or later, but not version 25, which Vitest does not support. Install its dependencies, build it and link the command `claude-lens` to your checkout:

```sh
npm ci --ignore-scripts
npm run build
npm link
```

`npm link` puts the command where npm keeps those that are installed for your whole computer.

## Using it

```sh
claude-lens start --detached
claude-lens open
```

The first command starts the server in the background, where it goes on when you close the terminal. The second one opens its page in your browser, usually at `http://127.0.0.1:25367`. The server reads the sessions that Claude Code keeps in `.claude` in your home folder, without changing them, and saves its history in `.claude-lens` beside it. What is saved stays there when the server stops. It adds to the history only while it runs: the next start also reads what Claude Code has written meanwhile, unless Claude Code has deleted it by then.

`claude-lens status` tells whether the server runs and where, and `claude-lens stop` stops it. The server also ends when you restart your computer, and then has to be started again. What a server in the background has to say goes to the file `server.log` in `.claude-lens`. To see it in your terminal instead, run the server there with `claude-lens start`, and stop it with Ctrl and C. Both ways to start it take `--port 4000`, which uses another port for this one time.

To update, stop the server first, because no command works while the tool is being built. Then pull, and install and build again as above. The link stays as it is. [Command line](docs/design/0014-command-line.md) explains the commands and the update.

## Developing

[Contributing](CONTRIBUTING.md#checking-a-change) lists the commands that check a change. The main one, `npm test`, also needs a browser of its own, which `npm run browser:install` downloads, and so does `npm run test:end-to-end`, which tries as a whole what was built. [Workspace and checks](docs/design/0004-workspace-and-checks.md) explains how the build and the checks work, [Web app](docs/design/0010-web-app.md) how the web app does, [HTTP server](docs/design/0012-http-server.md) how the server does, and [Command line](docs/design/0014-command-line.md) how the command does. The repository also holds a script, [wait-for-pr.sh](scripts/wait-for-pr.sh), which waits for the checks and reviews of a pull request and is explained in [Waiting for pull requests](docs/design/0003-waiting-for-pull-requests.md).

## Finding your way around

- The [documentation index](docs/README.md) lists the project's documentation.
- [Contributing](CONTRIBUTING.md) explains how to open an issue or propose a change.
- The [security policy](SECURITY.md) explains how to report a vulnerability privately.
- The [code of conduct](CODE_OF_CONDUCT.md) applies to everyone who takes part.

## License

This project is available under the [MIT license](LICENSE).
