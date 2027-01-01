# Working here

Hinterland (`hinterland/`) is the main project. The other folders with a `game.json` are prototypes; `desert/`, `ashlar/`, `valley/` and `weald/` are also the
lands Hinterland is made of. All share one template, `base/`: read `base/README.md` first.

- New prototype: `node base/tools/new-game.mjs name "Title"`. Don't build again what `base/` has.
- Start by merging `origin/main` into your branch, and do it again before you finish.
- A fault or a speed-up in anything shared goes in `base/`, in its own commit, not into one game. Something a second game
  would want belongs there too, switched off unless a game asks for it.
- Only Hinterland is tested. Do not check the old prototypes, and do not hold anything back for them (Reuben, 29 December 2026). `node base/tools/check.mjs` plays Hinterland as it would
  be published; use it before a version goes on the link, not before every push.
- Hinterland: read `hinterland/README.md` ("Who keeps what") and `hinterland/DECISIONS.md` first; after every change run `node hinterland/tools/related.mjs`,
  which runs only the tests that load what you changed (`related.mjs <commit>` for changes already committed). All of them, `node --test hinterland/tests/*.test.mjs`
  (more than 10 minutes), only before a new version goes on the link.
- A test that fails only because one particular seed turned out otherwise: don't pick another seed; let the test look for a world that fits, or count over several.
- Old saves need not open. Don't write code or tests that bring older games up to date.
- Published pages are copies. After a change to `base/` is on `main`, `node base/tools/release.mjs` says which are behind and how to send it.
- Adding to `main` needs Reuben's go-ahead.

This repository began on 28 December 2026 as a copy of the browser games in GeneralKnowledge/UNKNOWN, with their history. The cave game (Godot) stayed there.
