# Sixty people

About sixty people of a village and one street of the town nearby, in a world that `history/` has grown, living by the day. An experiment for Hinterland (Reuben,
28 December 2026): do stories come out of people who need things, know some of them and not others, and are fond of some and not of others? No story is
written anywhere. It stands beside the game and changes nothing in it.

    python3 -m http.server 8000           # in the folder above, then open localhost:8000/lives/
    node --test lives/tests/*.test.mjs    # 20 seconds
    node lives/tools/judge.mjs 1 60       # good enough? 60 worlds of three years, a minute and a half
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

- **Whoever is caught** is careful for a year, and is not given a post again soon. Whoever was passed over does not ask again for a while.
- **Making up**: some weeks after words were said, one may go to the other and hold out a hand. It is not always taken. A grudge that nothing feeds fades.

**Since the generator's worlds have farms and silver** the sixth question is on the edge: 45% healed over worlds 1 to 72 (59% over the first 24 before).
There are more quarrels in those worlds. Nothing was tuned for it.

## Animals

`animals.js`, only where `rest.animals` is set (`animals.begin()`), as Hinterland's village does; the sixty were measured without it. Hens, goats and sheep
are amounts in what a household holds; a cow is a thing with a name, an owner (`own`) and a keeper (`live`). There are three at the start, two of them with one
family. They give eggs, milk, cheese, wool and meat, sold to neighbours and in town through the same `take` as everything else. Over six years in six worlds
three cows became 6 to 23, and there was less hunger and theft than without. If life gets too easy, lower `EGGS` and `MILK` first.

## What wealth brings

`sway.js`, only where `rest.sway` is set, as Hinterland's village does; the sixty were measured without it. A house with more than the others lends to
those who are short. Whoever owes it, or keeps a cow of its, needs its good will (`needs`), and that counts beside what they feel: when a post is
given, when somebody is judged, and when the head of such a house stands up and asks for the leader's place. Whoever loses it does not forget.
Whoever has two cows lets one stand with somebody who has none, and may fetch her back from a house that did not speak for them.
Watched over 28 villages with cows for six years: somebody stood up in 21 of them, and won about half the time; in some the richest house never led.
What a noble house over generations would need, in `history/`: debts between households, land and animals that are inherited undivided, a leader's
place that stays in the family while it can afford it, and marriages between such houses.

## Temptation

`tempt.js`, only after `L.tempt.begin()`, as Hinterland's village calls it. Food stands unwatched and somebody hungry comes by; a key is lost, and
whoever finds it brings it back or looks behind the door. Need, greed, duty, what they feel for the owner, how many eyes there are and what they
would lose decide, so the same person may do it one week and not the next. Every theft, also the traveller's,
goes through `L.takes`: whoever saw it knows, the robbed guess, and gossip, verdicts and grudges follow as for any other wrong.
Each leaves a trace, and those at home may wonder. Ten days later somebody besides the thief had it right in 179 of 193 cases, and in 105 somebody
blamed the wrong person. Watched over 12 villages for six years: two to five thefts a year among 40 to 55 people, most of the food by people who were short of it.

## What people come to believe

`faith.js`, only after `L.faith.begin()`. There is no list of religions, prophets or wild peoples. There are these rules, and what comes out has its own acts, name and end:

- It is dry for as long as it is dry, from a stream of chance that nothing else touches. A drought costs harvest and makes grain dear. **Whether it rains never
  depends on what anybody does**, and the world never says who is right.
- Whoever worries (no rain, somebody ill, a death, a poor field, a lost animal) may try something. If things then get better, some take it for the reason.
- They tell others. Whether these try it too is a sum: trust in who says it, liking, their own need, how many already do, how often it came true, what it costs.
  The trust is the one that a debt paid or a promise broken also moves.
- Being wrong costs trust. The rite then gets stricter or changes, somebody is blamed, or people drop it. Whoever nobody listens to any more may take to the road, and
  tries elsewhere. In a drought strangers with a claim of their own come by.
- Enough believers who do it together become a group with a leader, and neighbours give it a name after what they see of it. Groups split, are forbidden, end, or become
  the custom of the place. One that is pushed out, or wants to be alone, may leave for the wood: at most three in ten of the grown people.
- Whoever stands out (alone, old, strange ways, was there when somebody died) may be blamed for bad luck, and shunned.

### Those who have nothing, and who goes with whom

All of it by the same sum, for everybody, after `begin()` of each. Reuben's wish, 28 December 2026: followers through kindness, cunning or being right, and a faith that may
come to rule.

- `poor.js`: people with nothing come along the road (alone, a parent with children, children with nobody), more of them when times are bad. They have no house and no
  work and live from the doors. Some are taken on, some children are taken in, some go on, a few die in winter. `low(p)` is how little somebody has to hold on to: they
  listen sooner, to anybody.
- `company.js`: `draws(p, who)` says what draws somebody to somebody: having been fed when they had nothing (often, not much at once), liking, trust, faith, how many go
  already; a house and a family hold them back. Three have a name. It ends when the bread does. What it gives is a hold on people (`hold`), which counts when somebody asks for
  the leader's place (`sway.js`) or for the place of whoever leads a belief (`challenges`; whoever loses is put out, whoever is put out may go on with their own people).
- Coin buys a yes (`pays`), but not from everybody. Whoever cannot be bought tells all the others; from the rest it gets about in time, and then those who believed for nothing
  believe less. A leader who takes it allows again what they had forbidden.
- `omens.js`: anybody may say what will happen, and by when. What it is worth when it comes true follows from how often such a thing happens there anyway. Being right about
  something bad makes people wonder.
- **Where a belief rules** (`#rules`): more than a year old, asks something of people, held by two thirds of the grown people and by whoever speaks for the place, who was not paid for it.
  Then nobody works the day after it is done, everybody gives a coin a week, and other beliefs are forbidden sooner. It is over when the leader or the people let go of it.
  `standing(x)` is `{ n, share, coin, hold, rules }`: what a city's families and rulers will need to know of any group. Cities are not joined to it yet.

40 villages of about 45 people over eight years, 28 December 2026: 8.5 homes a village come begging, 1.6 are taken in and 0.3 taken on, 11 people go with somebody for a time; of what is foretold
one in four comes true; 0.8 bribes and 0.8 attempts to take over a belief; 2.1 groups (none in 4 villages); a belief came to rule in 8 of the 40 villages. After that time there are 61 people
instead of 48, and a saved village is a little larger. `prophet.mjs`, 16 villages of three years: at the end 18 followers for whoever feeds those who beg or gives bread to neighbours, 12 for a stranger
who only preaches, 7 for one who foretells at random, 4 for one who pays (it got about 9 times), 3 for one who strikes people. Nobody of them came to rule a place in that time.

The traveller can preach as well (`invents`, `preaches`, `calls`, `performs`, `changes`, `hallows`, `leaves`): the same sum, with less credit for whoever is from nowhere, and
a memory of how often they were wrong. Whoever is not seen for half a year is replaced. `node lives/tools/prophet.mjs 1 20 3` (a minute) lets six kinds of them preach
in 20 villages, and two take over what others began: asked one by one, 6% try it for a stranger, 88% for somebody who gave them bread, 0.4% for somebody who struck people.

What a rite is made of (acts, whom it is for, when, where, gift, rules, paint, skins) is `base/rites.js`. A new act or wish there is all it takes to get more kinds of
belief. `node lives/tools/faiths.mjs 1 40 8` watches many villages (a minute), `... tell 8 6` tells one. 40 villages of about 45 people over eight years, with the healer,
28 December 2026: 12 claims a village, 1.6 groups (none in 6 villages), 50 different names, 0.6 customs, 0.5 people shunned; a group in the wood in 4 villages; 6.4 thefts and
quarrels a year, 7.8 without any of this. In 12 villages a wandering preacher ended up staying where three or more followed, in 3 of them after giving up on a place before; that
number moves a lot with every change to the rules (3 to 10), so don't tune by it.

## Good enough?

An ordinary community in which exceptional things matter, not a peaceful one (Reuben). The limits were set before the first run. 60 worlds of three years, 28 December 2026:

| Question | Good enough | Measured |
| --- | --- | --- |
| Serious disputes a year | 2 to 15 in the middle world, never above 25 | 5.7, at most 23.3 |
| Weeks in which more than one in ten quarrel | at most 2% | 0.0% |
| Feelings that are good ones | 60% in the middle world, never below 50% | 95%, at least 74% |
| Good turns for each wrong or quarrel; weeks without a dispute | 2; 95% | 5.2; 98% |
| Disputes with a cause that can be named | all | all |
| Quarrels no longer held against the other a year later | half | 57% (89 of 155) |
| Worlds where somebody acts on what was done a season, or a year, before | 90%, 70% | 100%, 97% |

The sixth is the narrowest: 20 worlds alone may fall below half, because one crooked town has many quarrels.

## Where the dead go

`graves.js`, only where `L.graves.begin({ town: [x, z], village: [x, z] })` was called, after `faith.begin`. Everybody who dies is given a plot, and `yard(place)` says who lies
where, who visits today (`today.visits`), who comes to a burial (`today.burial`) and to the church (`today.service`, every eighth day). Only today and the last visit to each
grave are kept, so that it stays small. The church: `church` is `{ belief, sign, by, day, done, cared, empty }`; `cared` rises while six or more come and falls while they do not.
In 12 villages over 8 years four churches changed hands or fell empty and two were built in Ashcote. `node lives/tools/faiths.mjs 1 40 8` runs with it: groups 1.8 a village
(1.6 without), none in 5 of 40 (6 without), so an old custom does not crowd out the new ones.

## Somebody who heals

`healer.js`, only where `L.healer.begin([x, z])` was called (the game does; the sixty were measured without it). When there is no healer, somebody who is free to go and has
reason enough moves to a hut of their own (`reasons`, `becomes`; whoever has better reasons may call `becomes(p, reason, why)`). They keep their family and ties. A place in
`rest.wild` belongs to this world though it is neither town nor village; whoever lives there (`L.apart(p)`) does not court, seek posts or quarrel. An illness that is treated is over
sooner and kills less often. Events: `withdrew`, `sentfor`, `healed`, `lostone`. No reputation is kept: it is `L.feel` and `L.trust`, and `standing()` sums it up.
In 30 worlds: a healer within the first half year in all of them, and after one year a mean of about 13 people for and 3 against (after four, nobody against).

## Rules

- Nothing out of nothing: `sums` and `coin` must match what is in the houses after every day. The stranger's gifts are counted too.
- If something never happens, do not make it happen: find what people are missing. (Guards never let anybody by until they got to know those who come through often.)
- Chance from named streams (`chance('gate')`); `rest.luck` gives the same people another life.
- Not here: a king, war, fires, seeds, seasons for other work than farming. The rest of the town is one store and one purse.
