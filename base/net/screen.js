// The game's picture and sound on a television, without a cable. The television opens a page of its own in its browser (tv.html, at /tv) and shows six
// numbers; typed in here, they lead the two to each other through the server (meet.js), and the picture then goes straight from one to the other over
// the Wi-Fi at home. After the first time the numbers are not needed: the television has given this game a secret, and pressing the button is enough.
//   Screen.wanted()                   whether a server that can do this gave out the page
//   new Screen({ shell, stage, sound, canvas, draw })     .open() is what the button does; .on: whether it is showing now
// draw(): draws the game once; asked for now and then while it is paused, as a picture that stands still is otherwise not sent.
// What lies over the picture as words (hints, what can be done here, the ring of a bow, that it is paused) is told to the television, which writes it
// itself. Menus stay where the hands are.
import { Leaf } from '../leaf.js';
export const PAGE = new URL('./tv.html', import.meta.url); // so that the page is packed with the game
const KEPT = 'screen-key',
  FIND = [{ urls: 'stun:stun.cloudflare.com:3478' }], // tells each what its own address looks like from outside; no picture goes there
  AGAIN = 2000, // between two tries to reach a television that was there a moment ago
  TRIES = 8,
  LONG = 15000, // for a line to come about
  WHY = {
    wrong: 'No TV is showing those numbers. Look again: they change after each use.',
    often: 'Too many wrong numbers. Wait ten minutes, then try again.',
    away: 'Your TV was not found. Open the page on it, then type its numbers.',
    line: 'The server cannot be reached just now.',
    reach: 'The TV was found, but the picture cannot get to it. Are both on the same Wi-Fi?',
    lost: 'The TV is not there any more. The game is back here.',
    old: 'This browser cannot send its picture anywhere.',
  };
const $ = (tag, o = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), o);
  e.append(...kids);
  return e;
};
const kept = v => {
  try {
    if (v) localStorage.setItem(KEPT, v);
    return localStorage.getItem(KEPT);
  } catch {
    return v ?? null;
  }
};
if (!document.getElementById('screen-style'))
  document.head.append(
    $('style', {
      id: 'screen-style',
      textContent: `.away canvas#view{object-fit:contain;background:#000}.away #aim,.away.play #hint{display:none}.leaf .code{font-size:34px;letter-spacing:.22em;min-height:52px;font-variant-numeric:tabular-nums}.leaf .digits{display:grid;grid-template-columns:repeat(3,76px);gap:10px}.leaf div.digits>button{margin:0;text-align:center;min-height:56px;padding:0;font-size:22px}.leaf b{font-weight:normal;color:#d8b77a;user-select:text;-webkit-user-select:text}`,
    }),
  );

