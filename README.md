# claude-lens

claude-lens is a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost, live and as a history. It is built in eight milestones, and the first two are done. What exists is a command that starts a local server, opens its page and stops it. The server reads the files in which Claude Code keeps its sessions into a history of its own as they grow, works out what each API call costs from the prices of Claude's models, answers what a page can ask about the sessions and tells it when something changes. A web app lists these sessions, shows what is known of each and how its cost grew, and keeps all of this up to date by itself. A page for the settings holds the theme and the color vision, and shows the context window and the auto-compact window of each model in Claude Code, and how large the history is. The [Roadmap](docs/design/0017-roadmap.md) says what comes next, such as charts of every call, a start together with a Claude session and statistics over all sessions.

## Status

Nothing has been released, so the tool runs from a checkout of this repository. The repository is set up as a TypeScript monorepo with npm workspaces, and `packages/` holds its four packages: the command line, the server, the web app and the types that they share.

## Setting up

The project needs [Node.js](https://nodejs.org/) 24.15 or later, but not version 25, which Vitest does not support. Install its dependencies, build it and link the command `claude-lens` to your checkout:

```sh
npm ci --ignore-scripts
npm run build
npm link
```

The build prints warnings about `"use client"` and about the size of a file, which are harmless. The build has failed when it says "The build has failed." at its end. It has failed too when it ends with an error of another kind, which is rare, such as one about a disk that is full. Otherwise it has worked.

`npm link` puts the command where npm keeps those that are installed for your whole computer. If you do not want that, leave it out and run `node_modules/.bin/claude-lens` in the checkout in place of `claude-lens`.

## Using it

```sh
claude-lens start --detached
claude-lens open
```

The first command starts the server in the background, where it goes on when you close the terminal. The second one opens its page in your browser, usually at `http://127.0.0.1:25367`. The server reads the sessions that Claude Code keeps in `.claude` in your home folder, without changing them, and saves its history in `.claude-lens` beside it. What is saved stays there when the server stops. It can also open Claude Code's own `settings.json` in `.claude`, and takes only the settings for auto-compact from it, which the page "Settings" shows. It adds to the history only while it runs: the next start also reads what Claude Code has written meanwhile, unless Claude Code has deleted it by then. The server looks for sessions only in `.claude` in your home folder, so it finds none that Claude Code keeps in another folder because `CLAUDE_CONFIG_DIR` is set.

The page shows two main figures for each session. **BITE** stands for Base Input Token Equivalent: it weights each token by its price relative to a token of uncached input, so a session with a BITE of 3,600 costs as much as 3,600 tokens of uncached input would. This makes sessions comparable whatever their model. **Cost** is what the tokens cost at the prices of the API, without the charge for web searches. If you have a subscription, it is an estimate and not what you paid. A session that you branched in Claude Code shows only the calls that were made in it, and its page leads to the session that you branched it from. After a rewind, the calls of the turns that were rewound away still count. The link "What BITE and Cost mean" above the list leads to a page that says this too.

The link "Settings" at the top leads to the choice of the look: a light or a dark theme, or the one of your system, each also in colors for protan, deutan and tritan vision. The button with a sun and a moon opens the same choices on every page. Your browser keeps them, so another browser or another port begins anew.

`claude-lens status` tells whether the server runs and where, and `claude-lens stop` stops it. The server also ends when you restart your computer, and then has to be started again. What a server in the background has to say goes to the file `server.log` in `.claude-lens`. To see it in your terminal instead, run the server there with `claude-lens start`, and stop it with Ctrl and C. Both ways to start it take `--port 4000`, which uses another port for this one time. To use another port at every start, write a file `settings.json` that holds, for example, `{"port": 4000}` into the folder `.claude-lens` in your home folder.

To update, stop the server first, because no command works while the tool is being built. Then pull, and install and build again as above. The link stays as it is. [Command line](docs/design/0014-command-line.md) explains the commands and the update.

## What it keeps, and how to remove it

Besides figures, names and paths, the history keeps four kinds of text from your sessions: the first prompt of each session, its titles, its recaps and the descriptions of its agents. They stay there after Claude Code has deleted its own transcript of the session. On macOS and Linux, claude-lens closes the folder `.claude-lens` to every other user of the computer.

After an update, claude-lens sometimes has to change how its history is stored. It copies the history before that into the folder `backups` in `.claude-lens`, says where the copy is, and keeps the newest two copies. If claude-lens is killed meanwhile, more can stay, as a rule at most two whose names end in `.unconfirmed` or `.unfinished`, until it has changed the history once without an interruption. Each is about as large as the history itself, and still holds the four kinds of text as they were on its day, also those that the history has replaced or erased since. The first start after such an update can take half a minute or longer when the history is large. You can delete the copies, or the whole folder `backups`, whenever you like.

### Going back to a copy

If the history turns out to be damaged after an update, you can go back to a copy. The commands are those for macOS and Linux, in the shells zsh and bash.

1. Stop the server with `claude-lens stop`.
2. Move `history.db` into a new folder inside `.claude-lens`, together with the files `history.db-wal`, `history.db-shm` and `history.db-journal`, whichever are there. Delete none of them, because `history.db-wal` can hold what was saved last. Leave none of them behind either, because SQLite would mix it into the copy and could damage it. Outside of `.claude-lens`, other users of the computer could read them. These commands do it, and name the new folder after the time:

   ```sh
   cd ~/.claude-lens
   aside=set-aside-$(date +%Y-%m-%dT%H-%M-%S)
   mkdir "$aside" && mv history.db* "$aside"/
   ```

3. Choose a copy in `backups`. Its name tells when it was made, in UTC: at a start after an update, just before the history was changed. Take the newest one from before the damage. If an earlier update than the last one did the damage, that is an older copy. One whose name ends in `.unconfirmed` is as good as any other, but take none that ends in `.unfinished`. If you take another one although there is one that ends in `.unconfirmed`, first copy that one into the new folder too, because the next update removes it from `backups`.
4. Copy the file to `.claude-lens` and name it `history.db`, with its name in place of `NAME_OF_THE_COPY`. Copy it rather than move it, so that it stays in `backups`:

   ```sh
   cd ~/.claude-lens
   cp -n backups/NAME_OF_THE_COPY history.db
   ```

   If the command says that there is no such file, enter it again with the right name. If you copied another one than you meant, or anything else goes wrong, begin again with step 2, which moves what is there into another new folder. The command alone never replaces a `history.db` that is there, and does not always say so.
5. Go back to the version of claude-lens that ran before the copy was made, because a newer one would change the copy in the same way. [Finding the version of a copy](#finding-the-version-of-a-copy) tells how to get its commit. Put that in place of `COMMIT`, in your checkout:

   ```sh
   git switch --detach COMMIT && npm ci --ignore-scripts && npm run build
   ```

6. Start the server again, but only if the last command went through. Otherwise the newer version is still there.

Once a corrected version is out, stop the server, run `git switch master`, and update as usual. You can delete the folders whose names begin with `set-aside-` when you no longer need them. They hold the same kinds of text as the history. [The way back](docs/design/0006-database-and-configuration.md#the-way-back) explains what you can lose.

#### Finding the version of a copy

In your checkout, this command lists what you had there and when, the newest first. Its times are in UTC, like the time in the name of the copy:

```sh
TZ=UTC git reflog --date=iso-local
```

1. From the top, find the first line that is older than the copy that you chose. It is usually the `pull` of the update after which the copy was made.
2. If that line says `pull`, go down past it, and also past each `pull` right below it after which the server did not run.
3. Look at the line that you have reached. If it says `checkout: moving from … to master`, as it can when you have gone back to a copy before, the commit is what stands after `from`. Otherwise it is what the line begins with.

### Removing the history

To remove the history, stop the server with `claude-lens stop` first, and then delete the folder `.claude-lens` in your home folder. This also deletes the copies, your settings and the log. If you start claude-lens again, it reads the sessions that Claude Code still has, but those whose transcripts Claude Code has deleted are lost for good.

## Developing

[Contributing](CONTRIBUTING.md#checking-a-change) lists the commands that check a change. The main one, `npm test`, also needs a browser of its own, which `npm run browser:install` downloads, and so does `npm run test:end-to-end`, which tries as a whole what was built. [Workspace and checks](docs/design/0004-workspace-and-checks.md) explains how the build and the checks work, [Web app](docs/design/0010-web-app.md) how the web app does, [HTTP server](docs/design/0012-http-server.md) how the server does, and [Command line](docs/design/0014-command-line.md) how the command does. The repository also holds two scripts. [wait-for-pr.sh](scripts/wait-for-pr.sh) waits for the checks and reviews of a pull request, as [Waiting for pull requests](docs/design/0003-waiting-for-pull-requests.md) explains. [update_model_prices.py](scripts/update_model_prices.py) brings the prices of Claude's models up to date, as [Updating the prices](docs/design/0019-updating-the-prices.md) explains.

## Finding your way around

- The [documentation index](docs/README.md) lists the project's documentation.
- [Contributing](CONTRIBUTING.md) explains how to open an issue or propose a change.
- The [security policy](SECURITY.md) explains how to report a vulnerability privately.
- The [code of conduct](CODE_OF_CONDUCT.md) applies to everyone who takes part.

## License

This project is available under the [MIT license](LICENSE). The font of its pages, IBM Plex Sans, is under a license of its own, the [SIL Open Font License 1.1](packages/web/src/theme/font/license.txt). The icons come from [Lucide](https://lucide.dev) under the ISC license, and some of them, which Lucide took from [Feather](https://feathericons.com), under the MIT license.
