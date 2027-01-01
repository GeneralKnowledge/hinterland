// Music under a game: whole songs, chosen by where somebody is, that come and go so slowly that nobody notices when. Off unless a game makes one:
//
//   const music = new Music(sound, { songs, from, instead });
//   music.update(dt, { place, calm });
//
// songs: [{ file, places: ['woods', ...], seconds, strong }]; from: the folder they are in, with a / at the end.
// instead: { desert: ['road'] }, whose songs a place has that has none of its own.
// place: where somebody is; null where there is to be no music at all. calm: 0..1, how much of it is welcome just now.
// turned: how far somebody has turned down what is around: music does not follow that.
// often: 'off', 'some' (a song, then a few minutes without) or 'most' (hardly a pause). loud: 0..1, what somebody has set.
//
// A song is fetched shortly before it is played and forgotten afterwards. It is never unpacked whole, which would take 70 MB: it is an mp3 whose
// pieces are all of one length and need nothing from each other (tools of a game make them so, see FORM), and is unpacked SLICE seconds at a time.
export const FORM = { rate: 48000, kbps: 112, frame: 1152, bytes: 336 }; // samples and bytes of one piece
const PIECE = FORM.frame / FORM.rate, // seconds
  BEFORE = 4, // pieces unpacked before the first that is wanted, and after the last: a decoder needs a run-up, and gives nothing good of it
  SLICE = 8, // seconds
  JOIN = 0.05, // for so long one slice goes over into the next
  AHEAD = 9, // so much is always ready
  TICK = 0.12,
  FETCH = 15; // seconds before it is wanted
export const IN = 7, // seconds a song takes to come
  OUT = 9, // and to go, at its end or when somebody has gone elsewhere
  // seconds until somebody counts as being elsewhere: no song is broken off at every bend of the road. Into a town or out of it is a real change.
  STAY = { quick: 12, slow: 60 },
  REST = { some: [100, 260], most: [5, 14] }, // seconds between two songs
  AGAIN = 480; // what was heard less than so many seconds ago is not begun early because somebody comes to its place
// How loud a song is follows how loud it is around one: level with that or a little above it, wherever one is (Reuben, 29 December 2026: "really gentle,
// so it can be playing in the background at the same level or slightly higher than ambient noise"). Slowly, so that nobody notices.
export const ABOVE = 1.25, // times as loud as what is around, with the slider in the middle
  MOST = 0.6, // but never more than this of a song, however loud a gale is
  LEAST = 0.06, // nor less, however still a night
  SONG = 0.04, // how strong a song is above LOW if it doesn't say so itself (`strong`)
  LOW = 350, // Hz: what is below this a phone does not play, and nobody hears it as loud
  SLOW = 12; // seconds
// What is around, from everything that is heard and the music that is in it. was: what it was before; a bark or a blow counts for little.
export const around = (all, own, was) =>
  Math.min(Math.sqrt(Math.max(0, all * all - own * own)), was === null ? Infinity : 3 * was + 0.001);
export const beside = (level, strong = SONG) =>
  level === null ? 0.2 : Math.min(MOST, Math.max(LEAST, (ABOVE * level) / strong));

// The songs for a place: its own, or else those of the places it borrows from.
export function meant(songs, place, instead = {}) {
  for (const p of [place, ...(instead[place] ?? [])]) {
    const l = songs.filter(s => s.places.includes(p));
    if (l.length) return l;
  }
  return [];
}
// One of them: any of the half that has not been heard for longest. heard: Map from file to when.
export function pick(list, heard, random = Math.random) {
  const at = s => heard.get(s.file) ?? -Infinity,
    never = list.filter(s => !heard.has(s.file)),
    l = never.length ? never : [...list].sort((a, b) => at(a) - at(b)).slice(0, Math.ceil(list.length / 2));
  return l[Math.floor(random() * l.length)] ?? null;
}
// Which bytes to unpack for the seconds from..to of a song, and how far into what comes out of them `from` lies.
export function cut(size, from, to) {
  const all = Math.floor(size / FORM.bytes),
    a = Math.max(0, Math.floor(from / PIECE) - BEFORE),
    b = Math.min(all, Math.ceil(to / PIECE) + BEFORE);
  return { a: a * FORM.bytes, b: b * FORM.bytes, skip: from - a * PIECE };
}
export const lasts = size => Math.floor(size / FORM.bytes) * PIECE;
// How loud a song is at `t` of `long` seconds; gone: when it was told to go, if it was.
export function level(t, long, gone = Infinity) {
  const up = Math.min(1, Math.max(0, t / IN)),
    left = Math.min(long - t, gone + OUT - t),
    down = Math.min(1, Math.max(0, left / OUT));
  return Math.sin((up * Math.PI) / 2) * Math.sin((down * Math.PI) / 2);
}

