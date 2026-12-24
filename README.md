# claude-lens

This project is at its very start. What it will do is still to be defined, and this page will describe it once that is settled.

## Status

There is no software to install or run yet, and nothing has been released. How to build, test and run the project is still to be defined. For now the repository holds only documentation, project files and one script.

Two commands check a change:

- A Markdown linter checks the documentation. Install it with `npm ci --ignore-scripts` and run it with `npm run lint:md`, as [Contributing](CONTRIBUTING.md#proposing-a-change) explains.
- `npm run test:scripts` tests the script [wait-for-pr.sh](scripts/wait-for-pr.sh), which waits for the checks and reviews of a pull request. The tests need bash and [jq](https://jqlang.org/). [Waiting for pull requests](docs/design/0003-waiting-for-pull-requests.md) explains how the script works.

## Finding your way around

- The [documentation index](docs/README.md) lists the project's documentation.
- [Contributing](CONTRIBUTING.md) explains how to open an issue or propose a change.
- The [security policy](SECURITY.md) explains how to report a vulnerability privately.
- The [code of conduct](CODE_OF_CONDUCT.md) applies to everyone who takes part.

## License

This project is available under the [MIT license](LICENSE).
