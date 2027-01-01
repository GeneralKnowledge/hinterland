// Far lands, and what somebody from there was brought up with. No people is written down here, and nobody: a far land is what it is like there (TRAITS), and how they
// settled what everybody has to settle (ASKS: what one does at the door, how one sits, what is in the cup, what is done for the dead ...) follows from that, and from
// chance. CORNERS are a few lands one can think of, so that what comes out hangs together; each land somebody comes from lies near one of them, some between two.
//   land(key)  'far 12': always the same one. { key, said, traits, names: [men, women], ends, pools, ways: [id ...] one answer to each question, call: [...] }
//   carried    what one person keeps of it: { from: key, has: { shoesoff: 0.8, ... } }. 1 is as at home, below GONE it is gone.
// How it goes from one to the next (children, wives and husbands, pupils, neighbours) is lives/afar.js; who keeps it where there are no families, whoever keeps the place.
import { hash } from './random.js';

export const GONE = 0.12,
  WHOLE = 0.5; // from here on they still do it as it was done there, and could say why
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  num = key => [...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 11);

// 0 to 1 each. sun: 0 ice .. 1 heat; herds: they live from beasts; crowd: many people, old towns; order: everybody has a place and keeps to it; war: there was much of it.
const TRAITS = ['sun', 'sea', 'high', 'dry', 'herds', 'crowd', 'order', 'war'];
// pools: how often each strand of skin, hair, red and blue is the darker (or the red, the blue) one: hues.js.
export const CORNERS = {
  isles: {
    said: 'the islands where the sun comes up',
    is: [0.35, 0.95, 0.5, 0.05, 0.05, 0.65, 0.95, 0.7],
    pools: [0.34, 0.97, 0, 0],
    names: [['Haruo', 'Kenji', 'Takeshi', 'Masaru', 'Jiro', 'Isamu', 'Noboru', 'Satoru'], ['Hana', 'Sayo', 'Kiku', 'Chiyo', 'Aoi', 'Tomoe', 'Yuki', 'Natsu']],
  },
  grass: {
    said: 'the grass country, where there is no tree for forty days',
    is: [0.3, 0, 0.45, 0.65, 1, 0.05, 0.35, 0.8],
    pools: [0.42, 0.95, 0.01, 0.03],
    names: [['Temur', 'Batu', 'Jochi', 'Arslan', 'Boldu', 'Ganzo', 'Otgon'], ['Sarnai', 'Oyun', 'Altan', 'Tsetse', 'Khulan', 'Naran', 'Solongo']],
  },
  spice: {
    said: 'a hot green coast at the far end of the sea',
    is: [0.95, 0.85, 0.15, 0.1, 0.25, 0.9, 0.6, 0.3],
    pools: [0.8, 0.98, 0, 0.01],
    names: [['Arun', 'Devan', 'Kiran', 'Madhav', 'Rohan', 'Suren', 'Vasu'], ['Meena', 'Kavya', 'Leela', 'Anjali', 'Malar', 'Rukmi', 'Tara']],
  },
  river: {
    said: 'the great river south of the sand',
    is: [1, 0.05, 0.05, 0.65, 0.65, 0.6, 0.45, 0.45],
    pools: [0.95, 1, 0, 0],
    names: [['Musa', 'Amadu', 'Sekou', 'Bakari', 'Ousman', 'Kofi', 'Demba'], ['Awa', 'Nyela', 'Fanta', 'Sira', 'Aminata', 'Kadi', 'Ramata']],
  },
  roof: {
    said: 'the mountains behind the mountains, where water will not boil hot',
    is: [0.15, 0, 1, 0.6, 0.75, 0.15, 0.5, 0.2],
    pools: [0.5, 0.97, 0, 0.01],
    names: [['Tenzin', 'Dorje', 'Norbu', 'Pasang', 'Lhakpa', 'Sonam'], ['Pema', 'Dolma', 'Yangchen', 'Lhamo', 'Diki', 'Karma']],
  },
  ice: {
    said: 'the white coast, where the sun stays away all winter',
    is: [0, 0.95, 0.3, 0.3, 0.35, 0, 0.1, 0.1],
    pools: [0.46, 0.96, 0, 0.02],
    names: [['Nanuq', 'Tulok', 'Anik', 'Siku', 'Kallik', 'Amaruq'], ['Aputi', 'Nivi', 'Sialuk', 'Ulloriaq', 'Panik', 'Taqqiq']],
  },
  gardens: {
    said: 'the towns with the blue roofs, beyond three deserts',
    is: [0.75, 0.05, 0.4, 0.95, 0.35, 0.95, 0.55, 0.5],
    pools: [0.55, 0.93, 0.03, 0.08],
    names: [['Farid', 'Dariush', 'Navid', 'Kamran', 'Yusuf', 'Omid', 'Behram'], ['Shirin', 'Laleh', 'Parisa', 'Nasrin', 'Golnar', 'Roya', 'Zahra']],
  },
  swells: {
    said: 'small islands so far out that one finds them by the stars',
    is: [0.9, 1, 0.3, 0.05, 0.05, 0.15, 0.4, 0.35],
    pools: [0.7, 0.95, 0.02, 0],
    names: [['Tane', 'Keoni', 'Manu', 'Rangi', 'Afa', 'Teva'], ['Moana', 'Leilani', 'Hina', 'Sina', 'Mere', 'Talia']],
  },
  canals: {
    said: 'the country of canals, where they write on everything',
    is: [0.55, 0.35, 0.35, 0.15, 0.1, 1, 0.85, 0.35],
    pools: [0.36, 0.97, 0, 0],
    names: [['Liang', 'Wen', 'Bolin', 'Shan', 'Tao', 'Renshu'], ['Mei', 'Lan', 'Xiu', 'Qing', 'Suyin', 'Hua']],
  },
}; // prettier-ignore

