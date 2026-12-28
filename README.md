# Hinterland

A living country to wander through in the browser: deserts, forests, valleys, lakes and two cities. Villagers farm, trade, quarrel and go to war whether you are
there or not. You can walk, fly over it, fight, build, or just watch.

It is being built and changes often. This page will get pictures and a film later.

## Play it on your own computer

You need [Node](https://nodejs.org) 22.15 or newer.

    git clone https://github.com/GeneralKnowledge/hinterland
    cd hinterland/hinterland/server && npm install
    ADMIN=a-long-secret-of-yours FRIEND=another-long-secret npm start

Then open http://127.0.0.1:8080. How to walk together with a friend is in [hinterland/README.md](hinterland/README.md).

## What is here

| Folder | |
| --- | --- |
| `hinterland/` | The game. [How it is made](hinterland/README.md), [what has been decided and why](hinterland/DECISIONS.md) |
| `desert/`, `ashlar/`, `valley/`, `weald/` | Earlier prototypes, and the lands Hinterland is made of |
| `building/`, `turtle/`, `picker/` | Other prototypes: an endless building, a race of baby turtles, a game put together from ticked boxes |
| `record/` | How a world with people in it is [written down](record/README.md): persons, households, owners, events, who knows what |
| `history/` | Grows a world: land, a few families, and 150 years |
| `lives/` | [Sixty people](lives/README.md) of such a world, day by day |
| `base/` | What all of them share |
