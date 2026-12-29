// How people hold themselves when somebody is painting them: sitting or standing, still, with a hand where it can be seen. Entries for USES in uses.js, where the
// form is explained: nothing is held, and `on` says where the hands lie, the right one first. Places are for the furniture of regal.js: the arms of a chair of
// state are 0.76 m high and 0.36 to either side, a table 0.8.
const UP = [0, 1, 0],
  sits = { long: 9, seat: true, clip: 'sitting-idle', things: [] },
  stands = { long: 9, clip: 'idle-a', things: [] };
export const USES = {
  'posing-reigns': { ...sits, on: [{ at: [0.32, 0.775, 0.22], flat: UP }, { at: [-0.32, 0.775, 0.22], flat: UP }] }, // prettier-ignore
  'posing-leans': { ...sits, on: [{ at: [0.32, 0.775, 0.16], flat: UP }, { at: [-0.1, 0.69, 0.3], flat: UP }] }, // prettier-ignore
  'posing-lap': { ...sits, on: [{ at: [0.05, 0.7, 0.27], flat: UP }, { at: [-0.07, 0.68, 0.25], flat: UP }] }, // prettier-ignore
  'posing-proud': { ...stands, on: [{ at: [0.2, 1.02, 0.04], flat: [1, 0.3, 0] }, { at: [-0.42, 0.83, 0.12], flat: UP }] }, // prettier-ignore
  'posing-hilt': { ...stands, on: [{ at: [0.05, 1.08, 0.3], flat: UP }, { at: [-0.05, 1.06, 0.29], flat: UP }] }, // prettier-ignore
  'posing-beside': { ...stands, on: [{ at: [0.04, 1.03, 0.17], flat: [0, 0.2, 1] }, { at: [-0.4, 1.1, 0.0], flat: UP }] }, // prettier-ignore
  'posing-beside-': { ...stands, on: [{ at: [0.4, 1.1, 0.0], flat: UP }, { at: [-0.04, 1.03, 0.17], flat: [0, 0.2, 1] }] }, // prettier-ignore
  'posing-folded': { ...stands, on: [{ at: [0.04, 1.02, 0.18], flat: [0, 0.2, 1] }, { at: [-0.05, 1.0, 0.17], flat: [0, 0.2, 1] }] }, // prettier-ignore
};