// What everybody has to settle, and answers to it. for: how well it goes with a land. we: how somebody says it who still does it whole; left: what is left of it
// when it has thinned out, by somebody who has never done it otherwise. seen: how others say it of them, after "They". odd: how strange it looks to the others here,
// 0 to 1; room: what it puts into a home (habits.js); wear: what of it shows in what they have on (clothes.js, `brought`); lean: what children are praised for, and
// so how they turn out; art: something done with the body that can be taught to others. shy: it is not taken up by neighbours.
export const ASKS = {
  door: {
    shoesoff: { for: t => 0.4 + t.order + 0.5 * t.sea - t.dry, we: 'Nobody carries the road into a house. The shoes stay at the door.', left: 'We take our shoes off at the door. Everybody does, surely?', seen: 'leave their shoes at the door', odd: 0.25, room: ['shoesoff'] },
    handswater: { for: t => 0.3 + t.dry + 0.6 * t.sun - 0.4 * t.sea, we: 'Whoever comes in is given water over their hands, before a word is said.', left: 'There is a jug by our door for the hands. There always was.', seen: 'pour water over your hands before they let you sit', odd: 0.2, room: ['washjug'] },
    sill: { for: t => 0.3 + 0.9 * t.herds + 0.4 * t.war, we: 'You never tread on the sill. It is the neck of the house.', left: 'Mind the sill. One steps over it. I could not tell you why.', seen: 'will not tread on a doorsill', odd: 0.3, room: [] },
    warmfirst: { for: t => 0.2 + 1.3 * (1 - t.sun) + 0.3 * t.sea - 0.5 * t.crowd, we: 'Whoever knocks is let in and warmed first. Names come after.', left: 'We do not ask who it is before the door is open.', seen: 'open the door before they ask who it is', odd: 0.1, room: [] },
  },
  sit: {
    mats: { for: t => 0.4 + t.order + 0.4 * t.sea, we: 'We sit on the floor, on mats, at a table as high as a hand. One sits straight there.', left: 'We like the low table better than the high one.', seen: 'eat sitting on the floor', odd: 0.3, room: ['lowtable'] },
    carpet: { for: t => 0.3 + t.dry + 0.5 * t.herds, we: 'A carpet is the house, and the walls are only round it. We all sit on it, round one dish.', left: 'There is one rug nobody here walks on in boots.', seen: 'all eat out of one dish on a rug', odd: 0.25, room: ['rug'] },
    ownstool: { for: t => 0.2 + 1.1 * t.sun + 0.3 * t.war - 0.5 * t.order, we: 'Everybody has a stool of their own, cut for them, and nobody else sits on it.', left: 'That one is my stool. Take any other.', seen: 'have a stool each, and nobody may sit on another’s', odd: 0.2, room: ['stools'] },
    furs: { for: t => 0.2 + 1.2 * (1 - t.sun), we: 'We sleep and sit on one broad bench of furs, all of us, and nobody is cold.', left: 'In winter we all move to one bench. It is warmer.', seen: 'all sleep on one bench', odd: 0.25, room: ['furs'] },
  },
  cup: {
    leaves: { for: t => 0.3 + t.order + 0.4 * t.crowd, we: 'Hot water on green leaves, and nobody speaks until the first bowl is empty.', left: 'We drink hot water with herbs in it, in the afternoon, from a bowl.', seen: 'drink hot water with leaves in it, without a word', odd: 0.2, room: ['kettle'] },
    butterbowl: { for: t => 0.1 + 1.6 * t.high * t.herds, we: 'Butter and salt in the hot bowl. It is a meal, and it keeps the wind out.', left: 'We put butter in it. Do not make that face, try it.', seen: 'put butter and salt into what they drink', odd: 0.3, room: ['kettle'] },
    threecups: { for: t => 0.2 + 0.9 * t.dry + 0.5 * t.crowd, we: 'Three small cups, one after the other. Who leaves before the third has insulted me.', left: 'Sit. You have not had your third cup.', seen: 'will not let you go before the third cup', odd: 0.1, room: ['kettle'] },
    sourmilk: { for: t => 0.1 + 1.4 * t.herds - 0.6 * t.crowd, we: 'Milk that has been beaten in a skin until it bites back. The first drops are for the sky.', left: 'The first drop goes on the ground. It is only manners.', seen: 'flick the first drop of every cup into the air', odd: 0.3, room: ['skinbag'] },
    redmilk: { for: t => 0.2 + t.sun * t.crowd + 0.3 * t.sea, we: 'Milk boiled with bark and seeds until the whole lane can smell it.', left: 'There is a bark that goes into the milk. My people were particular about it.', seen: 'boil their milk until it smells of bark and pepper', odd: 0.1, room: ['kettle'] },
  },
  dish: {
    twosticks: { for: t => 0.2 + t.order * t.crowd + 0.5 * t.sea * t.order, we: 'We eat with two sticks. A knife at the table is a threat.', left: 'We cut everything small before it comes to the table. It saves knives.', seen: 'eat with two little sticks', odd: 0.35, room: [] },
    redpods: { for: t => 0.2 + t.sun + 0.3 * t.crowd, we: 'If nobody weeps, it was not cooked properly.', left: 'We like it sharp. Ask before you take a second spoon.', seen: 'cook so hot that it makes one weep', odd: 0.2, room: ['pods'] },
    flatbread: { for: t => 0.3 + 0.8 * t.dry + 0.3 * t.herds, we: 'The bread is thin, and it is the spoon as well.', left: 'We bake it thin, on a stone. It is quicker.', seen: 'bake bread as thin as leather', odd: 0.1, room: [] },
    rawfish: { for: t => 0.1 + t.sea * (1.3 - t.sun) + 0.2 * t.order, we: 'Fish should be cut and eaten while it still knows the water. A fire only spoils it.', left: 'We eat the first fish of the year as it is, without a fire.', seen: 'eat fish that has never seen a fire', odd: 0.45, room: [] },
    steamed: { for: t => 0.2 + 0.7 * t.high + 0.5 * t.crowd - 0.4 * t.sun, we: 'Meat folded into dough, in steam. Everybody folds, and one can tell whose each one is.', left: 'On feast days we all sit and fold dough. Each does it differently.', seen: 'fold meat into little parcels of dough', odd: 0.05, room: [] },
  },
  wash: {
    hottub: { for: t => 0.2 + t.order + 0.4 * t.high - 0.5 * t.dry, we: 'Every evening in hot water up to the chin. The eldest goes first.', left: 'We heat the tub oftener than others do. It is good for the back.', seen: 'sit in hot water every evening', odd: 0.35, room: ['deeptub'] },
    sweat: { for: t => 0.1 + 1.2 * (1 - t.sun) + 0.3 * t.herds, we: 'Hot stones, a shut door, and then out into the snow.', left: 'When somebody has a cold we shut them in with hot stones.', seen: 'shut themselves in with hot stones and run out into the snow', odd: 0.4, room: [] },
    oil: { for: t => 0.1 + t.sun * 0.8 + 0.4 * t.dry, we: 'Oil first, and then a scraper. Soap is for shirts.', left: 'We rub oil into the children’s hair in winter.', seen: 'rub themselves with oil', odd: 0.25, room: [] },
    smoke: { for: t => 0.2 + 0.7 * t.herds + 0.3 * t.dry, we: 'Smoke of the right herbs cleans better than water, and water is for drinking.', left: 'We carry smoke through the house when somebody has been ill.', seen: 'carry smoke through the house', odd: 0.3, room: [] },
  },
  dead: {
    shelf: { for: t => 0.3 + t.order + 0.4 * t.crowd, we: 'Those who were before us have a shelf, and a bowl, and every morning they are told what there is to tell.', left: 'There is a shelf with a bowl on it. Nobody puts anything else there.', seen: 'keep a bowl filled for their dead', odd: 0.35, room: ['deadshelf'], shy: true },
    namesback: { for: t => 0.2 + 0.8 * t.herds + 0.6 * t.war - 0.2 * t.crowd, we: 'A child has to know the names of those before it, seven back, before it gets a knife.', left: 'We had to learn the names of our people by heart. I can still do it, nearly.', seen: 'teach their children a long row of names', odd: 0.1, room: [], shy: true },
    lights: { for: t => 0.2 + 0.9 * t.sea + 0.4 * t.crowd, we: 'Once a year we put lights on the water, one for each of them, and let them go.', left: 'In late summer we put a light on the water. The children like it.', seen: 'put little lights on the water, for their dead', odd: 0.15, room: ['paperlamp'] },
    knots: { for: t => 0.2 + 0.9 * t.high + 0.4 * t.dry, we: 'We tie a strip of cloth where the wind blows. It says the prayer as often as it moves.', left: 'We tie a rag to the tree when somebody dies.', seen: 'tie rags to a tree and say the wind prays', odd: 0.3, room: ['strips'] },
  },
  hello: {
    bow: { for: t => 0.2 + 1.2 * t.order, we: 'One bends, and the younger bends lower.', left: 'They laugh at us because we nod so much.', seen: 'bend low before they say good day', odd: 0.25, room: [], how: 'bends a little before speaking' },
    heart: { for: t => 0.3 + 0.7 * t.dry + 0.5 * t.sun, we: 'The hand goes to the heart, so that the other knows where it is.', left: 'I put my hand there when I greet somebody. I never notice.', seen: 'lay a hand on the heart when they greet you', odd: 0.1, room: [], how: 'lays a hand on the heart' },
    brow: { for: t => 0.1 + 0.9 * t.sea * (1.2 - t.order) + 0.3 * (1 - t.crowd), we: 'Brow to brow, and one breathes in. Then we have met.', left: 'At home we lean our heads together. Not with strangers any more.', seen: 'put their brow to yours', odd: 0.4, room: [], how: 'leans the head forward, and thinks better of it' },
    beasts: { for: t => 0.1 + 1.1 * t.herds, we: 'First one asks how the beasts are. Then the children. Then it is polite to ask about you.', left: 'And how are your animals? Well, one has to begin somewhere.', seen: 'ask after your animals before they ask after you', odd: 0.1, room: [], how: 'asks first whether your animals are well' },
  },
  praise: {
    word: { for: t => 0.2 + t.order + 0.3 * t.war, we: 'A child is praised for one thing: having done what it said it would.', left: 'You do what you said. My father was hard about that, and his mother was harder.', seen: 'would rather starve than break their word', odd: 0, room: [], lean: 'dutiful', shy: true },
    guest: { for: t => 0.3 + 0.7 * t.dry + 0.3 * t.herds, we: 'The best piece is the guest’s. A child who reaches for it goes to bed hungry.', left: 'Whoever sits at our table gets the best piece. That is just how it is.', seen: 'give their best piece to whoever drops in', odd: 0, room: [], lean: 'kind', shy: true },
    first: { for: t => 0.1 + 0.8 * t.war + 0.4 * t.herds - 0.3 * t.order, we: 'Fall off, get on again. Nobody asks how often you fell.', left: 'In our family nobody cries over a fall.', seen: 'put their children on a horse before they can walk', odd: 0.05, room: [], lean: 'bold', shy: true },
    ask: { for: t => 0.2 + 0.9 * t.crowd - 0.2 * t.order + 0.2 * t.sea, we: 'A child that asks three questions in a day gets something sweet. The answers are their own affair.', left: 'We are the ones who always ask. I know what they say about it.', seen: 'let their children ask anybody anything', odd: 0.05, room: [], lean: 'open', shy: true },
    share: { for: t => 0.2 + 0.8 * (1 - t.crowd) + 0.3 * t.sea, we: 'What one has caught belongs to all who are hungry. Keeping it is a sickness.', left: 'It is not ours if somebody next door has nothing.', seen: 'share out whatever they have, down to the bone', odd: 0, room: [], lean: '-greedy', shy: true },
  },
  work: {
    flaw: { for: t => 0.3 + 0.7 * t.dry + 0.4 * t.crowd, we: 'I leave one fault in everything I make, where nobody looks. Only heaven finishes things.', left: 'There has to be one wrong stitch in it. Otherwise it is bad luck.', seen: 'leave a fault in everything they make, on purpose', odd: 0.1, room: [] },
    again: { for: t => 0.3 + 1.1 * t.order, we: 'If it is not right I break it up and begin again. The one who bought it need not know it was the fourth.', left: 'I do things over until they are right. It drives the others mad.', seen: 'do everything over until it is right', odd: 0.05, room: [] },
    seam: { for: t => 0.2 + 0.6 * t.order + 0.5 * t.sea, we: 'A thing that was broken and mended is worth more. So the mend has to shine.', left: 'We mend with a bright thread. Why hide it?', seen: 'mend things so that one sees it', odd: 0.1, room: ['mendedbowl'] },
    singing: { for: t => 0.2 + 0.8 * t.sun + 0.4 * t.sea, we: 'There is a song for each work. Without it the hands forget where they are.', left: 'I hum when I work. It is always the same one. I do not know the words.', seen: 'sing the whole time they work', odd: 0.1, room: [] },
  },
  body: {
    staff: { for: t => 0.2 + 0.8 * t.order + 0.4 * t.war, we: 'Before sunrise the same forty movements with the staff. After ten years one begins to do them well.', left: 'I stretch in the mornings, in a certain way. My grandfather did it with a stick.', seen: 'swing a staff at nobody every morning', odd: 0.35, room: ['staffs'], art: 'the staff' },
    wrestle: { for: t => 0.2 + 0.9 * t.herds + 0.4 * t.war, we: 'You hold the other by the belt, and whoever touches the ground with a knee has lost. Then you help him up.', left: 'We wrestle on feast days. By the belt, or it does not count.', seen: 'settle things by wrestling, and then embrace', odd: 0.1, room: [], art: 'the belt' },
    dance: { for: t => 0.1 + 0.9 * t.sun + 0.5 * t.sea, we: 'It looks like a dance. That is so that nobody forbids it.', left: 'There is a dance we do at weddings, with kicks in it.', seen: 'dance as if somebody stood before them', odd: 0.2, room: ['handdrum'], art: 'the kicking dance' },
    sitstill: { for: t => 0.2 + 0.7 * t.high + 0.4 * t.crowd, we: 'I sit, and count my breath to ten, and begin again. That is all, and it is not easy.', left: 'When it is too loud I count my breath. I learned it at home.', seen: 'sit and do nothing at all for an hour', odd: 0.3, room: ['cushion'], art: 'sitting still' },
  },
  wear: {
    wrapped: { for: t => 0.2 + 0.8 * t.order + 0.3 * t.high, we: 'The coat is laid over, left side on top, and a sash holds it. The other way round is for the dead.', left: 'We wear the coat laid over. It is warmer, try it.', seen: 'wear the coat laid over, with a sash', odd: 0.15, room: [], wear: 'wrapped' },
    wound: { for: t => 0.1 + 0.9 * t.dry + 0.5 * t.sun, we: 'The cloth is as long as the house, and one can tell from how it is wound whose son one is.', left: 'I wind a cloth round my head for work. Everybody at home does.', seen: 'wind a cloth round their heads', odd: 0.2, room: [], wear: 'wound' },
    border: { for: t => 0.3 + 0.5 * t.high + 0.5 * t.herds, we: 'The band on the hem says which valley. Anybody could read mine, there.', left: 'That pattern on the hem is ours. My mother had it from hers.', seen: 'stitch the same pattern on every hem', odd: 0.05, room: [], wear: 'border' },
    oneblue: { for: t => 0.3 + 0.6 * t.sun + 0.3 * t.crowd, we: 'There is only one blue, and it takes nine days in the pot.', left: 'We dye it blue, all of it. I would not feel dressed otherwise.', seen: 'dye everything the same deep blue', odd: 0.05, room: [], wear: 'oneblue' },
  },
}; // prettier-ignore
export const WAYS = Object.fromEntries(Object.entries(ASKS).flatMap(([ask, l]) => Object.entries(l).map(([id, w]) => [id, { id, ask, ...w }]))); // prettier-ignore

