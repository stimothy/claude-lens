---
id: "0003"
title: Waiting for pull requests
description: "How the script that waits for a pull request works, how the CodeRabbit process uses it, the commands for review threads, and how the script is tested."
createdAt: 2026-12-24T05:39:52Z
updatedAt: 2026-12-24T20:07:31Z
---

# Waiting for pull requests

[CodeRabbit](https://coderabbit.ai) is a service that reviews every pull request of this repository. The checks run after each push, CodeRabbit's review comes minutes after the pull request is marked ready, and its answers come after a reply to its comments. Whoever handles a pull request therefore has to wait several times before it can merge. The script [wait-for-pr.sh](../../scripts/wait-for-pr.sh) does each of these waits: it asks GitHub about the pull request at intervals, and ends with a short answer once the awaited condition is met.

The steps to follow, including how to answer CodeRabbit's comments, are set out under "CodeRabbit process" in [CLAUDE.md](../../CLAUDE.md#coderabbit-process). This document explains how the script works and where it fits in that process.

## Modes

The script is called with the number of the pull request and a mode, and optionally with a timeout in seconds. Each mode waits for one thing:

| Mode | Waits until | Prints on success | Default timeout |
| --- | --- | --- | --- |
| `coderabbit` | CodeRabbit has written a comment or a review. | `reviewing`, or `rate-limited` when CodeRabbit posted its [notice](#rate-limit-notices) that a limit is reached | 30 minutes |
| `checks` | No check is pending. | `pass` | 1 hour |
| `answered` | Every thread that CodeRabbit opened is resolved, or has a comment by CodeRabbit as its last one, or has a reaction by CodeRabbit on its last comment. | `answered`, and the number of threads | 1 hour |
| `approved` | CodeRabbit's latest review that approves or requests changes is an approval. | `approved` | 1 hour |
| `ready` | The pull request passes the merge gate. | `ready` | 1 hour |

The `ready` mode checks every condition of the merge gate that GitHub can answer: the pull request is not a draft, no review thread is unresolved, the review decision is not a request for changes, every check has passed or was skipped, and GitHub reports the merge state as clean. A clean merge state includes that the branch contains the latest `master`, because the repository's ruleset requires it. The script looks at every check, not only at the required ones.

## How a wait ends

The result goes to the standard output and the progress to the standard error output, so that a caller can read the result alone. The exit code tells how the wait ended:

| Exit code | Meaning |
| --- | --- |
| 0 | The awaited condition was met. |
| 1 | A check failed or was cancelled, in which case the script prints `fail` and the names of those checks. Or the pull request is not open and the condition is not met, in which case it prints `merged` or `closed`. Or the `ready` mode finds a draft, and prints `draft`. Errors also end with this code: a wrong call, a pull request that does not exist, lookups that keep failing, or a list that is too long to read. |
| 2 | The timeout elapsed first, and the script prints `timeout`. |
| 3 | In the `ready` mode, the branch is behind `master`, and the script prints `behind`. Waiting cannot solve this, so the script stops at once and the branch has to be rebased. |

Nothing more is expected to happen on a pull request that is merged or closed, so every mode stops at once when it finds the awaited condition unmet and the pull request no longer open. A condition that is already met still counts: the `approved` mode prints `approved` for a merged pull request that CodeRabbit approved. The `ready` mode is the exception. It looks at the state before anything else, even before it asks for the checks, because a pull request that is not open can never merge, whatever its checks and its branch look like.

The `ready` mode also stops at once for a draft. GitHub can report the merge state of a draft as clean, but waiting does not turn a draft into a pull request that is ready for review. The other modes work on a draft as on any other pull request, so the `checks` mode waits for the checks of a draft.

## Polling

The script asks GitHub again after 5 seconds, then doubles the pause after each attempt until it reaches 60 seconds. A quick answer is therefore noticed quickly, and a long wait costs few requests.

A lookup can fail for a moment, so the script tries again at the next attempt and gives up only after three failures in a row. If the timeout elapses right after a failed lookup, the script reports an error instead of `timeout`, because it does not know the state of the pull request at that moment.

One request reads at most the first 100 comments, reviews and threads, and the first 50 reactions on the last comment of a thread. If a list that the mode depends on is longer, the script stops with an error rather than answer from an incomplete list.

## Rate-limit notices

When CodeRabbit's limit is reached, it posts a comment instead of a review. After a few HTML comments, which GitHub does not show, that comment opens with a warning mark, `> [!WARNING]`, and the heading `Review limit reached`. The script answers `rate-limited` only for a comment of this form, and also accepts the heading `Rate limit exceeded` in it. A review that mentions a limit, or that quotes the notice further down, is a review like any other. If CodeRabbit changes the form of its notice, the mode prints `reviewing` instead, and the merge gate still decides whether the pull request can merge.

## Drafts

Pull requests in this repository are opened as drafts, and CodeRabbit does not review a draft. It posts a comment that says so within seconds, and replaces the text of that comment once the pull request is marked ready for review. The `coderabbit` mode skips this notice, because no review follows it. It recognizes the notice by the same form as the one about the limit, here with the mark `> [!IMPORTANT]` and the heading `Draft PR not reviewed`, so a review that quotes the heading still counts as a review. If CodeRabbit changes the form of this notice, the mode prints `reviewing` although no review is coming, and the `ready` mode still prints `draft`. The wait is therefore useful only from the moment the pull request is marked ready. Started on a pull request that stays a draft, it runs into its timeout.

## Emoji answers

CodeRabbit sometimes answers a reply only with an emoji, which is a reaction on the last comment of the thread. The `answered` mode counts that as an answer. GitHub names CodeRabbit differently in the two places: its comments and reviews come from `coderabbitai`, and its reactions from `coderabbitai[bot]`. The script therefore looks for the second name among the reactions, and for the first everywhere else.

## Where the CodeRabbit process uses it

The diagram shows the path of a pull request from the moment it is ready for review until it merges, with the mode that the agent runs at each wait.

```mermaid
flowchart TD
    ready["Agent marks the pull request ready for review"] --> first["Agent waits in the coderabbit mode"]
    first -->|"rate-limited or timeout"| gate["Agent confirms the merge gate in the ready mode"]
    first -->|"reviewing"| review["CodeRabbit reviews the change, and the agent waits in the checks mode"]
    review -->|"no findings"| approves["CodeRabbit approves"]
    review -->|"findings"| replies["Agent validates each comment, fixes the valid ones and replies to every thread"]
    replies --> answered["Agent waits in the answered mode"]
    answered -->|"CodeRabbit pushes back"| replies
    answered -->|"all threads resolved, changes still requested"| asks["Agent asks CodeRabbit to approve and waits in the approved mode"]
    answered -->|"all threads resolved, no changes requested"| gate
    answered -->|"CodeRabbit accepts a declined finding but leaves the thread open"| replies
    asks --> gate
    approves --> gate
    gate --> merge["Agent merges"]
```

The word `reviewing` means only that a review is coming, and the review itself arrives minutes later. The agent waits for it in the `checks` mode, because CodeRabbit has a check of its own that ends a few seconds after its review. That check was seen pending during the review of the pull request that added this script. The `answered` mode tells something only after the review has arrived and the agent has replied to its threads. Before that, it succeeds at once: there are no threads yet, or the last comment of each is still CodeRabbit's own.

A wait in the `answered` mode can also end while a thread is still open. CodeRabbit may accept in words that a finding was declined, and leave the thread unresolved. That counts as a round of the thread, like a pushback: the agent replies again and waits again in the `answered` mode. After the third round the agent replies that it bypasses the thread and resolves it. From there the path is the same as for threads that CodeRabbit resolved, including the request to approve if changes are still requested.

A thread goes through the loop at most three times. After the third round, the agent replies that it bypasses the thread, resolves it and tells the Commander.

## Commands for review threads

The process asks the agent to read every review thread, to reply to it and, after the third round, to resolve it. The GitHub CLI has no command of its own for threads, and `gh pr view <n> --comments` leaves out the comments on lines of code. The threads are therefore reached through `gh api graphql`. Run the commands inside a checkout of the repository, because `gh` fills in `{owner}` and `{repo}` from it.

This command lists every thread of a pull request, with its ID, whether it is resolved, its file and its first 100 comments. Put the number of the pull request in place of `<n>`:

```bash
gh api graphql --paginate -F owner='{owner}' -F repo='{repo}' -F pr=<n> -f query='
  query($owner: String!, $repo: String!, $pr: Int!, $endCursor: String) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $pr) {
        reviewThreads(first: 50, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id
            isResolved
            path
            comments(first: 100) { nodes { author { login } body } }
          }
        }
      }
    }
  }' --jq '.data.repository.pullRequest.reviewThreads.nodes[]
    | "\(.id) resolved=\(.isResolved) \(.path)", (.comments.nodes[] | "\(.author.login): \(.body)")'
```

The other two commands change the pull request, and take the ID of a thread from that list. This one replies to a thread. Put the reply between the two `REPLY` lines, where it goes in unchanged, whatever quotes, backticks or dollar signs it holds:

```bash
gh api graphql -f thread='<thread-id>' -F body=@- -f query='
  mutation($thread: ID!, $body: String!) {
    addPullRequestReviewThreadReply(input: {pullRequestReviewThreadId: $thread, body: $body}) {
      comment { url }
    }
  }' <<'REPLY'
<reply>
REPLY
```

The shell ends the reply at the first line that holds only the word `REPLY`, and runs what follows as commands. If the reply itself holds such a line, write it to a file outside the repository with an editor or a tool that writes files. Then give `-F body=@<file>` in place of `-F body=@-`, and leave out `<<'REPLY'` and the lines after it.

This one resolves a thread, which the process allows only after the third round:

```bash
gh api graphql -f thread='<thread-id>' -f query='
  mutation($thread: ID!) {
    resolveReviewThread(input: {threadId: $thread}) {
      thread { isResolved }
    }
  }'
```

The first command was run against this repository. The other two were not run when this section was written, because they write to GitHub. Only the names of their inputs were checked against GitHub's API.

## Requirements

The script needs only bash, the usual command line tools and the [GitHub CLI](https://cli.github.com/), signed in to an account that can read the repository. It works with the old bash 3.2 that macOS ships.

## Tests

The tests are in [wait-for-pr.test.sh](../../scripts/wait-for-pr.test.sh), beside the script. They are written in plain bash, so the project needs no test framework for them. Calling the file directly runs them, and so does `npm run test:scripts`, together with the tests of [the Python scripts](0004-workspace-and-checks.md#the-python-scripts). They need bash and [jq](https://jqlang.org/), which GitHub's runners already have.

The script itself runs unchanged in the tests, against two stand-ins. A fake `gh` answers with data that each test prepares, so no test reaches GitHub. It passes that data through the script's own jq expressions, so the tests cover how the script reads GitHub's answers as well as what it does with them. The fake refuses a call that does not ask GitHub for the main fields the script reads, so a request that loses one of them fails the tests. A fake clock moves only when the script sleeps, so a wait of an hour takes no time.

The [test workflow](../../.github/workflows/test.yml) runs the tests on every pull request, in a job named `Script tests`. The ruleset requires this check.
