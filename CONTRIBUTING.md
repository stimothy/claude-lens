# Contributing

Thank you for your interest in this project. It is at its very start, and what it will do is still to be defined, so this guide covers only what is already settled. Everyone who takes part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

## Opening an issue

Search the [existing issues](https://github.com/stimothy/claude-lens/issues) first. If yours is not there, [open a new one](https://github.com/stimothy/claude-lens/issues/new/choose) with the bug report or feature request form, or a blank issue if neither fits.

Never report a security vulnerability in an issue. Follow the [security policy](SECURITY.md) instead.

## Proposing a change

For anything larger than a small fix, open an issue first, so that the idea can be discussed before you spend time on it.

1. Fork the repository and create a branch in your fork.
2. Make your change, and keep it to one topic. Update any documentation the change affects. Code follows the project's [code conventions](.claude/code-conventions/README.md), and documentation follows its [documentation rules](.claude/rules/documentation.md).
3. If you changed a Markdown file, lint it. This needs [Node.js](https://nodejs.org/) 22 or later. Install the linter once, then run it:

   ```sh
   npm ci --ignore-scripts
   npm run lint:md
   ```

   `npm run lint:md:fix` fixes what can be fixed automatically. The same check runs on every pull request, and it must pass on a branch that contains the latest `master` before the pull request can merge. That means the latest `master` of this repository, not of your fork, which may be behind, so bring your branch up to date by running these commands with it checked out (merging instead of rebasing is fine too):

   ```sh
   git fetch https://github.com/stimothy/claude-lens.git master
   git rebase FETCH_HEAD
   git push --force-with-lease origin HEAD
   ```

4. Open a pull request against `master` and fill in the template. Write its title in the [Conventional Commits](https://www.conventionalcommits.org/) form, such as `docs: explain the setup`. Pull requests are squash merged, so the title becomes the commit message.
5. Answer the review comments. Every review conversation must be resolved before the pull request can be merged.

The `master` branch changes only by pull request. The maintainer, [@stimothy](https://github.com/stimothy), decides whether a pull request is valid, and reviews, approves and merges it.

## Development setup

The Markdown linter is the only tool the project uses so far. How to build, test and run the project is still to be defined, together with what it will do.

## Finding your way around

The [documentation index](docs/README.md) lists the project's documentation.

The maintainer develops this project with the [Claude War Table](.claude/war-table/README.md), a team of AI agents. You do not need to use it to contribute.

## License

By contributing, you agree that your contributions are licensed under the project's [MIT license](LICENSE).
