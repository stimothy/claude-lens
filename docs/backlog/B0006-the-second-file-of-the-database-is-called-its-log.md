---
id: "B0006"
area: Product
summary: "The page for the settings calls the second file of the database \"Its log\", the words that the command uses for the log of the server, so a user can take a file that holds saved history for a log that may be deleted."
priority: C3
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# The second file of the database is called its log

## Impact

The figure is right and the name misleads. `history.db-wal` can hold what was saved last, as `README.md` warns. A user who reads "Its log" and deletes the file to save room can lose history.

## Details

Under "History", the page for the settings shows the size of the database and, as "Its log", the size of `history.db-wal`. `claude-lens start --detached` prints the same words, "Its log:", for `server.log`. In the trial the page said 210 kB while `server.log` held 79 bytes.

## Proposed fix

Show one size for the history with both files added up, or give the second file a name that cannot be taken for the log of the server.
