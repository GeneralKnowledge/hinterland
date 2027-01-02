// Everything that lives in Hinterland, on one clock (base/clock.js): whoever is on the roads or in a town, the peoples of the valley, the two squares of desert and
// forest that have towns on the roads, the two villages whose people are somebody, the farms, and in both cities the houses and the street. They go by g.date(), and it
// makes no difference where the traveller is. The rest of the forest and the desert has no part in any of it, and goes on when somebody comes there (base/realms.js).
//   g.living.advance(day)   whoever wants to know how things stand calls this first, or roads.advance(), which is the same
import { Clock } from 'base/clock.js';
import { shire } from 'weald/js/shire.js';
import { realm } from 'ashlar/js/realm.js';

const at = f => key => f(...key.split(',').map(Number));
export function living(g) {
  const { vale, sands, woods, cities, roads, farms } = g,
    town = c => ({
      name: c.name,
      ready: () => !c.street || (!!c.street.street && !c.street.before()),
      tend: ms => c.lives(ms),
      day: d => c.goes(d),
    });
  return new Clock([
    // Who really lives where and makes what, before anybody goes anywhere: also in the first hour after a game is opened.
    {
      name: 'who',
      ready: () => (g.roads.trade && (void g.needs?.needs, cities.forEach(c => c.thousand?.known())), true),
    },
    // On a feast day the villages sit down before anybody's hour goes on, as they do under the eyes of somebody who stands there: whoever leaves them later that day has been there.
    { name: 'tables', hour: d => woods.village.sits(d) },
    // The streets first: whoever is seen lives by the minute (street/street.js, tend), and is through with the hour when the clock comes to it. If the others only
    // lived it after the roads, a purse in the street somebody stands in would hold something else for the pit, the judge or a cart than it would without them.
    {
      name: 'streets',
      hour: () => {
        for (const c of cities) {
          void c.places.works; // who sits in its tavern
          c.street?.goes();
        }
      },
    },
    {
      name: 'roads',
      hour: d => {
        void g.needs.needs;
        roads.trade.advance(d);
      },
    },
    {
      name: 'valley',
      ready: d => vale.until(d) && vale.shared,
      tend: (ms, d) => vale.lives(ms, d),
      hour: d => vale.world.advance(d),
    },
    ...[[sands, realm], [woods, shire]].map(([land, of]) => ({
        name: land.name,
        ready: d => land.realms.settle(at(of), 0, d),
        tend: (ms, d) => land.realms.settle(at(of), ms, d),
        hour: d => land.realms.hour(d),
      })), // prettier-ignore
    {
      name: 'villages',
      ready: () => woods.village.told,
      tend: ms => woods.village.lives(ms),
      day: () => woods.village.lives(),
    },
    { name: 'farms', day: d => farms.goes(d) },
    ...cities.map(town),
    { name: 'wounds', hour: d => g.surgeons.goes(d) },
    { name: 'till', hour: () => g.till.goes() },
    // Last of all, when everybody has lived that day: who is where now, and what became of whom (base/annals.js). It only looks.
    { name: 'annals', day: () => roads.trade.annals.dawn() },
  ]);
}
