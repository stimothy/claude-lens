# Contributing to claude-lens

Thanks for your interest in contributing. By taking part, you agree to follow the
[code of conduct](CODE_OF_CONDUCT.md).

## Issues

- Search the [existing issues](https://github.com/stimothy/claude-lens/issues)
  before opening a new one.
- Use the bug report or feature request form.
- For a large change, open an issue to discuss it before you write the code.
- Report vulnerabilities through the [security policy](SECURITY.md), never in a
  public issue.
- Remove secrets and private content from any Claude session data you share.

## Pull requests

1. Fork the repository and create a branch from `master`.
2. Make your change, keeping it to one topic.
3. Run the checks below.
4. Open a pull request against `master` and fill in the template.

Before a pull request can be merged:

- The `Markdown lint` check must pass.
- The branch must be up to date with `master`.
- All review conversations must be resolved.
- A [code owner](.github/CODEOWNERS) must approve it, unless the code owner is the
  author.

Pull requests are squash merged, so the branch becomes a single commit on `master`.

## Checks

Markdown is linted with
[markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2), configured in
[.markdownlint-cli2.yaml](.markdownlint-cli2.yaml). With Node.js installed, run it
from the repository root:

```sh
npx markdownlint-cli2
```

Many problems can be fixed automatically:

```sh
npx markdownlint-cli2 --fix
```

## License

Contributions are licensed under the [MIT License](LICENSE).