// One song being played.
class Voice {
  constructor(c, song, data, out) {
    Object.assign(this, { c, song, data, long: lasts(data.byteLength), next: 0, zero: null, gone: Infinity, busy: false, over: false }); // prettier-ignore
    this.playing = new Set();
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.#more();
  }
  get t() {
    return this.zero === null ? 0 : this.c.currentTime - this.zero;
  }
  leave() {
    this.gone = Math.min(this.gone, this.t);
  }
  async #more() {
    this.busy = true;
    const from = this.next,
      to = Math.min(this.long, from + SLICE + JOIN),
      { a, b, skip } = cut(this.data.byteLength, from, to);
    try {
      const buffer = await this.c.decodeAudioData(this.data.slice(a, b));
      if (this.over) return;
      this.zero ??= this.c.currentTime + 0.1;
      const s = this.c.createBufferSource(),
        g = this.c.createGain(),
        due = this.zero + from,
        late = Math.max(0, this.c.currentTime + 0.01 - due), // the machine was busy: go on where it should be by now
        at = due + late,
        end = due + to - from;
      if (at < end - JOIN) {
        s.buffer = buffer;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(1, at + JOIN);
        g.gain.setValueAtTime(1, Math.max(at + JOIN, end - JOIN));
        g.gain.linearRampToValueAtTime(0, end);
        s.connect(g).connect(this.gain);
        s.start(at, skip + late, end - at);
        this.playing.add(s);
        s.onended = () => (this.playing.delete(s), g.disconnect());
      }
      this.next = from + SLICE;
    } catch (e) {
      console.warn('a song broke off', this.song.file, e);
      this.end();
    }
    this.busy = false;
  }
  tick() {
    const { t } = this;
    if (this.zero !== null && (t >= this.long || t >= this.gone + OUT)) return this.end();
    this.gain.gain.setTargetAtTime(level(t, this.long, this.gone), this.c.currentTime, 0.1);
    if (!this.busy && this.next < this.long && this.next - t < AHEAD) this.#more();
  }
  end() {
    if (this.over) return;
    this.over = true;
    this.data = null;
    for (const s of this.playing) s.stop();
    this.gain.disconnect();
  }
}

