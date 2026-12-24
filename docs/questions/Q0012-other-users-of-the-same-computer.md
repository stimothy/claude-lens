---
id: "Q0012"
area: Security
question: "Should the server shut out other users and programs of the same computer?"
rank: R1
priority: P4
raisedBy: Quartermaster
createdAt: 2026-12-24T20:14:41Z
---

# Other users of the same computer

## Context

The server listens on `127.0.0.1` and keeps out the pages of other sites, as [HTTP server](../design/0012-http-server.md#what-the-checks-do-not-keep-out) describes. The address `127.0.0.1` belongs to every user and every program of the computer, and the server asks for no secret. Another user who is signed in to the same computer, or a program that runs there, can therefore read what the server serves and stop it. The data folder itself is open to the user alone.

## Details

Today the server serves the web app and its health, and can be stopped. The API of the sessions, which comes next, serves what the history holds of the user's sessions: titles, prompts, costs and paths. The Commander said that the security of the tool is that it runs and works locally, and uses it on a computer of their own. Who may reach the server is a decision about security, so it is the Commander's alone. Nothing waits for the answer, but a secret is cheaper to add before the command line and the session API are built around requests without one.

## Options

- **A. No secret.** The Quartermaster suggests this option for a computer that one person uses: the server stays as simple as it is, and nothing can be lost or go stale. Another user of the same computer can read the sessions through the server.
- **B. A secret for every request.** The server makes a secret at its start and keeps it in the data folder, which only the user can read. The command line hands it to the browser when it opens the page, and a cookie carries it after that. It shuts out other users and costs a page that cannot be opened by typing its address alone.
- **C. A secret for the stop alone.** Other users can still read, but only the user can stop the server. It protects the smaller harm and leaves the larger one.