// What somebody was there, and why they are there no longer. for: how well it goes with the land; trades: what they can turn to here, whichever there are fewest of;
// was: after "I was"; why: after "..., and"; they: how a grandchild tells it; some: how it is told when nobody knows any more; thing: what they have with them.
// body: they are good at what is taught with the body there. bold, dutiful ...: how such somebody is.
export const CALLS = {
  sword: { for: t => 2 * t.war * t.order, trades: ['guard', 'woodcutter', 'fisher'], was: 'a lord’s sword', why: 'my lord was killed and I was not', they: 'carried a sword for a lord, and the lord died', some: 'had fought a whole army, or run away from one', thing: 'a long blade in a cloth', body: true, is: { dutiful: 0.9, bold: 0.8, open: 0.25 } },
  rider: { for: t => 1.6 * t.war * t.herds, trades: ['guard', 'woodcutter', 'fisher'], was: 'a rider with nine horses', why: 'the winter took the horses, and the neighbours took the grass', they: 'had nine horses, and lost them in one winter', some: 'was born on a horse, they say', thing: 'a bow made of horn', body: true, is: { bold: 0.9, open: 0.6 } },
  forge: { for: t => 0.3 + 0.5 * t.order + 0.4 * t.crowd, trades: ['smith'], was: 'a smith who folds iron', why: 'I made a blade for the wrong one', they: 'was a smith, and made a blade for the wrong one', some: 'could make iron sing', thing: 'a small hammer with a worn handle', is: { dutiful: 0.8 } },
  loom: { for: t => 0.3 + 0.5 * t.crowd + 0.3 * t.high, trades: ['weaver'], was: 'a weaver', why: 'they wanted to choose whom I married', they: 'was a weaver, and would not marry as they wanted', some: 'had woven for a queen, if you believe it', thing: 'a comb of bone for the loom', is: { bold: 0.65, kind: 0.6 } },
  ship: { for: t => 0.1 + 0.9 * t.sea, trades: ['fisher', 'builder'], was: 'on a ship', why: 'the ship went down and I did not', they: 'came off a ship that went down', some: 'had come out of the sea', thing: 'a stone with a hole in it, on a cord', is: { open: 0.7, bold: 0.6 } },
  goods: { for: t => 0.2 + 0.7 * t.crowd + 0.3 * t.dry, trades: ['merchant', 'innkeeper'], was: 'a trader with eleven loads of cloth', why: 'the road ate it, a little every day', they: 'was a trader who lost everything on the road', some: 'had been rich once', thing: 'a pair of scales in a box', is: { open: 0.75, greedy: 0.55 } },
  songs: { for: t => 0.2 + 0.6 * t.sun + 0.4 * t.herds, trades: ['innkeeper', 'weaver'], was: 'one who keeps the songs of a family', why: 'the last of that family died in my arms', they: 'knew the songs of some great family by heart', some: 'could sing for three days', thing: 'a small harp with a gourd for a belly', is: { open: 0.85, kind: 0.7 } },
  stars: { for: t => 0.1 + 0.7 * t.crowd + 0.4 * t.dry, trades: ['builder', 'merchant'], was: 'one of those who measure the sky', why: 'I said what I had measured', they: 'measured the sky for a king, who did not like what came out', some: 'knew the day of their own death', thing: 'a brass ring with notches', is: { dutiful: 0.6, open: 0.6 } },
  cook: { for: t => 0.3 + 0.5 * t.crowd, trades: ['innkeeper'], was: 'a cook in a house with forty tables', why: 'somebody at one of them was poisoned, and not by me', they: 'was a cook, and somebody was poisoned, and it was not the cook', some: 'had poisoned a prince', thing: 'a knife as thin as a leaf', is: { kind: 0.6, bold: 0.55 } },
}; // prettier-ignore