export class Music {
  constructor(sound, { songs, from = '', instead = {}, quick = [], turned = () => 1 }) {
    Object.assign(this, { sound, songs: [...songs], from, instead, quick, turned, often: 'some', loud: 0.5 });
    this.heard = new Map();
    this.voices = []; // the last one is what is playing; those before it are going
    this.around = null; // how loud it is without the music
    this.t = 0;
    this.due = 0;
    this.place = undefined; // where somebody has been for long enough
    this.away = 0;
    this.loudly = 0; // for how long music has not been welcome
    this.wait = 10 + 12 * Math.random();
    this.coming = null; // { song, data }, fetched and about to begin
  }
  // Somebody wants to hear how loud it is: no waiting for the next one.
  soon() {
    this.wait = Math.min(this.wait, 0.5);
  }
  // What is being played, if anything is.
  get now() {
    const v = this.voices.at(-1);
    return v && v.gone === Infinity ? v.song : null;
  }
  update(dt, { place = null, calm = 1 }) {
    const c = this.sound.ctx;
    if (!c || !this.songs.length || (this.often === 'off' && !this.voices.length)) return;
    if ((this.due -= dt) > 0) return;
    const past = TICK - this.due;
    this.due = TICK;
    this.t += past;
    if (!this.bus) {
      this.bus = c.createGain();
      this.bus.gain.value = 0;
      this.bus.connect(this.sound.out);
      if (c.createAnalyser) this.ears = [this.sound.out, this.bus].map(n => this.#ear(n));
    }
    this.#listen(past);
    this.bus.gain.setTargetAtTime(
      2 * this.loud * beside(this.around, this.voices.at(-1)?.song.strong) * calm,
      c.currentTime,
      calm < 0.5 ? 0.6 : 2,
    );
    this.loudly = calm < 0.1 ? this.loudly + past : 0;
    this.#where(place, past);
    for (const v of this.voices) v.tick();
    const last = this.voices.at(-1);
    this.voices = this.voices.filter(v => !v.over);
    if (last?.over && last.gone === Infinity) this.wait = this.#rest(); // it has come to its own end
    const wrong = this.often === 'off' || this.loudly > 6 || !this.place || (this.now && !meant(this.songs, this.place, this.instead).includes(this.now)); // prettier-ignore
    if (this.now) {
      if (!wrong) return;
      const v = this.voices.at(-1);
      v.leave();
      this.wait = this.loudly > 6 ? 40 : OUT * 0.8; // the next comes as this one goes, and not on top of it: they may not agree
      return;
    }
    if (this.often === 'off' || !this.place || this.loudly > 0) return;
    this.wait = Math.min(this.wait, REST[this.often][1]) - past;
    if (this.wait < FETCH) this.#fetch();
    if (this.wait <= 0 && this.coming?.data) {
      const { song, data } = this.coming;
      this.coming = null;
      this.heard.set(song.file, this.t);
      this.voices.push(new Voice(c, song, data, this.bus));
    }
  }
  #ear(node) {
    const c = this.sound.ctx,
      f = c.createBiquadFilter(),
      a = c.createAnalyser(),
      d = new Float32Array((a.fftSize = 4096));
    f.type = 'highpass';
    f.frequency.value = LOW;
    node.connect(f).connect(a);
    return () => {
      a.getFloatTimeDomainData(d);
      let s = 0;
      for (const v of d) s += v * v;
      return Math.sqrt(s / d.length);
    };
  }
  #listen(past) {
    const all = this.sound.out.gain.value,
      turned = this.turned();
    if (!this.ears || all < 0.02 || turned < 0.05) return; // turned off: it stays what it was
    const now = around(this.ears[0]() / all, this.ears[1](), this.around) / turned;
    if (now > 1e-5)
      this.around = this.around === null ? now : this.around + (now - this.around) * Math.min(1, past / SLOW);
  }
  #rest() {
    const [a, b] = REST[this.often] ?? REST.some;
    return a + (b - a) * Math.random();
  }
  #where(place, past) {
    if (place === this.place) return void (this.away = 0);
    this.away += past;
    const real =
      !this.now || !place || !this.place || this.quick.includes(place) || this.quick.includes(this.place);
    if (this.place !== undefined && this.away < (real ? STAY.quick : STAY.slow)) return;
    this.place = place;
    this.away = 0;
    // whoever has just arrived hears the song of the place soon, unless it was only just played
    if (
      !this.now &&
      meant(this.songs, place, this.instead).some(s => !(this.t - this.heard.get(s.file) < AGAIN))
    )
      this.wait = Math.min(this.wait, 6 + 10 * Math.random());
  }
  async #fetch() {
    const list = meant(this.songs, this.place, this.instead);
    if (this.coming && list.includes(this.coming.song)) return;
    const song = pick(list, this.heard);
    if (!song) return;
    const it = (this.coming = { song, data: null });
    try {
      const r = await fetch(this.from + song.file);
      if (!r.ok) throw Error(r.status);
      it.data = await r.arrayBuffer();
    } catch (e) {
      console.warn('no music', song.file, e);
      this.songs = this.songs.filter(s => s !== song); // not asked for again
      if (this.coming === it) this.coming = null;
    }
  }
}
