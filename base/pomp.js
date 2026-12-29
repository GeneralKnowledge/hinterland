// How grand somebody's burial is. One sum for everybody, from whoever is carried out by a neighbour to whoever rules half the land: how much they could command, how much there
// was to spend, how much of it was spent, and how many people minded. Nothing here is drawn; funeral.js, bier.js and the game ask it what there is.
//   pomp({ of, power, coin, taste, dear })
//     of     'ruler' | 'mate' | 'child' | 'post' | 'loved' | 'preacher' | 'free' (everybody else)
//     power  0..1, what they could command: rule() for whoever rules. Nobody else has more than a little of it, whatever they own
//     coin   what those have who bury them;  taste: 0..1, how much they like to show it;  dear: 0..1, how loved they were
//   gives { grade: 0..1, spent: coin,
//     box      0 a sheet on a board, 1 plain boards, 2 a good coffin under a cloth, 3 a painted one, 4 one with gilding
//     bearers, before, behind: how many carry, and how many soldiers go in front and after;  lines: 0..1, how much of the way has soldiers along both sides
//     standards, banners: how many cloths on poles, and how many houses have hung something out: 0..1;  windows: 0..1, at how many windows there is somebody
//     guests   how many come in from the country, besides those of the place;  signs: how many hold something up
//     canopy, honours: whether it stands under a roof of cloth, and whether the soldiers salute;  fires: how many burn round it;  says: seconds that somebody speaks, 0 if nobody does }
const { sqrt, round, min, max } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  // Coin can buy a good deal, but not this: soldiers along the street, and the roof of cloth, are for those who rule, and nearly all of it for those who belong to them.
  MOST = { ruler: 1, mate: 0.8, child: 0.75, post: 0.6, loved: 0.55, preacher: 0.45, free: 0.5 },
  SHARE = { ruler: 0.55, mate: 0.35, child: 0.35, post: 0.25, loved: 0.25, preacher: 0, free: 0.3 }, // of what they have, by those who like to show it
  TROOPS = { ruler: 1, mate: 0.6, child: 0.6, post: 0.5 },
  RICH = 260; // what the grandest there can be costs

// How much whoever rules can command. held: 0..1, how much of all the land is theirs; men: how many soldiers; years: how long they have ruled.
export const rule = ({ held = 0, men = 0, years = 0 }) =>
  clamp(0.08 + 0.75 * held + 0.3 * clamp(men / 110) + 0.12 * clamp(years / 20));

export function pomp({ of = 'free', power = 0, coin = 0, taste = 0.5, dear = 0.3 }) {
  const purse = coin * SHARE[of] * (0.45 + 0.75 * taste),
    // nobody spends more than such a thing can cost, and a small burial costs little however rich they are
    spent = min(purse, RICH * (0.25 + 0.75 * max(power, clamp(coin / 900)))),
    show = sqrt(clamp(spent / RICH)),
    g = min(MOST[of], clamp(of === 'free' ? 0.85 * show : 0.12 + 0.45 * power + 0.5 * show)),
    troops = (TROOPS[of] ?? 0) * g,
    over = (from, to = 1) => clamp((g - from) / (to - from));
  return {
    grade: round(g * 1000) / 1000,
    spent: round(spent * 10) / 10,
    box: g < 0.05 ? 0 : g < 0.16 ? 1 : g < 0.34 ? 2 : g < 0.62 ? 3 : 4,
    bearers: g < 0.05 ? 2 : g < 0.12 ? 4 : 6,
    before: round(56 * troops ** 1.3),
    behind: round(44 * troops ** 1.3),
    lines: clamp((troops - 0.25) / 0.5),
    standards: round(20 * troops ** 1.4),
    banners: over(0.2, 0.9),
    windows: clamp(over(0.1, 0.7) * (0.3 + 0.9 * dear)),
    guests: round(1500 * power * over(0.25) * (0.35 + 0.65 * dear)),
    signs: round(60 * over(0.2) * dear),
    canopy: g > 0.6,
    honours: troops > 0.2,
    fires: g < 0.3 ? 0 : round(2 + 6 * over(0.3)),
    says: g < 0.08 ? 0 : round(30 + 50 * over(0.08, 0.7)),
  };
}
