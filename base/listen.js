// Whether the sound holds, while a test plays: sound that stands still, falls silent in the middle, or has more going on at once than a telephone can do.
//   const l = new Listen(sound); l.begin(); l.frame() every frame; l.take(): what has been heard since; l.end()
// How a browser says that sound broke off differs. The clock of the sound runs late in every one of them when its own thread could not keep up.
const LATE = 0.08, // s; the clock moves in steps, of up to a twentieth of a second on some machines
  QUIET = 1e-6;
export class Listen {
  constructor(sound) {
    this.sound = sound;
    this.live = new Set();
    this.#anew();
  }
  #anew() {
    Object.assign(this, {
      stood: 0,
      lost: 0,
      gaps: 0,
      most: this.live?.size ?? 0,
      begun: 0,
      loud: 0,
      states: [],
    });
  }
  begin() {
    if (this.own) return;
    const P = globalThis.AudioScheduledSourceNode?.prototype,
      me = this;
    if (!P) return;
    const own = (this.own = P.start);
    P.start = function (...a) {
      me.begun++;
      me.live.add(this);
      this.addEventListener('ended', () => me.live.delete(this), { once: true });
      return own.apply(this, a);
    };
  }
  end() {
    if (!this.own) return;
    AudioScheduledSourceNode.prototype.start = this.own;
    this.own = null;
    this.ear?.disconnect();
    try {
      if (this.ear) this.from.disconnect(this.ear);
    } catch {
      /* it has gone already */
    }
    this.ear = this.from = null;
  }
  #attach(c) {
    const from = this.sound.lim ?? this.sound.out;
    if (!from || from.context !== c || (this.from === from && this.ear)) return;
    this.from = from;
    this.ear = c.createAnalyser();
    this.ear.fftSize = 2048;
    this.wave = new Float32Array(2048);
    from.connect(this.ear);
  }
  // skip: the page has been away, and nothing is to be made of how late it all is.
  frame(skip = false) {
    const c = this.sound?.ctx;
    if (!c) return;
    if (c.state !== this.state) {
      if (this.state && c.state !== 'running') this.states.push(c.state);
      this.state = c.state;
      this.least = null;
    }
    this.most = Math.max(this.most, this.live.size);
    if (c.state !== 'running' || skip) {
      this.least = null;
      this.was = 0;
      return;
    }
    // how far the clock of the sound lags behind the other one, against the least it has been
    const late = performance.now() / 1000 - c.currentTime;
    if (this.least === null || this.least === undefined || late < this.least) this.least = late;
    if (late - this.least > LATE) {
      this.stood++;
      this.lost += late - this.least;
      this.least = late;
    }
    this.#attach(c);
    if (!this.ear) return;
    this.ear.getFloatTimeDomainData(this.wave);
    let run = 0,
      long = 0,
      top = 0;
    for (const v of this.wave) {
      const q = Math.abs(v);
      if (q > top) top = q;
      if (q < QUIET) run++;
      else {
        if (run > long && run < this.wave.length) long = run;
        run = 0;
      }
    }
    if (top > this.loud) this.loud = top;
    const silent = top < QUIET;
    if (long > c.sampleRate * 0.004 || (silent && this.was > 0.004)) this.gaps++; // four thousandths of a second of nothing at all, in the middle of something
    this.was = top;
  }
  // What was heard since the last time; null where there is no sound at all.
  take() {
    const c = this.sound?.ctx,
      s = c?.playbackStats ?? c?.playoutStats,
      r = c
        ? {
            state: c.state,
            stood: this.stood, // times the sound stood still
            lost: Math.round(this.lost * 1000), // ms, all together
            gaps: this.gaps, // times it fell silent in the middle
            most: this.most, // sources at once
            begun: this.begun,
            loud: +this.loud.toFixed(3),
            ...(this.states.length && { states: this.states }),
            ...(s && { under: s.underrunEvents ?? s.fallbackFramesEvents }),
          }
        : null;
    this.#anew();
    return r;
  }
}
