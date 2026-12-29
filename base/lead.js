// Sounds that go on without a pause, asked for frame after frame, as cheaply as they can be had.
//
// An iPhone works out its sound 128 dots at a time: all of it has to be ready every 2.7 thousandths of a second, or it cracks, and a page cannot ask for more
// time (WebKit, MediaSessionManagerCocoa.mm; it does not know latencyHint). So whatever sounds all the time must be little work. Two things were not:
// a filter whose pitch is moved every frame is worked out anew for every single dot, and a loop at no loudness at all is worked out like any other.
//
// Both of these are asked like an AudioParam: x.setTargetAtTime(value, now, k).

// Something that is moved: it is worked out once every 128 dots, which nobody hears, and asked again only if it has changed.
export class Lead {
  constructor(param) {
    this.param = param;
    this.last = param.value;
    this.asked = -1;
    try {
      param.automationRate = 'k-rate';
    } catch {
      /* some are fixed */
    }
  }
  // what it is at this moment
  get value() {
    return this.param.value;
  }
  setTargetAtTime(v, t, k) {
    const { last } = this;
    if (
      v === last ||
      (v !== 0 && Math.abs(v - last) < 0.01 * Math.abs(last)) ||
      (t >= this.asked && t - this.asked < 0.04)
    )
      return false;
    this.param.setTargetAtTime(v, t, k);
    this.last = v;
    this.asked = t;
    return true;
  }
}
// How loud a loop is: node, a GainNode that is not connected to anything yet; to: where it belongs. While it is silent it is not connected, and then nothing
// before it is worked out either.
export class Tap extends Lead {
  constructor(node, to) {
    super(node.gain);
    // how loud it is still goes for every dot: steps in that one hears
    try {
      node.gain.automationRate = 'a-rate';
    } catch {
      /* as above */
    }
    Object.assign(this, { node, to, on: false, gone: 0 });
    if (this.last) this.#join();
  }
  #join() {
    this.on = true;
    this.node.connect(this.to);
  }
  setTargetAtTime(v, t, k) {
    if (v < 1e-5) v = 0;
    if (v && !this.on) this.#join();
    const asked = super.setTargetAtTime(v, t, k);
    if (v) return asked;
    if (this.last) this.gone = 0;
    else if (asked || !this.gone) this.gone = t + 9 * k;
    // silent for good: nine times k is an eight-thousandth of what it was
    if (this.on && !this.last && t > this.gone) {
      this.on = false;
      this.node.disconnect(this.to);
    }
    return asked;
  }
}
