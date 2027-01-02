// What people do on an ordinary day besides what a story asks of them: they sweep, eat, mend, count, visit, mourn. Each of it has a reason, and the reason is kept with it,
// so that somebody can be asked why, and a test can look whether it was so. Three things are kept apart:
//   what somebody needs or wants      whoever keeps the people says so: a street (hinterland/js/street/ordinary.js), a farm, an office
//   what they are at, where and why   a stretch of their day: { task, why, of: whom it is about }, one of DOES here
//   how it looks                      `act` of a task, a movement of base/uses.js or gestures.js, and only if somebody is near enough to see it
// Nothing of it is a deed: that somebody swept is not remembered by anybody. What comes of it (a clean floor, a coin spent) is.
//
//   best(l, gap)     the one of several wants that comes first: [{ task, urge 0 to 1, long, far }], of those for which there is time. long, far: parts of a day
//   tells(more), says(more)   in words, as others would say it and as they would. more: { task, why, of: name of whom it is about, it: a thing }
// DOES[task] = { act, seat: what they sit on while they do it (seat.js), round: for a movement that is over once it is done: after how many seconds it begins again, they, why: { reason: in words }, me: { reason, or _ for any: what they say } }. A reason that is not in there is a fault, and tests/ordinary.test.mjs says so.