export class Screen {
  static wanted = () => !!document.querySelector('meta[name=screens]');
  constructor({ shell, stage, sound, canvas, draw }) {
    Object.assign(this, {
      shell,
      stage,
      sound,
      canvas,
      draw,
      state: 'off',
      why: '',
      typed: '',
      n: 0,
      tick: 0,
    });
    this.leaf = new Leaf({
      title: 'Show the game on a TV',
      lines: () => this.#lines(),
      onShut: () => this.shell[this.from](),
    });
    addEventListener('keydown', e => {
      if (this.leaf.el.hidden || this.state !== 'off') return;
      if (/^\d$/.test(e.key)) this.#type(e.key);
      else if (e.key === 'Backspace') this.#type(null);
    });
    document.addEventListener('visibilitychange', () => {
      // a telephone that slept has lost its line without having been told
      if (!document.hidden && this.on && this.pc?.connectionState !== 'connected') this.#lost();
      else if (!document.hidden && this.on) this.#awake();
    });
    addEventListener('pagehide', () => this.#say({ t: 'bye' }));
    const said = shell.onHint;
    shell.onHint = (text, s) => {
      said?.(text, s);
      this.#say({ t: 'hint', text, s });
    };
  }
  get on() {
    return this.state === 'on';
  }
  open() {
    this.from = document.getElementById('title').hidden ? 'menu' : 'title';
    this.why = this.typed = '';
    if (this.state === 'off' && kept()) this.call({ key: kept() }, 2);
    this.shell.aside(this.leaf);
    this.#cast();
  }

  // ---------------------------------------------------------------- finding the television
  // who: { code } or { key }. tries: how often it is looked for, for one that may just be coming back.
  call(who, tries = 1) {
    this.#drop();
    if (!this.canvas.captureStream || !window.RTCPeerConnection) return this.#end('old');
    const n = this.n,
      mine =
        f =>
        (...a) =>
          n === this.n && f(...a),
      s = (this.line = new WebSocket(
        location.origin.replace(/^http/, 'ws') + document.querySelector('meta[name=screens]').content,
      )),
      again = why => {
        if (tries < 2) return this.#end(why);
        this.#drop();
        const m = this.n;
        setTimeout(() => m === this.n && this.call(who, tries - 1), AGAIN);
      };
    let met = false;
    this.#be('calling');
    s.onopen = mine(() => s.send(JSON.stringify({ t: 'call', ...who })));
    s.onclose = mine(() => met || again('line'));
    s.onmessage = mine(async e => {
      const m = JSON.parse(e.data);
      if (m.t === 'no') return m.why === 'away' ? again('away') : this.#end(m.why);
      if (m.t === 'met') {
        met = true;
        setTimeout(
          mine(() => this.on || this.#end('reach')),
          LONG,
        );
        return this.#offer(d => s.readyState === 1 && s.send(JSON.stringify({ t: 'pass', d })), mine);
      }
      if (m.t !== 'pass' || !this.pc) return;
      try {
        if (m.d.sdp) {
          await this.pc.setRemoteDescription(m.d.sdp);
          for (const c of this.early.splice(0)) await this.pc.addIceCandidate(c);
        } else if (m.d.ice) {
          if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.d.ice);
          else this.early.push(m.d.ice);
        }
      } catch (e) {
        console.warn('The television said something that is not understood.', e);
      }
    });
  }
  async #offer(pass, mine) {
    const pc = (this.pc = new RTCPeerConnection({ iceServers: FIND })),
      { size } = this.stage,
      // a telephone draws a small picture: it stays cooler, and from the sofa it is sharp enough
      big = !this.shell.hands.touch && size.w * size.h * size.px ** 2 > 2e6;
    this.early = [];
    this.shape = big ? { w: 1920, h: 1080, px: 1 } : { w: 1280, h: 720, px: 1 };
    const quick = this.shell.hands.touch ? 30 : 60,
      stream = (this.stream = this.canvas.captureStream(quick)),
      [track] = stream.getVideoTracks();
    track.contentHint = 'motion';
    const video = pc.addTransceiver(track, { direction: 'sendonly', streams: [stream] }),
      sound = pc.addTransceiver('audio', { direction: 'sendonly', streams: [stream] });
    this.sounds = sound.sender;
    // H.264 first: televisions and telephones have a part made for it
    const all = window.RTCRtpSender?.getCapabilities?.('video')?.codecs,
      is = c => (/h264/i.test(c.mimeType) ? 0 : 1);
    try {
      if (all) video.setCodecPreferences([...all].sort((a, b) => is(a) - is(b)));
    } catch {
      /* it takes what the browser likes best */
    }
    const c = (this.words = pc.createDataChannel('words'));
    c.onmessage = mine(e => {
      const m = JSON.parse(e.data);
      if (m.t === 'me') {
        if (!this.casting) kept(m.key);
        this.line.close();
      } else if (m.t === 'bye') this.#end('lost');
    });
    c.onopen = mine(() => this.#begin(video.sender, big));
    pc.onicecandidate = mine(e => e.candidate && pass({ ice: e.candidate }));
    pc.onconnectionstatechange = mine(() => {
      if (this.on && pc.connectionState === 'failed') this.#lost();
      if (this.on && pc.connectionState === 'disconnected')
        setTimeout(
          mine(() => pc.connectionState !== 'connected' && this.#lost()),
          5000,
        );
    });
    await pc.setLocalDescription(await pc.createOffer());
    mine(() => pass({ sdp: pc.localDescription }))();
  }

  // ---------------------------------------------------------------- while it shows
  #begin(sender, big) {
    this.stage.fixed = this.shape;
    document.body.classList.add('away');
    this.sound.send(track => this.sounds?.replaceTrack(track).catch(() => {}));
    try {
      const p = sender.getParameters();
      p.degradationPreference = 'maintain-framerate';
      if (p.encodings?.[0]) p.encodings[0].maxBitrate = big ? 16e6 : 8e6;
      sender.setParameters(p).catch(() => {});
    } catch {
      /* then as the browser likes */
    }
    this.told = '';
    this.timer = setInterval(() => this.#tell(), 50);
    this.#awake();
    this.#be('on');
  }
  #tell() {
    const { shell } = this,
      a = document.getElementById('aim'),
      offers = Object.values(shell.acts)
        .filter(b => !b.hidden && b.matches('.offer:not(.main,.round)'))
        .map(b => b.textContent),
      m = { t: 'now', playing: shell.playing, offers, aim: (a?.isConnected && a.at) || null },
      s = JSON.stringify(m);
    if (s !== this.told) this.#say(m);
    this.told = s;
    if (++this.tick % 10 === 0 && shell.paused && !document.hidden) this.draw();
  }
  #say(m) {
    if (this.words?.readyState === 'open') this.words.send(JSON.stringify(m));
  }
  async #awake() {
    try {
      this.lock = await navigator.wakeLock?.request('screen');
      if (!this.on) this.lock?.release();
    } catch {
      /* it may go dark after a while */
    }
  }

  // ---------------------------------------------------------------- the end of it
  // The line broke, but nobody asked for that: the television is looked for again while the game goes on here.
  #lost() {
    this.shell.hint('The TV is lost. Looking for it.', 6);
    if (kept() || this.casting) this.call({ key: this.casting?.key ?? kept() }, TRIES);
    else this.#end('lost');
  }
  stop() {
    this.#say({ t: 'bye' });
    this.#end('');
  }
  #end(why) {
    this.#drop();
    this.casting?.line?.terminate?.();
    this.casting = null;
    this.why = WHY[why] ?? '';
    this.typed = '';
    if (why && this.shell.playing) this.shell.hint(this.why, 7);
    this.#be('off');
  }
  #drop() {
    this.n++; // nothing that was begun before is listened to any more
    clearInterval(this.timer);
    const { pc, line, stream } = this;
    setTimeout(() => pc?.close(), 200); // the last word still gets through
    line?.close();
    for (const t of stream?.getTracks() ?? []) t.stop();
    this.pc = this.line = this.stream = this.words = this.sounds = null;
    this.lock?.release?.().catch?.(() => {});
    this.lock = null;
    if (this.stage.fixed && this.stage.fixed === this.shape) {
      this.stage.fixed = null;
      if (this.shell.paused) this.draw();
    }
    this.shape = null;
    document.body.classList.remove('away');
    this.sound.send(null);
  }
  #be(state) {
    this.state = state;
    if (!this.leaf.el.hidden) this.leaf.start(true);
  }

  // ---------------------------------------------------------------- the page with the numbers
  // Chrome on a computer can put the television's page on a Chromecast by itself, without its address or numbers.
  #cast() {
    if (this.request || !window.PresentationRequest) return;
    const key = [...crypto.getRandomValues(new Uint8Array(24))]
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    try {
      this.request = new PresentationRequest([`${location.origin}/tv#${key}`]);
      this.request.key = key;
      this.request
        .getAvailability()
        .then(a => {
          const say = () => {
            this.near = a.value;
            if (this.state === 'off') this.#be('off');
          };
          a.onchange = say;
          say();
        })
        .catch(() => {});
    } catch {
      this.request = null;
    }
  }
  async #present() {
    const { key } = this.request;
    try {
      const line = await this.request.start();
      this.call({ key }, TRIES);
      this.casting = { key, line };
    } catch {
      /* somebody thought better of it */
    }
  }
  #type(d) {
    this.typed = d === null ? this.typed.slice(0, -1) : (this.typed + d).slice(0, 6);
    this.shown.textContent = this.typed.padEnd(6, '·');
    if (this.typed.length === 6) this.call({ code: this.typed });
  }
  #lines() {
    const shut = () => this.shell[this.from]();
    if (this.on)
      return [
        { text: 'The game is on the TV, and so is its sound. What you hold here is the controller.' },
        { act: [this.from === 'menu' ? 'Back to the menu' : 'Back to the title', shut] },
        { act: ['Bring it back here', () => this.stop()], quiet: true },
        { small: 'If it feels slow, turn on Game Mode in the settings of the TV.', text: '' },
      ];
    if (this.state === 'calling')
      return [{ text: 'Looking for the TV…' }, { act: ['Leave it', () => this.#end('')], quiet: true }];
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0].map(d =>
        $('button', {
          className: 'quiet',
          textContent: d ?? '⌫',
          ariaLabel: d === null ? 'Take the last number away' : String(d),
          onclick: () => this.#type(d === null ? null : String(d)),
        }),
      ),
      own = /iPhone|iPad/.test(navigator.userAgent)
        ? 'An iPhone can also show its whole screen on an Apple TV, and on many newer TVs: open Control Centre and press Screen Mirroring.'
        : /Android/.test(navigator.userAgent)
          ? 'Many Android phones can also show their whole screen: look for Cast or Smart View in the quick settings.'
          : '';
    this.shown = $('p', { className: 'code', textContent: this.typed.padEnd(6, '·') });
    this.shown.setAttribute('aria-live', 'polite');
    return [
      ...(this.why ? [{ head: this.why }] : []),
      ...(this.near ? [{ act: ['Pick a Chromecast', () => this.#present()] }] : []),
      {
        el: $(
          'p',
          {},
          'On the TV, or on anything with a screen and a browser, open ',
          $('b', { textContent: `${location.host}/tv` }),
        ),
      },
      { text: 'Then type the six numbers it shows:' },
      { el: this.shown },
      { el: $('div', { className: 'digits' }, ...digits) },
      {
        text: '',
        small:
          'Both have to be on the same Wi-Fi. The next time this button is enough, as long as that page is open on the TV.',
      },
      ...(own ? [{ text: '', small: own }] : []),
    ];
  }
}
