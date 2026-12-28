# Sixty people

About sixty people of a village and one street of the town nearby, in a world that `history/` has grown, living by the day. An experiment for Hinterland (Reuben,
28 December 2026): do stories come out of people who need things, know some of them and not others, and are fond of some and not of others? No story is
written anywhere. It stands beside the game and changes nothing in it.

    python3 -m http.server 8000           # in the folder above, then open localhost:8000/lives/
    node --test lives/tests/*.test.mjs    # 20 seconds
    node lives/tools/worlds.mjs 1 20      # 20 worlds side by side; `luck 1 20`: one world lived 20 ways

| File | What it does |
| --- | --- |
| `choose.js` | Finds the village and the street: a town with a wall and a leader, a farming village with family there, then whoever the bread and the gate need, then relatives |
| `before.js` | What the generator does not know: temper, ties, houses, bakers, posts, debts and small events of the past. Never changes what it does know |
| `days.js` | `Lives`: a day. Decides everything |
| `kin.js` | What people are to each other |
| `tell.js` | The record in words |
| `view.js`, `app.js`, `index.html`, `grow.js` | The page. Decides nothing |

All of it is kept in the form of [`record/`](../record/README.md); what only `Lives` needs is in `rest.lives`.

## A day

Births, illness, death. Work. Bakers fetch grain from the farms and farmers bring theirs to town, through the gate. Households buy and eat. Everybody does one thing
about what they want most. Talk. Those with a post count, judge and appoint. Harvest is on the first day of the year; food gets dear towards the end of it.

- **Feeling** (`feel`) is blood, a shared roof, and what has happened since (`ties`). **Trust** is apart from it.
- **Choices** weigh the tie, need, gain, what is owed, duty and the risk of being caught, each choice in its own way. What was weighed is written with the event (`more.because`).
- **The gate**: a guard takes the toll, lets somebody by, or takes more. Whoever is let by owes a favour. The captain counts every twelve days.
- **Knowledge** begins with who did it, who was there, or who missed something, and moves only by talk, less sure each time. In the dark a witness may name the wrong one, and
  whoever was robbed suspects somebody they do not like. People act on what they believe.
- **A wrong**: forgiven, talked out, taken back, reported to the leader, or worth money for silence. The leader weighs what witnesses say, and whom they like.
- **A matter is judged once**, with all that somebody had done until then. Nobody pays twice for silence about the same thing.

## Rules

- Nothing out of nothing: `sums` and `coin` must match what is in the houses after every day. The stranger's gifts are counted too.
- If something never happens, do not make it happen: find what people are missing. (Guards never let anybody by until they got to know those who come through often.)
- Chance from named streams (`chance('gate')`); `rest.luck` gives the same people another life.
- Not here: a king, war, healers, fires, seeds, seasons for other work than farming. The rest of the town is one store and one purse.
