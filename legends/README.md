# The books of legends

Books that write themselves from a living world: one for every family, one for the town and its village, one for those who came with nothing. Everything in them
is in the record (`record/`); nothing is made up for the telling, and reading or listening changes nothing in the world.

| File | What it does |
| --- | --- |
| `names.js` | Listens while people live and notes the nicknames they give each other: who said it first, for which deed, who says it, when it stuck, whether it is deserved. The only thing it adds to a world is `rest.legends`. |
| `scribe.js` | Puts any event into plain words, with names, kinship, seasons and pronouns. A new kind of event needs a line in `tell`. |
| `matters.js` | Finds what is worth telling: feuds, leaders, wrongs, secrets, debtors, beliefs, the banished, healers, strangers. |
| `books.js` | `new Library(world)`: `shelf`, `open(id)`, `person(id)`, `picks()`. Plain data for any page. |
| `page/book.js`, `page/book.css` | Shows that data. Real buttons only; arrow keys, Enter and Escape work. |
| `open.js` | In the game: `shell.aside(legends(g.village.b, shut))`. |
| `live.js` | A grown world with a town and a village lived day by day, everything on. |

## What is told, and what is true

- In a family's own book a wrong of theirs is left out, or excused. Where the record knows better, the page offers "What really happened".
- The years before the days were counted are handed down: from somebody who was there, through real people who were alive together, to somebody living. Each time
  a number may grow and a shame may be softened. This is a rule of the book, not something the people of the simulation do yet.
- Nicknames come from deeds in the record. The one who coins it saw or suffered the deed, or holds a wrong belief about it: then the name is unfair, and the book can say so.

## To make the page

    node legends/tools/live.mjs 4 16 /tmp/world.json              (a minute and a half)
    node legends/tools/bake.mjs /tmp/world.json legends/page/books.json
    node --test legends/tests/*.test.mjs                          (10 seconds)

`page/books.json` is not kept here. The game starts the names itself once: `new Names(L)`, then `look()` after every `L.step()`. Without them the books work, with no nicknames in them.

## Not there yet

Children in `lives/` often get the name of a living brother or sister; the books then call them "the third" and "the fourth". Intrigue needs more memory than the record has; see the list for the tidy.
