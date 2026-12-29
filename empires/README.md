# Empires of the island

An experiment beside Hinterland (Reuben, 29 December 2026: spread through the entire island, "try and get empires and things like that going. Extreme opulence,
extreme religious, extreme science ... or not even go that direction, just make it possible"). An island, a thousand years, and nobody who decides how it
ends. It uses the vendored three.js of `base/` and the chance and names of `history/`; nothing in Hinterland uses it.

    python3 -m http.server 8000                      # in the repository's root, then open localhost:8000/empires/
    node --test empires/tests/*.test.mjs             # 6 seconds
    node empires/tools/many.mjs volcano 1 6          # what comes of six histories, a line each (about 7 s a history, 15 on "forest")
    node empires/tools/try.mjs forest 2 2 700        # one history told, with the figures of its realms
    node empires/tools/shots.mjs out volcano 5 330   # pictures of the page, wide and as a phone
    node empires/tools/tale.mjs out.json             # a history as plain data, for others to draw (the film)

| File | What it does |
| --- | --- |
| `js/isle.js` | An island in squares: what each feeds, and how long it takes to walk or sail across |
| `js/ages.js` | The years: weather, landings, towns, fields, trade, hunger, sickness, moving away, new places |
| `js/realms.js` | Who rules whom: rulers, taxes, officials, soldiers, what is built, loyalty, revolts, wars |
| `js/minds.js` | Beliefs and discoveries, and how they travel and get lost |
| `js/tell.js` | An event as a sentence, and what it came from |
| `js/film.js` | Every second year kept, so that one can go back |
| `js/island.js`, `js/towns.js`, `js/main.js` | The picture and the page |
| `lands/` | Four islands, made by `tools/land.mjs`: `volcano` is the one of the film "from birth to battle" (`saga/`, branch claude/project-thread-fupcjn), the others come from `grown/` (branch claude/project-thread-gnr161), 60 km maps |

Towns are numbers here, not people one by one as in `history/`; only rulers, founders and prophets are somebody. From outside come the weather, the landings and nothing else.

## What leads where

- **A realm** grows when a town founds daughters that stay loyal, when villages ask for protection, by war, by inheritance, or when free towns swear to stand together.
- **It gets more complex.** Every town needs officials, far ones more. They need officials themselves (`1 + n / 28`, or `/ 60` once people can write), and that ladder grows with
  the years until an upheaval clears it out. Every stretch of border takes soldiers away from the field army. What was built has to be kept up.
- **When it can't pay**, taxes come in worse, towns grow less loyal, and one of them leaves with whoever thinks the same. With no enemy left, people ask what the ruler is for (`ease`).
- **What is left over** goes to splendour, faith, learning or works. Who gets how much (`pull` in `purse()`) follows from the ruler, from fear (hunger, sickness, war), from
  strangers who come to trade, from peace, and from what is there already: a temple asks for temples. That last part is what can run away.
- **Extreme** is counted, not declared: more than half of what is spare, and more than 12 of 1,000 people living from it, for 20 years (`bent`); more than 36 of 1,000 is `further`.
- Priests, a council or a general take over when their side outweighs the others as a ruler dies.
- **An empire** is what others call one: 30% of all people, ten towns and more than one people, for a dozen years (`EMPIRE`). It is only a word: nothing changes for the realm but its pride and its taxes.

## Limits

- The numbers in the rules were set by hand until histories looked varied and believable. They are not measured from real ones.
- Towns, walls and palaces are drawn far larger than they are, and heights twice as high.
- Armies are not seen marching. A ring shows where something happens.
- Left out: seasons, sea battles, single merchants, debts between realms, marriages other than through an heir.
