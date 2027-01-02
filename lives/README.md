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

## What it does to them

`marked.js`, only after `marked.begin()`, as Hinterland's village does. What somebody knows of is weighed as `base/lived.js` wants it, and nothing is written down
twice: a death they were close to, an illness, a hungry winter, thieves in the house, a kindness, being passed over in front of everybody. It moves how they are
(`temper`, which begins as they were born), keeps some awake, and for a few it is too much for some days: they do no work, it is seen, and whoever is fond of them
sits with them, or it ends in words. In four villages over four years: none to seven such days, most of them after one death that many felt.

## What they want of each other

`dealings.js`, only after `dealings.begin()`, as Hinterland's village does; it turns `marked.js` on. Whoever has something on their mind (a roof, a taste, something
they did, somebody at the table who goes hungry) weighs every way out of it that is open to them: do it, ask, swap, borrow, promise, get several to come, hide it,
own up, leave something at the door, let another be blamed, take the blame for somebody at home. No story is written there. How each of these is told is in
`words.js`, once, for the talk in the game, the page and the books. In a famine there is half as much stealing with it, and no more punishments than without.
## What goes on from it

`slots.js` (things, wrongs, a crowd and roads that anything fitting can fill), `ripples.js` (something gives way, it reaches somebody, they think they know
why, and do something about it) and `missing.js` (somebody young is not at home) go on from it. `more.js` hangs them on every `Lives`, and they
live inside its day, but only after `begin(L)` from `more.js`, as Hinterland's village calls it. `OFTEN` there (0.3) says how often something of it
begins: at 1, as the trials ran, a village of 55 had 9 punishments a year against 2.7 without; at 0.3 it is about 4, and most days stay ordinary. A saved village is about a fifth bigger for it.
What helps as much: `L.grave(deed)`, how much of a matter something is. A crust, a thrown turnip or a few coins lost at dice are seldom taken to the
leader, and whoever was not hurt by it goes there less than whoever was. Each kind of event has its words in `words.js`.
`node lives/tools/network.mjs 1 4 3 all` counts which part of life leads into which (the tools there still begin them by hand, at 1).

`keepsakes.js` makes something of it that a thing keeps its owners: one thing of whoever has died is kept and not sold, and somebody may know a thing again in other hands, and ask.
`lords.js` is the land that belongs to somebody in a city: what every house pays for it, the neighbour who fetches it, and the households that cannot pay and belong to the lord.

## What families keep, who courts whom, and what is planned

Three more parts that `more.js` begins (`begin(L, { ties: false })` leaves them out, to compare).

- `houses.js`: a feud is not a fact anywhere. It is what is told in two houses. A grudge becomes a *tale* that somebody tells at home; whoever is young or
  has married in takes it up or does not, it gets worse with telling, and the other family tells the same day in its own way. It ends with a wedding, a peace,
  a grandchild of both, or when nobody tells it any more. `L.houses.between(p, q)` says how bad it is. It also asks who had expected a share when somebody dies.
- `suitors.js`: who comes for whom, rivals, a no, a no from the head of the house (with a tale, a dislike or an empty purse behind it), and those who go all the same.
- `plots.js`: a few who mean to have the leader's place, or to put a real wrong on somebody who did not do it. Each one asked could talk. Also what somebody
  knows and holds over somebody, and the truth coming out late: a name cleared, a fine given back, somebody banished who may come home.
- What people call somebody (`legends/names.js`) counts a little when they are judged or ask for a post: `L.repute(p)`.

`node lives/tools/intrigue.mjs 1 20 5` (and `without`): 20 villages nobody touched, 5 years each. A village has about 2.4 feuds that both sides tell in that
time, among 21 pairs of families, so most have none. A plan is begun every two and a half years; of 14 to have the leader's place that ended, 2 won. In 16 of 20
villages somebody was judged for what another did (9 without), and in 13 it came out. Punishments 4.6 a year against 4.1. A saved village is 8% bigger, and a day costs
2% more. Over 14 years children took up what happened before they were born in 2 villages of 4.

So that a village does not grow for ever, small events of more than a year ago that nobody knows of and nothing names are let go of (`Book.letgo`, every 48 days).
**So never keep an event's id outside the record**, and a place in the list of events only as `seen` in a part that `#letgo` in `days.js` knows of.

## Somebody from far away

`afar.js`, begun by `more.js`. Somebody comes alone from a land worked out in `base/faraway.js`, with a name, a calling, one thing from home and eleven ways of doing things. They live like
everybody else; this file keeps only what they do differently and hands it on: at home to children and whoever marries in, to a friend, in a school. `past` at the beginning of a world: one of the
old came from far away, and the family has lived with it since.

    node lives/tools/afar.mjs 1 8 26       # what became of them, and what is left in each generation
    node lives/tools/afar.mjs tell 3 30    # one world: their years, and the family in its own words
    node hinterland/tools/afar.mjs 3 /tmp/afar   # the same in the game, with pictures of a room and of the school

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

