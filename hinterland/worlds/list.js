// What is said of each world that is kept here (js/worlds.js). Every sentence is so in its own books, and something the people there could know; what is
// to come of it, and who was behind it, is not told. tools/worlds.mjs adds a world and checks them all.
export const WORLDS = [
  {
    id: 'wolf',
    title: 'The wolf brought up by hand',
    about: 'A quiet village, and somebody in it with a wolf.',
    at: 'wood:-1,1:2',
    tells: [
      'Half a year ago a wolf cub took to Jocred of Birchholt, and was let stay. It is not a cub any more.',
      'Something has had two sheep of Idagifu, then two of Eadmund, and last night two of Osrun. Nobody has seen what it was. They are all looking at the wolf.',
      'In the cities there are other things to talk about. Jora, who is two, rules Hartholm, and Wenin rules for Jora, and sent the guard into a crowd that wanted bread. In Meridian Dagild has put Orrek out, and rules there now.',
    ],
  },
  {
    id: 'stakes',
    title: 'Behind the stakes',
    about: 'The Quiet Ones have taken a farm by Ashcote.',
    at: 'wood:-1,1:3',
    tells: [
      'Yesterday the Quiet Ones walked into a farm by Ashcote, in the middle of the day, thirteen of them, and stayed. They have put stakes round it, taller than the roofs.',
      'They did the same to a farm by Ravenhurst, not three weeks ago. There were fires inside the stakes, and drums. Nineteen men marched there to fetch out whoever was still alive. The gate stood open, they went in, and it was shut behind them. All nineteen came home, and not one of them has a right arm.',
      'After five days the Quiet Ones were gone from there. Nobody knows how long they mean to stay this time.',
    ],
  },
  {
    id: 'hungry',
    title: 'The hungry year',
    about: 'Ravenhurst stands empty since yesterday. There was nothing left to eat.',
    at: 'wood:-1,1:1',
    tells: [
      'Yesterday the last forty-one people left Ravenhurst, because there was nothing more to eat. Most of them went to Meridian.',
      'They will not find much there. Meridian has no more bread to give away. The streets were full of people who wanted it, and Ketto sent the guard in. Seven did not get up.',
      'From Oxlow, Blackwick and Underbough they walk from village to village and ask. Birchholt gives to some of them. Others it has sent home, because the last one went off with a sack.',
    ],
  },
  {
    id: 'stranger',
    title: 'The stranger on the seat',
    about: 'Ganzo came to Hartholm alone. Ganzo rules it now.',
    at: 'hartholm',
    tells: [
      'Ganzo came to Hartholm alone, from the grass country, where there is no tree for forty days. Since then Ganzo has commanded the guard, put Coren off the seat, taken it, lost it to Dagra, and four days ago taken it again.',
      'The one who was put out this time is Aldeth, and that is not the first time either. Since yesterday Aldeth commands the guard. The guards are waiting to see.',
      'There is war with Meridian. Meridian has just taken Ashcote, and a house burnt.',
    ],
  },
  {
    id: 'names',
    title: 'It has many names',
    about: 'Something comes at night, and every place calls it something else.',
    at: 'wood:-1,1:2',
    tells: [
      'For years people have been found in the morning with their throats torn out. Nine days ago it was Ketto of Ashcote, and six days ago Aethela of Birchholt. There were the marks of hands on the ground, and no feet.',
      'In Birchholt they call it the Red Collar. In Blackwick it is the Throat Taker, and in Ravenhurst the Crawler. It is covered in hair, they say, and was hit and did not fall.',
      'Ashcote once went out with torches against the Winter People, and Ravenhurst against the Robbers People. Both came home again, and it did not stop.',
    ],
  },
  {
    id: 'empty',
    title: 'The empty places',
    about: 'Two villages and most of the farms have nobody in them. Somebody is coming back.',
    at: 'vale:underbough',
    tells: [
      'Nobody lives in Cinder any more, nor in Bridge End, and nearly two farms of three stand empty.',
      'Underbough was empty too. Then Kettwen and four others came over from Broken Corner, where there was no room for them. They have put a roof on one more house.',
      'Meridian and Hartholm had peace for half a year. Two weeks ago Meridian went to war again.',
    ],
  },
  {
    id: 'peace',
    title: 'The long peace',
    about: 'Hartholm and Meridian have not fought for more than five years.',
    at: 'hartholm',
    tells: [
      'It is more than five years since the last war. Meridian has never had so many people.',
      'Ganzo, who came alone from the grass country, still rules Hartholm, and the whole city has begun to live as Ganzo does: rich and poor bake their bread as thin as leather, do not tread on a doorsill, and ask after your animals before they ask after you.',
      'Out by the sea it is quieter than it was. Saltwick had more than twice as many people once.',
    ],
  },
];
