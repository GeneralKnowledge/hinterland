# The trial with more than one core

Nothing in the game uses this. It answers one question: can the ground of Hinterland (base/ground.js, `sample` in hinterland/js/map.js) be worked out by helpers on other cores?

    node cores/try.mjs      about a minute and a half

- `ground.js`: the helper. It loads the same map as the game, is told once what the running game has added to it, and answers pieces of squares.
- `try.mjs`: joins it into one file, starts three, and compares time and every point with the game's own ground.

Measured 2 January 2027 on a cloud machine with four cores, all ten squares (half a million points) round one place, where everybody has been before:
the game alone 860 to 1,100 ms, one helper about the same, two 430 to 550 ms, three 390 to 450 ms. Three helpers somewhere new to them: 0.7 to 3.8 s. In a real
new game the first ground takes the game 3.8 s of about 14 s of work after Begin. A helper is up after 2.2 s and holds about 35 MB in Node. Not tried on a phone. What is missing before the game could use it:

- Farms (`sites` in steading.js) hold functions, which can't be sent; here they are lost, and about 1 height in 3,000 is off. They have to be made plain.
- `cleared.at`, `gathered` and `counted` in map.js (trees cut round villages) and the walked paths (`treads`) are not sent yet.
- Each helper finds the forest's and the sand's squares for itself the first time, so somewhere quite new it is no quicker than the game alone; it only keeps the game free.
