# The record: how a world with people in it is written down

One form for the world `history/` grows, for the editor's changes to it, for the sixty people of `lives/`, and later for the game. It is data and
the few steps that keep it whole. It decides nothing: who marries, steals or inherits is for whoever runs the world. It draws nothing,
and the game does not use it yet. Why it is like this is in [`hinterland/DECISIONS.md`](../hinterland/DECISIONS.md).

| File | What it does |
| --- | --- |
| `form.js` | Every list and field (`LISTS`), `VERSION` and `STEPS`, `check(world)`: everything wrong with a world, as sentences |
| `book.js` | `new Book(world)`: finds things, and changes them so that the world still holds together: `die`, `marry`, `move`, `pass`, `owe`, `call` ... |
| `keep.js` | `pack` and `unpack`; `difference` and `restore` for a game in a kept world; `lay` for changes made by hand |
| `fold.js` | `fold(world, keep)`: everybody who need not be somebody becomes one of a number, place by place |
| `from-years.js` | A world from `history/` (rules 1 and 2) in this form |

    node --test record/tests/*.test.mjs   # 1 second
    node record/tools/measure.mjs         # room and time for 60, 200, 500 and 2,000 people

## What to know

- **Ids** are a letter and a number, `p12` a person, `h4` a household, `e90` an event: unique in the whole world, never used again.
- **Each fact is written once.** Where somebody lives is in their own `homes`; who lives in a house follows from that (`members`). Brothers and
  sisters follow from `father` and `mother`.
- **Null means not known, or not so.** Never leave a field out: `check` minds, and it minds fields it does not know. What only its maker needs goes in `more`.
- **Spells** are how anything that changes hands is kept: `[{ who, from, until, how, why, end }]`, `until: null` for still. Homes, marriages, owners,
  posts, debts, which town answers to whom (`under`). So the past is there without being worked out from events.
- **A household is not a family**, and a house is a thing. Who owns it, lives in it and works in it are three lists of spells.
- **Event, change, knowledge.** `tell` writes what happened and is never changed. What it changes is changed once, at that moment, by the other
  methods. Nobody knows of it until `learn`, and `as` holds what they wrongly believe.
- **Numbers and somebody.** `counts` are people who are only counted. `call` takes one out and makes them somebody, `dismiss` puts them back; both
  write an event, `counted` on the person says when they were part of which number, and `people()` stays the same.
- **Three kinds of people** and where each is written. *Somebody* is a record in `people`. *A number* is in `counts`, with ages and trades in `more`.
  *A figure in the crowd* is never written down: it follows from the number, a place in it and the hour. If one dies, `tally(n, 'died', 1)`; if one starts to
  matter, `call`. The generator follows everybody from birth, because it is fast enough. That is its own affair: `fold` turns such a world into the three
  kinds, and nothing in this form needs everybody to be somebody.
- **Time** is in days, 96 a year, day 0 the first day of play, history before it negative. `clock.grain` is how many days older dates may be off: 96
  from the generator, which only knows the year.

## Both ways to play

- *A new world for each life*: the game keeps the whole world, with `pack`.
- *One kept world*: that world is kept once, and each game keeps `difference(base, world)`. `restore` refuses any other world.

Either way the generator is never run to open a game. Changes from the editor are a list beside the world, each with what was there before. `lay` puts them over a
copy, and gives back those that no longer fit.

## Changing the form

`VERSION` one up, a step in `STEPS`, a test. Version 2 added temper, wants, illness, trust and `rest`, for `lives/`. Not in it yet, on purpose: forgetting.
Whatever forgets events later must leave those that something else still names, or `check` will find the hole.
