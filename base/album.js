// Pictures that are too large to be written into a saved game: kept beside it in the browser's own store, by name. Where there is no such store they last as long as
// the page is open, and whoever asks for one that is gone gets null. A page of a book (folio.js) has something plainer to show then.
//   const a = new Album('name'); a.put(id, canvas); await a.get(id) -> something drawImage() takes, or null; a.now(id) the same at once, or null; a.drop(id)
const STORE = 'pictures';
export class Album {
  constructor(name) {
    this.at = new Map(); // what has been looked at since the page was opened
    this.db = new Promise(done => {
      try {
        const q = indexedDB.open(name, 1);
        q.onupgradeneeded = () => q.result.createObjectStore(STORE);
        q.onsuccess = () => done(q.result);
        q.onerror = q.onblocked = () => done(null);
      } catch {
        done(null);
      }
    });
  }
  async #do(how, f) {
    const db = await this.db;
    if (!db) return null;
    return new Promise(done => {
      try {
        const q = f(db.transaction(STORE, how).objectStore(STORE));
        q.onsuccess = () => done(q.result ?? null);
        q.onerror = () => done(null);
      } catch {
        done(null);
      }
    });
  }
  put(id, canvas) {
    this.at.set(id, canvas);
    canvas.toBlob(b => b && this.#do('readwrite', s => s.put(b, id)), 'image/webp', 0.82);
  }
  now(id) {
    return this.at.get(id) ?? null;
  }
  async get(id) {
    if (this.at.has(id)) return this.at.get(id);
    const b = await this.#do('readonly', s => s.get(id));
    if (!b) return null;
    try {
      const im = new Image(),
        url = URL.createObjectURL(b);
      im.src = url;
      await im.decode();
      URL.revokeObjectURL(url);
      this.at.set(id, im);
      return im;
    } catch {
      return null;
    }
  }
  drop(id) {
    this.at.delete(id);
    return this.#do('readwrite', s => s.delete(id));
  }
}
