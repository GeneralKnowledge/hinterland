# The Rust trial

Nothing in the game uses this. It answers one question: how much quicker are Hinterland's heavy sums in Rust (WebAssembly) than in the JavaScript we have?

    rustup target add wasm32-unknown-unknown
    cargo build --release --target wasm32-unknown-unknown
    node rust/bench.mjs          Chrome's engine
    bun rust/bench.mjs           the engine Safari is built on

- `src/lib.rs`: `noise` (base/random.js), `beside` (base/townplan.js) and the crowd that finds its way through itself (base/weave.js), line for line. No Bevy, no other library.
- `tidied.mjs`: weave.js still in JavaScript, with only the slow habits taken out (`Math.hypot`, a new small list for every neighbour). The fair comparison.
- Left out: walls (`shut`), which the crowd asks about through a function of the city.

Measured 1 January 2027 on a cloud machine, a street with 600 people, one frame: as it is 2.0 to 3.0 ms, tidied 0.9 to 1.0 ms, Rust 0.5 ms. Noise: 1.2 to 1.4 times as quick.
Distance to a road: the same in Chrome's engine, twice as quick in Safari's. The crowd in Rust and the tidied one come out the same to the last bit in Chrome's engine.
