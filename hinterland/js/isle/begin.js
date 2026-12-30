// The page island.html begins here instead of in main.js: it opens the island first, and everything loaded after that stands on it.
import { open, settle } from './kept.js';
open()
  .then(settle)
  .then(() => import('../main.js'))
  .catch(e => {
    console.error(e);
    const p = document.querySelector('#still p');
    if (p) p.textContent = 'The island could not be opened. ' + e.message;
  });