export function best(l, gap) {
  let b = null;
  for (const o of l) if (o.urge > 0 && o.long + (o.far ?? 0) <= gap && (!b || o.urge > b.urge)) b = o;
  return b;
}
// `{of}` and `{it}` are put in; they: after the name. me: what one hears when one asks.
export const DOES = {
  // ---- a house
  breakfast: { they: 'has breakfast at home', why: { hungry: 'the day begins' }, me: { _: 'I have just eaten. Bread, and what was left on the bread.' } }, // prettier-ignore
  lunch: { they: 'eats at home', why: { relieved: 'they have been relieved, and something has been kept warm for them', hungry: 'it is noon, and there is bread in the house' }, me: { relieved: 'They eat at their hours and I at mine. There is always something under the lid.', _: 'It is noon. Whatever it is, it can wait until the bread is gone.' } }, // prettier-ignore
  counter: { act: 'munch', they: 'eats beside the work', why: { alone: 'nobody else could mind the shop', customer: 'somebody is expected' }, me: { alone: 'I eat here. If I go in, that is when somebody comes.', customer: 'Do not mind me. Somebody is coming, and until then I chew.' } }, // prettier-ignore
  stall: { act: 'munch', they: 'eats something from a stall', why: { market: 'there is a market, and a penny to spare', bread: 'there is not enough bread at home' }, me: { market: 'A penny, and I did not have to cook it. That is what a market is for.', bread: 'There was not enough on the table for all of us, so I said I would eat out.' } }, // prettier-ignore
  fasts: { act: 'idle-foldarms', they: 'goes without', why: { poor: 'there is no bread in the house and no coin to buy any', forgot: 'their dinner is on the table at home', gone: 'somebody has taken their dinner' }, me: { forgot: 'It is on the table at home. I know exactly where. Next to the knife.', gone: 'It lay here. I was standing beside it. I am the guard.', _: 'The others are eating. I am looking at the weather.' } }, // prettier-ignore
  supper: { they: 'has supper at home', why: { hungry: 'the day is over' }, me: { _: 'Supper. Then bed.' } },
  cooks: { they: 'cooks', why: { supper: 'the others want to eat when they come in' }, me: { _: 'If I stand here much longer it will burn.' } }, // prettier-ignore
  sweeps: { act: 'sweep', they: 'sweeps', why: { dirt: 'the floor has not been done for days', street: 'the street has come in at the door', closing: 'the work is done and the floor is full of it' }, me: { dirt: 'I did this three days ago. One would not think so.', street: 'What lies out there comes in. I put it back out.', closing: 'What I made today I have put away. What fell down I sweep up.' } }, // prettier-ignore
  washes: { act: 'rub', they: 'does the washing', why: { dirty: 'there is nothing clean left' }, me: { _: 'We were down to one clean shirt, and we were not agreed whose it was.' } }, // prettier-ignore
  mends: { act: 'darns', seat: 'stool', they: 'mends clothes', why: { worn: 'something is through at the elbows' }, me: { _: 'It is more patch than coat. But it is our patch.' } }, // prettier-ignore
  repairs: { act: 'hammer', they: 'repairs {it}', why: { broken: 'it broke, and a new one costs money' }, me: { _: 'It is {it}. I have said for days that I would see to it.' } }, // prettier-ignore
  tends: { they: 'sits with {of}', why: { ill: '{of} is ill' }, me: { _: '{of} is lying in there, and I do not like the sound of it.' } }, // prettier-ignore
  rests: { act: 'sit-ground-idle', they: 'sits before the door', why: { old: 'the legs are not what they were', done: 'there is nothing that has to be done now', waits: 'somebody is expected' }, me: { old: 'At my age one sits down before one is tired. That is the whole secret.', done: 'I am sitting. Nobody can say that I did not do the rest first.', waits: 'Somebody is coming by, so there is no use in beginning anything.' } }, // prettier-ignore
  home: { they: 'goes home', why: { evening: 'it is getting dark', nothing: 'there is nothing more to do outside' }, me: { _: 'Home.' } }, // prettier-ignore
  hearth: { they: 'sits at home', why: { nothing: 'there is nothing that has to be done now' }, me: { _: 'I am sitting down. It has been known to happen.' } }, // prettier-ignore
  bed: { act: 'makesbed', they: 'makes the beds', why: { morning: 'they are all up' }, me: { _: 'Everybody gets up, and nobody has lain in it.' } }, // prettier-ignore
  minds: { act: 'cradles', they: 'sees to {of}', why: { small: '{of} is too small to be left alone' }, me: { _: '{of} is asleep. If you wake {of} you can have {of}.' } }, // prettier-ignore
  // ---- others
  gossips: { act: 'whispers', they: 'whispers about {of}', why: { news: 'something has happened to {of}' }, me: { _: 'We were talking about the weather. And a little about {of}.' } }, // prettier-ignore
  listens: { act: 'idle-listening', they: 'hears about {of}', why: { news: 'something has happened to {of}' }, me: { _: 'I have not asked. I was told. That {of}, of all people.' } }, // prettier-ignore
  dice: { act: 'throwsdice', round: 5, they: 'throws dice with {of}', why: { relief: 'they have an hour off, and there is nothing else to do', done: 'the work is done, and there is a penny to lose' }, me: { _: 'It is only a penny. It was only a penny last time, too.' } }, // prettier-ignore
  makesup: { act: 'idle-talking', they: 'makes it up with {of}', why: { words: 'they have not spoken since they quarrelled' }, me: { _: 'We had words, {of} and I. Now we have others.' } }, // prettier-ignore
  visits: { act: 'idle-talking', they: 'visits {of}', why: { parent: 'it is some days since they saw each other, and that is their own parent', child: 'it is their child, and has a door of its own now', friend: 'they like each other', ill: '{of} is ill' }, me: { parent: 'I have come to see {of}. One has only so many parents.', child: '{of} has a door of their own now. I only look whether it shuts.', friend: 'I was going by, and {of} was in. That is all there is to it.', ill: '{of} is ill. I brought nothing but myself.' } }, // prettier-ignore
  hosts: { act: 'idle-listening', they: 'talks with {of}', why: { visit: '{of} has come by' }, me: { _: '{of} has come by. The work is still there tomorrow.' } }, // prettier-ignore
  shares: { act: 'idle-talking', they: 'brings {of} bread', why: { hungry: 'they have nothing in the house there, and here there is some over' }, me: { _: 'It was baked already. It would only have gone hard. Say nothing about it to {of}.' } }, // prettier-ignore
  quarrels: { act: 'points', round: 4, they: 'has words with {of}', why: { money: 'there is not enough money in the house', hungry: 'there is not enough to eat', temper: 'one of them has a temper' }, me: { money: 'We are talking about money. We always are when there is none.', hungry: 'It is about a piece of bread. It is always about something large.', temper: 'It is between me and {of}. And now the whole street.' } }, // prettier-ignore
  fetches: { act: 'idle-talking', they: 'calls {of} in', why: { evening: 'a small child should be home by now' }, me: { _: 'Time to come in, {of}! No. Now.' } }, // prettier-ignore
  grave: { act: 'pray', they: 'goes to the grave of {of}', why: { lately: '{of} has not been dead for long', day: 'it was on this day that {of} died', misses: '{of} is still missed' }, me: { lately: 'I am going out to {of}. I do not know what I do there. I go.', day: 'It is the day. I go out to {of} every year, whatever the weather.', misses: 'I am going to look after the grave. {of} would have let it run wild.' } }, // prettier-ignore
  tavern: { they: 'goes to the tavern', why: { alone: 'there is nobody at home', poor: 'there is nobody at home, though there is hardly the money for it' }, me: { alone: 'It is warm there, and somebody talks.', poor: 'I can make one mug last until the bell. It is not the beer.' } }, // prettier-ignore
  hides: { act: 'holdsshut', they: 'stays behind the door', why: { rent: 'the rent is owed, and {of} is in the street' }, me: { _: 'Not so loud. Is {of} gone?' } }, // prettier-ignore
  sick: { act: 'issick', round: 7, they: 'is sick before the door', why: { ale: 'it was late yesterday, at the tavern' }, me: { _: 'It was something I ate. With the sixth cup.' } }, // prettier-ignore
  answers: { act: 'idle-listening', they: 'answers {of}', why: { rent: 'the rent is owed', theft: 'something is missing in the house, and {of} has come about it', words: 'the whole street heard them yesterday' }, me: { theft: 'It was there in the evening and in the morning it was not. That is all I know, and {of} has written down less.', words: '{of} wants to know what the noise was. It was a conversation.', _: 'I am telling {of} about next week. I told {of} about it last week, too.' } }, // prettier-ignore
  reads: { act: 'tiesletter', they: 'goes through a letter', why: { letter: 'it has come from {of}' }, me: { _: 'It is from {of}. I know it by heart, and I look again whether it still says so.' } }, // prettier-ignore
  posts: { act: 'idle-talking', they: 'takes a letter to the post', why: { letter: 'it is for {of}, who has gone away' }, me: { _: 'It is for {of}. I do not know whether the road is dry there.' } }, // prettier-ignore
  buys: { act: 'idle-listening', they: 'buys {it} from {of}', why: { worn: 'the old one is done for', avoids: 'the old one is done for, and they do not go to the nearer shop any more' }, me: { worn: 'I need {it}. I have needed it since spring, and now it cannot be put off.', avoids: 'I need {it}. There is somebody nearer who makes it. I would sooner go without.' } }, // prettier-ignore
  browses: { act: 'idle-listening', they: 'looks at the stalls', why: { market: 'there is a market' }, me: { _: 'I am only looking. I said so to the last one, too.' } }, // prettier-ignore
  // ---- on a street
  slops: { they: 'empties the bucket', why: { morning: 'it is full' }, me: { _: 'Mind your feet.' } },
  bread: { act: 'idle-listening', they: 'waits for bread', why: { none: 'there is none for today' }, me: { _: 'I am waiting for bread. So is everybody in front of me.' } }, // prettier-ignore
  vends: { act: 'idle-talking', they: 'sells at a stall', why: { market: 'there is a market today' }, me: { _: 'Buy something or move on. I say it kindly.' } }, // prettier-ignore
  hawks: { act: 'idle-talking', they: 'carries bread up and down the street', why: { share: 'one penny in four is theirs' }, me: { _: 'Fresh! Well. From today.' } }, // prettier-ignore
  hopes: { act: 'idle-foldarms', they: 'waits to be taken on', why: { work: 'whoever stands there early may be given work' }, me: { _: 'One stands here and tries to look strong.' } }, // prettier-ignore
  carries: { act: 'interact', they: 'carries a load to {of}', why: { order: '{of} has asked for it' }, me: { _: 'It goes to {of}. Two pence. Out of the way.' } }, // prettier-ignore
  rakes: { act: 'rake', they: 'rakes the gutter', why: { foul: 'it is nearly full' }, me: { _: 'I start at the top. By the time I am at the bottom, the top is full.' } }, // prettier-ignore
  empties: { they: 'empties the pits', why: { pits: 'they are full, and nobody wants to see it done by day' }, me: { _: 'You have not seen me. That is what they pay the penny for.' } }, // prettier-ignore
  // ---- the guard
  watches: { act: 'idle-a', they: 'goes round with the lantern', why: { night: 'the bell has gone', theft: 'something was stolen here lately' }, me: { night: 'Up to the end, and back. Then up to the end.', theft: 'Something was taken here. So we look behind things, too.' } }, // prettier-ignore
  sleeps: { they: 'sleeps', why: { watch: 'they were out with the lantern all night', post: 'they have stood for most of a day' }, me: { post: 'I have stood for three quarters of a day. Now I lie for what is left of it.', _: 'I was up all night so that you could sleep. Now it is the other way round.' } }, // prettier-ignore
  guards: { act: 'idle-a', they: 'stands at the gate', why: { gate: 'whoever comes in comes past there', market: 'on a market day there are hands in other people’s pockets', relief: 'it is their turn' }, me: { gate: 'I look at everybody who comes in. Most of them look at the spear.', market: 'Keep your hand on your purse. And keep it on your own.', relief: 'I stand here until somebody else does.' } }, // prettier-ignore
  patrols: { act: 'idle-a', they: 'walks down the street and back', why: { day: 'somebody has to be seen there', market: 'there is a market, and a crowd', theft: 'something was stolen here lately' }, me: { day: 'I walk up and down. It helps, they say. Nobody can say against what.', market: 'So many people, and every one of them is looking the other way.', theft: 'Somebody took something. I walk about, and look as if I knew who.' } }, // prettier-ignore
  inquires: { act: 'idle-listening', they: 'asks {of} about what is missing', why: { theft: 'something was taken there' }, me: { _: 'I am asking {of} what is gone. It becomes more every time I ask.' } }, // prettier-ignore
  warns: { act: 'points', round: 4, they: 'tells {of} to keep it down', why: { words: 'the whole street heard them yesterday' }, me: { _: 'I have told {of}: quarrel, by all means, but indoors.' } }, // prettier-ignore
  reports: { act: 'idle-talking', they: 'makes a report', why: { theft: 'something was stolen while they had the watch', counted: 'the wall-penny has been counted' }, me: { theft: 'I had the watch, and something is gone. I have to say so up there. I have been practising.', counted: 'I take them the sum. They always ask whether that is all.' } }, // prettier-ignore
  oils: { act: 'whet', they: 'rubs down the spear', why: { rust: 'it has not been done for a week, and it rusts' }, me: { _: 'It has never been in anybody. It rusts all the same.' } }, // prettier-ignore
  messes: { act: 'munch', they: 'eats out of the common pot', why: { pot: 'they have been relieved, and it is still warm', thin: 'they have been relieved, and there is not much in it' }, me: { pot: 'Beans. It was beans yesterday. I have asked about tomorrow.', thin: 'It is water that has been told about a bean.' } }, // prettier-ignore
  grumbles: { act: 'idle-talking', they: 'grumbles with {of}', why: { unpaid: 'they have not been paid' }, me: { _: 'We were talking about our pay, {of} and I. About where it might be.' } }, // prettier-ignore
  packed: { act: 'munch', they: 'eats what they have brought along', why: { post: 'they cannot leave their post', forgot: 'it was forgotten, and has been brought after them' }, me: { forgot: 'I had left it on the table. I will hear about that this evening.', _: 'Bread from home. I may not go in for it, so it comes out with me.' } }, // prettier-ignore
  brings: { act: 'serves', they: 'brings {of} the dinner', why: { forgot: 'it was left on the table at home' }, me: { _: 'This was on the table, and {of} was not. It is not the first time.' } }, // prettier-ignore
  escorts: { act: 'idle-a', they: 'goes along with {of}', why: { count: 'there is coin in the bag' }, me: { _: 'I stand behind {of}. It makes people better at sums.' } }, // prettier-ignore
  // ---- whoever has houses to let, and the reckoner
  duns: { act: 'idle-talking', they: 'asks {of} for the rent', why: { rent: 'it is owed' }, me: { _: 'I know that {of} is in there. Curtains do not move by themselves.' } }, // prettier-ignore
  collects: { act: 'idle-talking', they: 'collects from {of}', why: { rent: 'it is rent day', wall: 'every door pays for the wall' }, me: { rent: 'Rent day. They are all so busy on rent day. {of} too.', wall: 'One penny for the wall, from {of} like from everybody. I do not build it. I only count it.' } }, // prettier-ignore
  pays: { act: 'serves', they: 'pays {of} the rent', why: { rent: 'it is rent day' }, me: { _: 'There it goes. I had it for a whole week.' } }, // prettier-ignore
  looksat: { act: 'shadeseyes', they: 'looks at {it} at {of}’s', why: { broken: 'it is broken, and the house is theirs' }, me: { _: 'They say {it} is broken. It was whole when I let it to them.' } }, // prettier-ignore
  shows: { act: 'points', round: 4, they: 'shows {of} what is broken', why: { broken: 'the house is not their own' }, me: { _: 'Here. And here. {of} says that it was like that before. That is what I am saying.' } }, // prettier-ignore
  views: { act: 'idle-foldarms', they: 'looks at an empty house', why: { empty: 'nobody lives there, and nobody pays' }, me: { _: 'A dry house, nearly. And nobody wants it. I could let it to the mice.' } }, // prettier-ignore
  strolls: { act: 'idle-foldarms', they: 'walks along the street', why: { houses: 'some of the houses are theirs' }, me: { _: 'I only look. It is a fine thing to look at, a roof that somebody else has to sleep under.' } }, // prettier-ignore
  wall: { they: 'works at the wall', why: { hired: 'they were taken on this morning' }, me: { _: 'The wall is never finished. Thank God.' } }, // prettier-ignore
  // ---- a shop
  opens: { act: 'opensshutters', round: 5, they: 'opens the shop', why: { morning: 'it is morning' }, me: { _: 'I am only just opening. Give me a moment.' } }, // prettier-ignore
  closes: { act: 'opensshutters', round: 5, they: 'closes the shop', why: { evening: 'the light is going', ill: '{of} is ill at home' }, me: { evening: 'Tomorrow. My eyes are done for today.', ill: 'I am shutting early. {of} is ill.' } }, // prettier-ignore
  treads: { act: 'treads', they: 'treads cloth in the tub', why: { trade: 'new cloth is stiff and full of grease until it has been trodden' }, me: { _: 'It goes on until the cloth is soft or I am. Do not ask what is in the water.' } }, // prettier-ignore
  works: { they: 'works', why: { trade: 'there is something to work with, and it is what they live by', helps: 'the house can use a second pair of hands' }, me: { trade: 'I work, as you see. One is never finished, one only stops.', helps: 'I lend a hand here. It is not my trade. It is my supper.' } }, // prettier-ignore
  arranges: { act: 'pick-up', they: 'sets out what has been made', why: { made: 'enough is finished to be shown' }, me: { _: 'The good ones in front. And the other ones behind them, where you find them yourself.' } }, // prettier-ignore
  counts: { act: 'counts', they: 'counts what is left', why: { low: 'what they work with is running low', rent: 'the rent is due soon' }, me: { low: 'I count it again. It does not become more.', rent: 'I am counting whether it is enough for the rent. Do not talk to me before seven.' } }, // prettier-ignore
  accounts: { act: 'writes', they: 'writes down who owes what', why: { owed: '{of} owes them money', wall: 'somebody has to know who has paid for the wall', rents: 'it was rent day, and not everybody has paid' }, me: { owed: '{of} owes me something. I do not say it. I write it.', wall: 'I write down who has paid. It is the shorter list.', rents: 'I write down who has paid and who has told me a story. Both are long.' } }, // prettier-ignore
  unloads: { act: 'pick-up', they: 'takes in a delivery', why: { delivery: '{of} has brought it' }, me: { _: 'Here, put it here. Careful. I have waited for that.' } }, // prettier-ignore
  serves: { act: 'serves', they: 'serves {of}', why: { customer: '{of} wants to buy something' }, me: { _: 'One moment. {of} was here before you.' } }, // prettier-ignore
  refuses: { act: 'idle-talking', they: 'has to send {of} away', why: { soldout: 'there is nothing to make it from' }, me: { _: 'I have nothing. I have just said so to {of}. I can say it again.' } }, // prettier-ignore
  asks: { act: 'idle-talking', they: 'asks at the store', why: { out: 'there is nothing left to work with' }, me: { _: 'I am out of everything. So I go and ask, and they say tomorrow.' } }, // prettier-ignore
  sells: { act: 'idle-foldarms', they: 'sells bread', why: { bread: 'there are loaves on the board', waits: 'somebody may still come' }, me: { bread: 'It is from this morning. Everything else I would tell you about it is also true.', waits: 'The board is nearly bare. I stand here all the same. They would talk, otherwise.' } }, // prettier-ignore
  kneads: { they: 'kneads the dough', why: { tomorrow: 'it has to rise until the morning' }, me: { _: 'It has to lie until tomorrow. So do I.' } }, // prettier-ignore
  cleans: { act: 'scrubs', they: 'cleans the baking things', why: { baked: 'dough that dries on has to be chipped off' }, me: { _: 'If I leave it until tomorrow I need a chisel.' } }, // prettier-ignore
  // ---- the courthouse
  petitions: { act: 'writes', they: 'writes down what people want from the judge', why: { open: '{of} has gone to the judge' }, me: { _: '{of} has brought something before the judge. They say it in one breath, and I write it for an hour.' } }, // prettier-ignore
  copies: { act: 'writes', they: 'copies out a judgement', why: { judged: 'the one about {of} has been decided, and it has to lie in two places' }, me: { _: 'It is about {of}. I write it twice. The second time one notices things.' } }, // prettier-ignore
  sorts: { act: 'counts', they: 'puts the papers in order', why: { quiet: 'nothing has come in' }, me: { _: 'Nothing has come in today. So I make it look as if I could find something.' } }, // prettier-ignore
  summons: { act: 'idle-talking', they: 'takes word to {of}', why: { case: '{of} has to stand before the judge' }, me: { _: 'I am looking for {of}. It is nothing. They always ask whether it is nothing.' } }, // prettier-ignore
  looksup: { they: 'looks for an old paper in the record house', why: { record: '{of} has stood before the judge before' }, me: { _: '{of} has been here before. It is written down somewhere, and now I get to find out where.' } }, // prettier-ignore
  awaits: { act: 'shadeseyes', they: 'waits for {of}', why: { absent: '{of} should be here and is not', lunch: 'their dinner was left at home' }, me: { lunch: 'I have left my dinner at home. {of} will see it on the table. {of} always does.', _: '{of} was told when. I can see to the end of the street, and there is nobody.' } }, // prettier-ignore
  attends: { act: 'idle-listening', they: 'writes for the judge', why: { court: 'the judge hears people today' }, me: { _: 'Today it is heard. Speak slowly, if it comes to that. I cannot write as fast as people are sorry.' } }, // prettier-ignore
  confers: { act: 'idle-talking', they: 'talks with the scribe', why: { copy: 'the scribe has the other copy', colleague: 'they have known each other for years' }, me: { copy: 'The scribe has the other copy. We hope that it says the same.', colleague: 'We talk about ink. Nobody else does.' } }, // prettier-ignore
  // ---- a town away from the cities
  looksin: { act: 'idle-talking', they: 'looks in on {of}', why: { ill: '{of} is ill, and they have a say in the place', new: '{of} has only just come to live there', grief: 'somebody of theirs has died' }, me: { ill: '{of} is ill. Somebody has to know how many will be in the field tomorrow. And how {of} is.', new: '{of} is new here. I say good morning, and look whether they have a roof.', grief: 'They have buried somebody. I do not say much. I stand there.' } }, // prettier-ignore
  stores: { act: 'counts', they: 'counts what is in the store', why: { low: 'there is not much left in it', week: 'it is done every few days, and the mice do not say what they take' }, me: { low: 'I have counted it twice. It is less than it should be, and it is not my counting.', week: 'I count the sacks. The mice count them too, and we do not agree.' } }, // prettier-ignore
  splits: { act: 'split', they: 'splits wood for the house', why: { cold: 'it is cold, and the fire eats', low: 'there is hardly any cut' }, me: { cold: 'It warms twice, they say. I am still waiting for the first time.', low: 'There are three logs left. I can count them from bed.' } }, // prettier-ignore
  // ---- a farm
  waters: {
    they: 'fetches water',
    why: { empty: 'the pails are empty', trough: 'the trough is nearly dry' },
    me: {
      _: 'The well does not come to us.',
      trough: 'A cow drinks more than all of us. She does not thank you either.',
    },
  },
  milks: { they: 'milks', why: { full: 'she has to be milked twice a day' }, me: { _: 'She does not wait. Come back when the pail is full.' } }, // prettier-ignore
  feeds: { they: 'feeds the animals', why: { hungry: 'they have had nothing since last time', eggs: 'there are eggs to be looked for in the morning', hay: 'there is no grass at this time of year', dung: 'it has to go out of the pen, and later onto the field' }, me: { _: 'They eat first. They would be louder about it.', eggs: 'They hide them. Every day somewhere else, and always under the same board.', hay: 'The hay has to last until there is grass. I count it at night.', dung: 'It goes to the heap, and in autumn on the field, and then we eat it. Do not think about it.' } }, // prettier-ignore
  fields: { they: 'works in the field', why: { season: 'it is the time of year for it', plough: 'it has to be turned before it can be sown', sow: 'what is not in the ground now will not be bread', reap: 'the corn is ripe' }, me: { _: 'If you leave it alone for a week, it is a meadow.', plough: 'They pull, I hold on. They know the way better than I do.', sow: 'One handful for us, one for the crows. They take theirs first.', reap: 'It has to come in while the weather holds, and nobody knows how long that is.' } }, // prettier-ignore
  threshes: { they: 'works at the threshing floor', why: { corn: 'there is corn that has not been threshed' }, me: { _: 'There is bread in there. One only has to hit it for long enough.' } }, // prettier-ignore
  spins: { they: 'spins', why: { wool: 'a shirt begins with this, a year before' }, me: { _: 'I can do it in the dark, and I have done it in my sleep.' } }, // prettier-ignore
  shuts: { they: 'shuts the hens in', why: { fox: 'there is a fox about at night' }, me: { _: 'Nine, ten. There is one missing. There is always one missing.' } }, // prettier-ignore
  hives: { they: 'looks at the bees', why: { bees: 'they may swarm' }, me: { _: 'Stand still. They know me, and they do not know you.' } }, // prettier-ignore
  dinner: { they: 'brings the others something to eat', why: { field: 'they are in the field and will not come home for it' }, me: { _: 'It is for those out there. I have only looked under the cloth.' } }, // prettier-ignore
  garden: { they: 'sees to the garden', why: { beds: 'there is always something in the beds' }, me: { _: 'One pulls out what one did not plant. That is all of gardening.' } }, // prettier-ignore
  wood: { they: 'sees to the firewood', why: { fire: 'the fire eats more than we do' }, me: { _: 'The fire eats more than all of us.' } }, // prettier-ignore
  bakes: { they: 'bakes', why: { turn: 'it is their turn at the oven' }, me: { _: 'It is our turn at the oven. If I talk, it burns.' } }, // prettier-ignore
  grinds: { they: 'grinds corn', why: { flour: 'there is no flour for tomorrow' }, me: { _: 'Round and round. Tomorrow you can eat it.' } }, // prettier-ignore
  dairy: { they: 'does the work of the house', why: { milk: 'milk does not keep' }, me: { _: 'There is milk, and it does not keep. So one is never finished.' } }, // prettier-ignore
  fence: { act: 'hammer', they: 'mends the fence', why: { wind: 'the wind last night has thrown a piece of it down', old: 'a rail has rotted through' }, me: { wind: 'That was the wind, last night. I lay there and heard it go.', old: 'The rail was rotten. The cow knew it before I did.' } }, // prettier-ignore
  inspects: { act: 'idle-subtle', they: 'looks how the corn stands', why: { rain: 'after so much rain one wants to see it', dry: 'it has not rained for days', grows: 'it is coming up' }, me: { rain: 'I am looking whether it has been laid flat. Some of it has.', dry: 'It wants rain. I have told it that I cannot help it.', grows: 'I only look. It grows no quicker for that, but I sleep better.' } }, // prettier-ignore
  whets: { act: 'whet', they: 'sharpens the tools', why: { season: 'they will be wanted in the field' }, me: { _: 'A blunt one takes twice as long and gets you twice as angry.' } }, // prettier-ignore
  market: { they: 'goes to market', why: { sells: 'there is more than the house can eat' }, me: { _: 'We have more than we can eat. It does not happen often, so one walks quickly.' } }, // prettier-ignore
  plays: { they: 'plays', why: { child: 'nobody has asked for anything' }, me: { _: 'I am busy.' } },
  builds: { they: 'builds the house', why: { roof: 'it has no roof yet' }, me: { _: 'It will be a house. You have to squint a little.' } }, // prettier-ignore
  barber: { they: 'walks to town with a wound', why: { wound: 'it does not get better by itself' }, me: { _: 'It does not get better by itself. I have waited long enough to know.' } }, // prettier-ignore
  abed: { they: 'lies in bed', why: { ill: 'too ill to get up' }, me: { _: 'Not today.' } },
};
// A number for each thing there is to do, from its name: what somebody leans to must not change because something else has been added to the list.
export const nth = task => [...task].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7);
const fill = (t, { of = 'somebody', it = 'it' }) => t.replaceAll('{of}', of).replaceAll('{it}', it);
export function tells(more) {
  const d = DOES[more?.task],
    because = d?.why[more.why];
  return d ? fill(because ? `${d.they}: ${because}` : d.they, more) : null;
}
export function says(more) {
  const d = DOES[more?.task],
    t = d && (d.me[more.why] ?? d.me._);
  return t ? fill(t, more) : null;
}