const lands = new Map();
export function land(key) {
  let o = lands.get(key);
  if (o) return o;
  const k = num(key),
    h = (...a) => hash(k, a.reduce((n, v) => n * 53 + v, 7), 3301),
    all = Object.values(CORNERS),
    a = Math.floor(h(1) * all.length) % all.length,
    near = all[a],
    other = all[(a + 1 + Math.floor(h(2) * (all.length - 1))) % all.length],
    // most lie close to one; some halfway to another, and are like neither
    lies = h(3) < 0.25 ? 0.25 + 0.25 * h(4) : 0.1 * h(4),
    traits = Object.fromEntries(TRAITS.map((t, i) => [t, clamp(near.is[i] + (other.is[i] - near.is[i]) * lies + 0.24 * (h(5, i) - 0.5))])), // prettier-ignore
    best = (l, n) => Object.entries(l).map(([id, w], i) => [id, w.for(traits) * (0.7 + 0.6 * h(6, n, i))]).sort((x, y) => y[1] - x[1]).map(x => x[0]); // prettier-ignore
  o = {
    key,
    said: near.said,
    traits,
    pools: near.pools.map((v, i) => v + (other.pools[i] - v) * lies * 0.6),
    names: near.names,
    ways: Object.values(ASKS).map((l, n) => best(l, n)[0]),
    call: best(CALLS, 40),
  };
  lands.set(key, o);
  return o;
}
// A name for somebody from there. taken(name): somebody has it already.
export function named(key, sex, u, taken = () => false) {
  const l = land(key).names[sex],
    free = l.filter(n => !taken(n));
  return (free.length ? free : l)[Math.floor(u * (free.length || l.length) * 0.9999)];
}
const SOUND = /[aeiou]/i;
// A name that has something of both: how one begins (Take-shi) and how the other ends (Os-mund).
export function mixed(far, here) {
  let n = far.search(/[aeiou][^aeiou]/i) + 2; // to the sound behind the first vowel,
  if (n < 2) n = far.length;
  else if (SOUND.test(far[n] ?? '') && n + 1 < far.length + 1) n++; // and the vowel after that, if there is one
  const head = far.slice(0, n),
    tail = (here.match(/(st|[^aeiou])?[aeiou][^aeiou]*$/i)?.[0] ?? 'ric').toLowerCase();
  return head + (SOUND.test(tail[0]) && SOUND.test(head.at(-1)) ? 'n' : '') + tail;
}
// What is left of it, a good deal further on. What falls below GONE is dropped.
export const thinned = (has, k) => Object.fromEntries(Object.entries(has).map(([id, v]) => [id, Math.round(v * k * 100) / 100]).filter(x => x[1] >= GONE)); // prettier-ignore
// Those that are still there, the strongest first.
export const kept = (has, from = GONE) => Object.keys(has ?? {}).filter(id => has[id] >= from && WAYS[id]).sort((x, y) => has[y] - has[x] || (x < y ? -1 : 1)); // prettier-ignore
// How one of them speaks of it.
export const says = (id, much) => WAYS[id][much >= WHOLE ? 'we' : 'left'];
// How much somebody has a mind for one of these things, 0 to 1.5. n: their number; of: the number of whoever of their blood came from there, null if nobody did.
// Every family holds on to two or three of them, and the rest wears off in a generation or two. One in nine is proud of where they come from, and keeps more.
const letter = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
export function bent(n, of, w) {
  const all = of === null ? 0.3 : hash(of, letter(w), 3319);
  return clamp(0.5 * hash(n, letter(w), 3313) + 0.45 * all - 0.07 + (all > 0.76 ? 0.28 : 0) + (of !== null && hash(n, 5, 3317) < 0.11 ? 0.3 : 0), 0, 1.5); // prettier-ignore
}
