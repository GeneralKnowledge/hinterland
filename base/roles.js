// Who was what in a deed. A deed is written down once, as plain data, and never changed afterwards (ledger.js): what comes out later is a deed of its own.
// Here is the one place that says which of its fields is who, for the sentences, for what somebody knows of it, and for what follows from it alike.
//   roles(e) => { actor, hit, aim, gets, owner, about, place, seen }, each only where the deed has it
//     actor   who did it                         hit     whom it really happened to, and aim whom it was meant for, where that was somebody else
//     gets    who received something             owner   whose it was
//     about   whom or what it was over           place   where: the id of a place
//     seen    who saw it: a list of ids          as      what the one it happened to is called from then on, where they have another name in the book
//   Each of the first six is { id, name, from }: the id of a person, a side, a band, a place; what they are called; and, for somebody of whom only the name is known,
//   where they are from. Somebody without an id is somebody nobody can look up: what tools/roles.mjs counts.
//   dies(e)   whoever is dead after it, or null; somebody() whether an id is a person's; known(kind) whether it says so here, or is only read by the rule
// A deed may say it outright, `roles: { actor: id, ... }`, and that goes first.
// `soul` in a deed is always the id of whoever `name` is; `now` the id they have from then on, should it be another (they went with a band, or came home).
const WHO = 'soul/name', // whoever `name` is
  // what the fields mean, and the kinds they mean it in
  READ = [
    // somebody does something, by themselves
    [
      'actor=by/name place=node owner=mind/of',
      'went off|helped themselves|raised the alarm|odd|befriended|told a dream|planted|first crop|ate it|set out for it|got a cat|rid of the mice|saying|saying at court|ill luck|lost their luck|set out for a word',
    ],
    ['actor=by/name place=node gets=mind/of', 'came to light'],
    // sworn brothers (sworn.js): `by` or `to` is the order
    ['actor=soul/name about=to/what place=by', 'took a vow|joined the order|was given the cloak'],
    ['actor=soul/head about=by/name', 'leads the order now'],
    ['actor=by/name place=node', 'opened a house|carried the coin|sold without a cart'],
    ['actor=mind/of gets=by/name place=node', 'left coin with them'],
    ['actor=by/name gets=mind/of place=node', 'paid on a letter'],
    ['actor=by/name gets=to/who place=node', 'lent to the crown'],
    ['actor=to/who gets=by/name place=node', 'the crown paid them back'],
    ['actor=by/name hit=to/what place=node', 'the order was seized'],
    ['hit=by/name', 'the order is no more'],
    ['hit=mind/of about=by/name', 'a letter is worth nothing'],
    ['actor=by/name about=/of', 'took to the road they had kept'],
    // and those who belong to them (serfs.js)
    ['actor=by/name place=node', 'began to build'],
    ['actor=soul/name gets=to/what place=by', 'went to them for bread'],
    ['actor=soul/name about=to/what place=node', 'ran from the order'],
    ['actor=by/what hit=soul/name place=node', 'was fetched back'],
    ['actor=soul/name about=/of place=node', 'a year and a day'],
    ['actor=by gets=soul/name owner=/of place=node', 'was bought free'],
    ['actor=by/name place=node', 'is looking for somebody'],
    // whoever walks with the traveller, and where they end up (brought.js)
    ['actor=soul/name about=by place=node', 'went along with them'],
    ['actor=by gets=soul/name place=node', 'found them a place'],
    [
      'actor=by hit=soul/name place=node',
      'left them standing there|sold them at a door|died on the way with them',
    ],
    ['actor=by hit=soul/name about=/what place=node', 'was sold to them'],
    ['actor=by hit=soul/name owner=to/what place=node', 'died bound'],
    ['hit=to/name place=node', 'rose against the order'],
    // those who collect small creatures (collectors.js)
    ['actor=by/name place=node', 'began a collection|found a rare one|bought one for the shelf'],
    ['actor=by/name gets=to/of place=node', 'swapped'],
    ['actor=by/name hit=to/of place=node', 'would not swap'],
    ['actor=by gets=to/name place=node', 'was given one for the shelf|swapped with you'],
    [
      'actor=by/name owner=/of place=node',
      'kept the collection|had the collection after them|put the collection out',
    ],
    ['actor=soul/who place=node', 'pit recruit'],
    ['hit=soul/who place=node', 'pit fighter hurt'],
    ['actor=soul/who gets=mind/of place=node', 'school opened|school passed|school guests'],
    ['actor=soul/who place=node', 'school whip|school freed|school show|school shut'],
    ['hit=soul/who place=node', 'school bought'],
    ['actor=soul/who hit=mind/of place=node', 'school fight|school lesson|school rising'],
    ['actor=soul/name place=node', 'came among them|settled'],
    // a few things that stay the same thing (kept.js)
    ['actor=by/name gets=mind/other place=node', 'sold it on'],
    ['actor=by/name aim=mind/other about=/of place=node', 'would not sell it'],
    ['actor=by/name about=mind/of place=node', 'still has it|left to them'],
    ['actor=by/name hit=mind/of about=/whose place=node', 'knew it again'],
    [
      'actor=by/name gets=to/of place=node',
      'gave their word|kept their word|broke their word|fetched elsewhere|robbed a shed|fetched it themselves',
    ],
    ['actor=by/name gets=to/of place=node', 'the slate was full|threw in together'],
    // those who go about a city with the same cloth on their arms (hinterland/js/crews.js)
    ['actor=by/name place=node', 'wore the same cloth|speaks for them now|took off the cloth|bread in the quarter|sold it dear|paid for the music'], // prettier-ignore
    ['actor=by/name gets=to/of place=node', 'came to an understanding|told them which cart|sacks by night|shook hands on it|went over to them'], // prettier-ignore
    ['actor=by/name hit=to/of place=node', 'broke the shutters|took from their street|would not step aside|fought in the street|waited in the dark|set it on fire|stirred the street|it had been the others'], // prettier-ignore
    ['actor=to/of gets=by/name place=node', 'took the coin'],
    ['actor=by/name gets=to/of place=node', 'put on the cloth|gave back the cloth'],
    ['actor=to/of hit=by/name place=node', 'fetched from their beds|nobody had seen them'],
    ['actor=by/name place=node', 'out on the street|found a room|knew nothing else|their beer is free'],
    ['actor=to/of hit=by/name place=node', 'left at the door'],
    // children who are paid to look and listen (hinterland/js/smallears.js)
    ['actor=by/name place=node', 'pays the street children|pays them no longer|has children in pay'],
    ['actor=by hit=to/name place=node', 'emptied by night|sung in the streets'],
    ['actor=by/name hit=to/of place=node', 'child was caught at it'],
    ['hit=by/name gets=to place=node', 'paid to keep it quiet'],
    ['actor=by/name gets=to about=about/of place=node', 'a child came back'],
    ['actor=to/of gets=by/name place=node', 'given a bed|put to a trade'],
    ['actor=by/name owner=mind/of place=node', 'known by it|had it from elsewhere|grew like them'],
    [
      'actor=by/name gets=mind|to/of place=node',
      'brought it back|let them have it|came home with it|lent for a boat|gifts on the step|no more on the step',
    ],
    ['actor=mind/of hit=by/name place=node', 'blamed for it'],
    [
      'actor=by/name hit=mind/of place=node',
      'found out|said it was them|would not say how|taken for kin|left it to them|had to go and say so',
    ],
    [
      'actor=by/name place=to',
      'has a word|kept the beard|sold it back|sold the crown|had a crown made|fed the poor|dressed in bread|embezzled|decreed|feeds the poor',
    ],
    ['actor=by/name gets=to place=node', 'gave away|bought up|took a stranger in|took from a chest'],
    ['actor=by/name hit=mind place=node', 'said whose|told on them'],
    ['actor=by hit=who/name place=node', 'had to say where|would not say where|went again'],
    ['actor=by hit=mind/of place=node', 'got at'],
    [
      'actor=who/name place=node',
      'had their place again|went to the sea|found something to do|left the sea|changed nets|went out in it|took a place|took an oar|new boat|moved inside|found another shop|left with the debt|has it to pay now|inn opened|pit champion|pit cheat|pit knife|pit debt|pit sold|inn shut|inn passed on|pit night|pit five|pit quits',
    ],
    [
      'actor=who/name hit=mind|by/of place=node',
      'found their place taken|others live there|was not wanted back|was not forgiven|was taken in|was remembered|home after all',
    ],
    ['actor=who/name owner=of place=node', 'took over the boat'],
    ['actor=/who hit=/of place=node', 'tavern fight|rivals|made up|pit fight|pit beasts'],
    ['hit=who|mind place=node actor=by/of', 'pit death|pit order|school death'],
    ['hit=who/name place=node', 'thrown'],
    ['hit=who/name place=node|to actor=by', 'rider found|word came'],
    ['hit=who/of place=to', 'empty saddle'],
    ['actor=by/name hit=to/of place=node', 'owned to it'],
    // somebody of a place, a band or a city: `by` is where they are from
    [`actor=${WHO}<by place=to`, 'came past|set out|sent word|bread stolen'],
    [
      `actor=${WHO}<by place=by`,
      'came home|came home empty|road given up|drove all the same|kept away|took the cart|made a claw|took up the claw|a prophet came|grew up|raised a hand',
    ],
    [`actor=${WHO}<by hit=to`, 'sworn|fetched|joined them'],
    [`actor=${WHO}<by gets=to`, 'married out'],
    [`actor=${WHO}<by hit=who`, 'got well'],
    [`actor=${WHO}<by`, 'broke|broke loose from them|killed a bear'],
    [`actor=${WHO}<from place=node`, 'came to live'],
    [`actor=${WHO}<to place=to`, 'glimpsed|not heard|heard|foretold|false cure|set out for home'],
    [`actor=${WHO}<by gets=to place=by`, 'gone wild'],
    [
      `actor=${WHO}<to hit=by place=by`,
      'ran from them|came in from the wild|sent back|not let in|stayed|one of them now|lives with',
    ],
    // something is done to somebody: `by` who did it, `to` where they are from
    [
      `actor=by hit=${WHO}<to`,
      'price set|trader killed|never came back|waylaid|held up|stripped a stranger|stripped|killed a stranger|killed the beaten|kept the beaten|took somebody|took a toll|let live|got away|bread refused|beaten|murdered|killed|killed alone|killed at an inn|held|let go|caught stealing|had to go|set free|let back|wild one killed|lost to the wolf|fell on them',
    ],
    [
      `actor=by gets=${WHO}<to`,
      'fed a stranger|honoured a stranger|left things out|bread given|child returned|child fetched|child kept|a child was born',
    ],
    [
      `actor=by hit=${WHO}<by`,
      'put to death|ate the dead|maimed one of their own|struck by each|made unfree|sent off|toppled|beasts took|befell',
    ],
    [`actor=band hit=mind|${WHO}<to place=to`, 'clawed|mauled'],
    [`actor=by hit=${WHO}<from place=to owner=band`, 'it was a man'],
    [`actor=${WHO}<to hit=band place=to`, 'hit it'],
    [`hit=${WHO}<by`, 'died out there|rose against them'],
    [
      `hit=${WHO}<to place=to`,
      'died alone|the first is dead|died waiting|died|carried to the grave|burnt in the market|house ended|chased out|cheat caught|hoard found|thief found',
    ],
    [`hit=${WHO}<to place=to actor=by/of`, 'sent from court|dismissed|condemned|overthrown|slain'],
    [`actor=by hit=${WHO}<to place=node`, 'taken for the army|did not come home|carried in|died of wounds'],
    [`hit=mind|${WHO}<by`, 'maimed|fell in battle|accident'],
    [`gets=mind|${WHO}<by actor=by/from`, 'honoured'],
    [`hit=${WHO}<to actor=by about=of`, 'fell avenging'],
    [`hit=who/name<node`, 'boat lost'],
    // the judge: `by` has the post, `of` is what it was over
    [`actor=by/by hit=${WHO}<to place=to`, 'before the judge|cleared'],
    // at court `by` and `name` are two people who are known there by what they are called
    [
      `actor=by/by hit=${WHO} place=to`,
      'appointed|found taking|married|spoke against|talked round|no more bread|would not hear of it|said too much|looked at|regent|fought over the seat|word broken|torn down|burnt down|riot|order lifted|came to court|stood up|went over|joined the city',
    ],
    [`gets=${WHO} actor=by place=by`, 'crowned'],
    // those from the wood who come for the crown, and those they fetch to learn from (conquest.js, learning.js): `by` is the band
    [
      `actor=by hit=${WHO}<to place=to`,
      'took for what they know|took the heir|tried for the heir|judged their way',
    ],
    ['actor=by hit=to place=to', 'came for somebody|fed the horde|stormed the city|took the city'],
    [`actor=${WHO}<to gets=by`, 'learned it'],
    [`actor=${WHO}<by aim=to`, 'called the others|a horde gathers|the horde marches'],
    ['actor=by gets=to', 'joined the horde|soldiers ran to them'],
    [`actor=${WHO} gets=to about=/of place=by`, 'paid for the heir'],
    [`actor=${WHO} aim=to about=/of place=by`, 'would not pay'],
    ['actor=by hit=/name about=/of', 'kept both'],
    [`hit=${WHO}<to actor=by place=to`, 'the heir came home'],
    [
      'actor=by hit=to place=node',
      'laid siege|joined the siege|built for the siege|siege given up|came out at them',
    ],
    ['actor=by gets=to place=node', 'opened to them'],
    ['actor=by hit=to place=by', 'marched on the horde|the city rose'],
    ['hit=by', 'the horde is no more'],
    [
      `actor=${WHO}<by hit=to place=to`,
      'took the seat|a puppet on the seat|leads them now|is the law now|gathered in the square',
    ],
    [`actor=${WHO}<by aim=/of place=to`, 'fought for the lead'],
    ['actor=by hit=to place=side', 'the yoke is broken'],
    [`hit=${WHO} actor=/by`, 'killed with their house'],
    // beasts and things: `name` is what the beast is called, and `of` whose it is
    [
      'actor=by owner=to|mind/of thing=name place=node',
      'took the beast|ate the beast|sold the beast on|horse stolen|horse found|horse sold|horse died|horse killed|horse brought back|looked in the bags|horse given back|broke loose|accused over a horse',
    ],
    [
      'actor=by/of hit=to thing=name place=node',
      'knew the robbers|told the guards|fetched the beast|went for the beast|was beaten off|came too late|let the robbers be|bought another|saw the beast again',
    ],
    ['owner=to/of thing=name place=node', 'the beast came home'],
    [
      'thing=name',
      'saddle fell|joined the herd|changed the pot|became a hamlet|new homestead|broken|gathered|called|scattered|figure|sickness|sickness over',
    ],
    ['actor=by hit=mind|them|to/of place=node', 'on the road'],
    ['gets=mind/name actor=of place=node', 'ask over'],
    ['gets=mind/of actor=name place=to', 'paid back|never paid back'],
    ['actor=soul/name place=to', 'word of'],
    [
      'actor=by/of hit=to/name place=node',
      'asked for it back|asked their people|asked the wrong one|would not answer for them',
    ],
    ['actor=to/name hit=by/of place=node', 'would not give it back'],
    ['actor=by gets=to/of place=node', 'made it good'],
    ['actor=by/of gets=to/name place=node', 'stood by them'],
    [
      'actor=by/name place=node',
      'nicknamed|given to their own|the best of it|let it go|went with the wolf|got it back|opened a shop|took over the shop|came to it',
    ],
    ['hit=soul/name place=node', 'closed the shop'],
    ['actor=who|by owner=to place=node', 'taken up|arms found'],
    [`actor=mind|${WHO}<by hit=to`, 'led to victory|settled by two'],
    ['actor=by hit=to', 'would not settle it|would not abide by it'],
    [`actor=by hit=${WHO}`, 'carried in the wounded'],
    ['from=from place=node', 'sat out the storm|came spoilt'],
    // at court, and among those who set the manners: `by` is what they are called there
    [
      'actor=by/by about=soul/name',
      'asked round|behind the seat|everybody knows|does as they do|would not strike|would not go',
    ],
    [
      'actor=by/by hit=soul/name',
      'rose and lost|struck|struck again|lost their hold|put down|it was settled',
    ],
    ['actor=by/by gets=soul/name', 'gave them bread'],
    // who belongs to whom (bound.js): `by` is the great house or whoever rules, as they are called, and `soul` who it is about
    ['actor=by/by hit=soul/name place=to', 'gave their hands|fetched back'],
    ['actor=by/by place=to', 'born to it|unbound|taken for it'],
    ['actor=by/by place=node', 'land taken'],
    ['actor=soul/name place=to', 'ran from their lord'],
    ['actor=by gets=soul/name place=to', 'bought out'],
    ['place=to', 'most are bound|bonds broken'],
    ['actor=soul/name', 'held back|opened the granary|all are to|need not any more|done here now|live apart'],
    ['hit=soul/name', 'not paid|left behind|threw stones'],
    ['actor=of gets=mind/name place=node', 'never to be paid'],
    // what the traveller has to do with somebody
    [
      'hit=soul/name actor=by',
      'brought in|informed on|taken away|hanged|warned|bribed|promise broken|robbed a trap|left for good',
    ],
    ['gets=soul/name actor=by', 'gave|paid|worked|asked|paid back a meal|let them keep it'],
    ['actor=by/by gets=to thing=name', 'given a gift'],
    // somebody is blamed for what another did (evidence.js)
    [`hit=${WHO}<from place=to`, 'laid at their door'],
    [
      'actor=by/name about=mind/of place=to',
      'doubted it|asked about it|kept it to themselves|owned up to it|would not hear it',
    ],
    ['actor=by/name hit=mind/other about=/of place=node', 'said it to their face'],
    [`hit=${WHO} actor=by/other about=mind/of place=to`, 'their name was cleared'],
  ],
  // whoever it happened to is dead after it
  DIES = new Set('trader killed|never came back|killed a stranger|killed the beaten|clawed|it was a man|put to death|beasts took|died out there|died alone|the first is dead|died waiting|died|died of wounds|condemned|burnt in the market|slain|fell in battle|fell avenging|boat lost|pit death|pit order|school death|murdered|killed|killed alone|killed at an inn|wild one killed|lost to the wolf'.split('|')), // prettier-ignore
  SPEC = new Map(),
  PERSON =
    /^(p\d+|farm:\d+|(court|man|road|gate|rider|port|guest|who|lads?):.+|[a-z]+:\d+|[a-z]+:h\d+|.+#\d+)$/,
  ALL = ['actor', 'hit', 'aim', 'gets', 'owner', 'about'];

for (const [says, kinds] of READ) {
  const spec = says.split(' ').map(s => {
    const [role, rest] = s.split('='),
      [a, from] = rest.split('<'),
      [ids, name] = a.split('/');
    return { role, ids: ids.split('|'), name, from };
  });
  for (const k of kinds.split('|')) SPEC.set(k, spec);
}
// What is not in the table: whoever `by` is did it, and it happened to whoever `to` is.
const RULE = [
  { role: 'actor', ids: ['by'] },
  { role: 'hit', ids: ['to'] },
  { role: 'place', ids: ['node'] },
];
const text = v => (typeof v === 'string' && v ? v : undefined);

export const known = kind => SPEC.has(kind);
// Whether that is the id of somebody, and not of a place, a band or a side. 'you' is somebody.
export const somebody = id => id === 'you' || (typeof id === 'number' ? false : PERSON.test(id ?? ''));

export function roles(e) {
  const o = {},
    own = e.roles ?? {};
  for (const { role, ids, name, from } of SPEC.get(e.kind) ?? RULE) {
    const id = ids.map(k => e[k]).find(v => v !== undefined && v !== null),
      called = name && text(e[name]);
    if (role === 'place' || role === 'thing' || role === 'from') {
      if (id !== undefined) o[role] = id;
    } else if (id !== undefined || called) o[role] = { ...(id !== undefined && { id }), ...(called && { name: called }), ...(from && e[from] && { from: e[from] }) }; // prettier-ignore
  }
  // what a deed says of itself goes before what is read from it
  for (const k of ALL) if (own[k] !== undefined) o[k] = { ...o[k], id: own[k] };
  o.place ??= own.place ?? e.node;
  if (e.now !== undefined) o.as = e.now;
  if (e.saw?.length) o.seen = e.saw;
  if (o.aim && o.aim.id === o.hit?.id) delete o.aim;
  return o;
}
export const dies = e =>
  DIES.has(e.kind) || (e.kind === 'befell' && e.dead) ? (roles(e).hit ?? null) : null;
// Whether somebody is in it at all, as whatever: by id, and never by what they are called.
export const concerns = (e, id) => {
  const o = roles(e);
  return ALL.some(k => o[k]?.id === id) || o.as === id || !!o.seen?.includes(id);
};
