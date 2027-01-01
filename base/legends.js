// What people say of something nobody has seen properly. All there is to begin with is a glimpse, or a wound: on hands and feet, covered in hair, claws. That
// is what is told (a deed with `looks`, tales.js), and whoever tells it on may add what follows from it for anybody who was not there: whatever runs on hands and
// feet outruns a horse, whatever was hit and got up again cannot be killed. So what a place believes grows out of what was seen, one step at a time, and in
// another place it has grown another way. Nothing here asks what it is in truth; it does for any thing that shows itself seldom, whether in a wood or under the ground.
//   LOOKS[look]: { says: how it is put, after 'It'; grows: what it turns into in the telling; names: what it is called for that }
//   grown(looks, r)          the same with one more, or the same
//   named(looks, place, r)   a name out of what is said of it

export const LOOKS = {
  // what may truly have been seen
  claws: { says: 'has claws of iron', grows: ['long', 'more'], names: ['the Claw', 'Iron Fingers', 'Old Three Nails', 'the Harrow'] },
  fours: { says: 'goes on its hands and feet', grows: ['fast', 'walls'], names: ['the Crawler', 'the One on Hands and Feet'] },
  hair: { says: 'is covered in hair', grows: ['head', 'tall'], names: ['the Grey Thing', 'Old Shaggy'] },
  throat: { says: 'goes for the throat', grows: ['drinks'], names: ['the Throat Taker', 'the Red Collar'] },
  quiet: { says: 'makes no sound', grows: ['doors', 'none'], names: ['the Still One', 'Nobody There'] },
  left: { says: 'leaves one alive to tell of it', grows: ['picks'], names: ['the One Who Lets You Tell It'] },
  hit: { says: 'was hit and did not fall', grows: ['proof'], names: ['the One That Does Not Fall'] },
  back: { says: 'has been killed once and came again', grows: ['proof', 'curse'], names: ['Twice Dead', 'the One That Came Back'] },
  small: { says: 'is no bigger than a child', grows: ['more', 'none'], names: ['the Little Ones', 'the Small Hands'] },
  took: { says: 'takes iron and leaves the bread', grows: ['picks'], names: ['the Nail Thief'] },
  // what follows, for whoever was not there
  long: { says: 'has claws as long as sickles', grows: ['more'], names: ['Sickle Hands', 'Long Nails'] },
  more: { says: 'is not one but several', grows: ['curse'], names: ['the Brothers', 'the Many'] },
  fast: { says: 'outruns a horse', grows: ['walls'], names: ['the Runner'] },
  walls: { says: 'goes up a wall like a spider', grows: ['doors'], names: ['the One on the Roof'] },
  head: { says: 'has the head of a beast', grows: ['curse'], names: ['the Beast', 'the Wolf That Walks'] },
  tall: { says: 'has to bend down to look in at a window', grows: ['head'], names: ['Long Tom', 'the Tall One'] },
  drinks: { says: 'drinks what comes out', grows: ['curse'], names: ['the Drinker'] },
  doors: { says: 'comes through a barred door', grows: ['none'], names: ['the One in the Room'] },
  none: { says: 'casts no shadow', grows: ['curse'], names: ['the Shadow'] },
  picks: { says: 'knows who has lied that day', grows: ['curse'], names: ['the Judge', 'the Reckoner'] },
  proof: { says: 'cannot be hurt with iron', grows: ['curse'], names: ['the Hard One'] },
  curse: { says: 'was a man once, whom they sent away hungry', grows: [], names: ['the One We Sent Away', 'the Guest'] },
}; // prettier-ignore
const MOST = 5; // things said of one, the newest and strangest; nobody remembers more
export function grown(looks, r) {
  const l = looks.flatMap(k => LOOKS[k]?.grows ?? []).filter(k => !looks.includes(k));
  return l.length ? [...looks, l[Math.floor(r * l.length)]].slice(-MOST) : looks;
}
// What was seen this time, on top of what is said already.
export const joined = (looks, more) => [...new Set([...looks, ...more])].slice(-MOST);
export function named(looks, place, r) {
  const l = looks.flatMap(k => LOOKS[k]?.names ?? []);
  const i = Math.floor(r * (l.length + 1));
  return l[i] ?? (place ? `the Beast of ${place}` : 'the Thing in the Yard');
}
// All of it in a sentence: 'It goes for the throat, casts no shadow, and cannot be hurt with iron.'
export function said(looks, most = 3) {
  const l = looks.slice(-most).map(k => LOOKS[k]?.says).filter(Boolean); // prettier-ignore
  return l.length ? `It ${l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' : ''}${l.at(-1)}.` : '';
}
// Whatever nobody can explain is put down to it as well, once there is a name.
export const BLAMED = ['gone wild', 'trader killed', 'killed a stranger', 'took somebody', 'robbed a trap', 'child gone', 'never came back']; // prettier-ignore