40 villages of about 45 people over eight years, 28 December 2026, with the churches: 9 homes a village come begging, 1.8 are taken in and 0.6 taken on, 10 people go with somebody for a time;
of what is foretold less than a quarter comes true; 0.6 bribes and 1.1 attempts to take over a belief; 2.4 groups (none in 4 villages); a belief came to rule in 2 of the 40 (8 before there was
a church to draw people elsewhere). After that time there are 62 people. `prophet.mjs`, 16 villages of three years: at the end 14 followers for whoever gives bread to neighbours, 13 for whoever feeds
those who beg, 9 for a stranger who only preaches, 5 for one who pays (it got about 9 times), 4 for one who foretells at random, 3 for one who strikes people. Nobody of them came to rule a place
in that time. Taking over a following worked in all 16, because it was only tried when it was sure: it may be too easy.

**The sun goes dark** (`signs.js`, after `begin(seed)`). Eclipses come from the sky (`eclipses(seed)` in `base/moon.js`): after 23 moons, 184 days, the same comes again, with one of the sun and one
of the moon that cover all of it, and three small ones which only those notice who look for them. It is the one thing that can really be known beforehand. Whoever cuts a notch for every time knows the
day once it has come round for them; a careless one takes the time between the last two for a rule and is wrong. Others hit it by luck, and leaders say afterwards that they had known, which only some believe. For nine
days after it everybody is easier to win. 40 villages of eight years: 4.2 of the sun; it or the moon was foretold rightly 3 times and wrongly 2.5 times a village; a new belief grew out of
a right one in about every other village; with it a belief came to rule in 4 of 40.

The traveller can preach as well (`invents`, `preaches`, `calls`, `performs`, `changes`, `hallows`, `leaves`): the same sum, with less credit for whoever is from nowhere, and
a memory of how often they were wrong. Whoever is not seen for half a year is replaced. `node lives/tools/prophet.mjs 1 20 3` (a minute) lets six kinds of them preach
in 20 villages, and two take over what others began: asked one by one, 10% try it for a stranger, 70% for somebody who gave them bread, 2% for somebody who struck people.

What a rite is made of (acts, whom it is for, when, where, gift, rules, paint, skins) is `base/rites.js`. A new act or wish there is all it takes to get more kinds of
belief. `node lives/tools/faiths.mjs 1 40 8` watches many villages (a minute), `... tell 8 6` tells one. In 16 of 40 villages a wandering preacher
ended up staying where three or more followed, in 8 of them after giving up on a place before; that number moves a lot with every change to the rules, so don't tune by it.

## Four days a year

`feasts.js`, after `begin()`: the two days on which day and night are even, and the shortest and longest day (days 2, 26, 50 and 74 after the harvest) are the same for everybody, because everybody sees the sun. Each place has a name of its own for
each of them and keeps it in its own way (`CUSTOMS`: a great fire, dancing, presents, a place for the dead, vows, green branches, a ball, masks, songs). What goes well is added to, what went badly is dropped.

Six days before, a few go hunting and every house puts by what it thinks right (`put(h)`); that food is off the shelves, and whoever goes hungry takes it back. How the day goes is a sum (`because` on the event): the table, how
many dishes, the hunt, ale (`holds.ale` in cups, if anybody brews), rain, who stayed away, and a quarrel at the table. It is felt for 24 days (`glad(place)`): people lend, forgive and make up more easily, and steal less.
Presents are real coin; a rich house that brings nothing is noticed; those who believe in something give it its part; somebody may swear to pay a debt by the next one, and everybody remembers.

24 villages over six years, 28 December 2026: of 48 feasts 18 were good, 23 fair and 7 poor; 29 hunts brought something home and 18 nothing. Quarrels were made up twice as often as without feasts (27 instead of 13); about as many people died, wed and stole. A saved village is some 45 kB larger.

`coming(place)`, `today(place)`: for whoever shows it. `adds(h, n)`, `joins(place)`: the traveller. Not done: cities.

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

## Those who will not stop

`law.js`, only where `L.law.begin([names of other towns])` was called (the game does; the sixty were measured without it). The rules themselves are pure and in `base/law.js`,
where the cities use them too: what each crime weighs, how earlier verdicts fade over three years, and from which sum somebody is warned, fined, shamed or banished. How hard
the judge is and what they feel for whoever stands there moves the sum. Only what somebody saw, was told or worked out can be brought, so the wrong one is judged at times.
Whoever is sent away lives at a fire in the wood (`rest.law.camps`; `L.law.site` may choose where) from what they catch, or in the healer's hut if it is empty and they are of that
kind. Kin bring food, some steal at night, and now and then somebody comes who was sent away from another town, or goes on. The way back is counted in days: staying away, paying,
kindness, people who speak for them, and making it up to those they wronged. `stands(p)` says how it stands, `asks(p)` is asking. For others: `offence(p, kind, why, by)`.
`node lives/tools/outcasts.mjs 1 20 6` counts verdicts, `... tell 7 6` tells one village. In 20 villages over six years each: about 10 warned, 4 fined, 2 shamed, 1 sent away.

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
