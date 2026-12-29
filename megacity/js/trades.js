// The same six trades at four heights: somebody who does it beside their own door for the neighbours, a shop on a street, a master's yard with people working
// for him, and the one who works for whoever rules. serves: how many homes have to be about, and how far those come for it.
export const RANKS = ['at home', 'a shop', 'a yard', 'royal'];
export const SERVES = [
  { homes: 48, r: 135, apart: 150 },
  { homes: 210, r: 250, apart: 270 },
  { homes: 900, r: 480, apart: 560 },
  { homes: 620, r: 900, apart: 1e9 }, // and a ruler with money
];
export const TRADES = {
  smith: {
    called: ['A smith at home', 'A smithy', 'The great smithy', 'The royal smithy'],
    size: [[4.4, 3.4], [16, 8.4], [25, 21], [38, 32]], // prettier-ignore
  },
  baker: {
    called: ['An oven in a yard', 'A bakehouse', 'The great bakery', 'The royal bakehouse'],
    size: [[3.8, 3.4], [11, 9], [23, 19], [34, 28]], // prettier-ignore
  },
  weaver: {
    called: ['A loom beside a door', 'A weaver’s shop', 'The dyers’ yard', 'The royal weaving hall'],
    size: [[4, 3], [10, 9], [24, 22], [36, 30]], // prettier-ignore
  },
  ale: {
    called: ['An ale bench', 'A tavern', 'The great inn', 'The court wine house'],
    size: [[5.6, 4.2], [14, 9], [26, 22], [34, 28]], // prettier-ignore
  },
  healer: {
    called: ['A herb woman’s door', 'An apothecary', 'The hospital', 'The royal physic garden'],
    size: [[3.8, 3], [9, 8], [24, 20], [36, 32]], // prettier-ignore
  },
  joiner: {
    called: ['A carver on a doorstep', 'A joiner’s shop', 'The timber yard', 'The royal joinery'],
    size: [[4, 3], [11, 8.5], [26, 20], [36, 28]], // prettier-ignore
  },
};
// Where people meet, and how many homes near by it takes before somebody pays for it.
export const MEETS = {
  well: { called: 'A well', homes: 22, r: 80, apart: 95, size: [3, 3] },
  church: { called: 'A church', homes: 120, r: 230, apart: 250, size: [11, 22] },
  bath: { called: 'A bath house', homes: 420, r: 340, apart: 480, size: [17, 13] },
  guildhall: { called: 'The guildhall', homes: 330, r: 300, apart: 700, size: [18, 13] },
  stage: { called: 'The players’ yard', homes: 800, r: 420, apart: 800, size: [24, 24] },
};
export const NAMES = {
  he: ['Alric', 'Edwin', 'Osmund', 'Harald', 'Tobin', 'Cuthred', 'Godwin', 'Bram', 'Wilmar', 'Radbert', 'Orm', 'Sigmar', 'Emrys', 'Cadoc'], // prettier-ignore
  she: ['Edith', 'Milburg', 'Hilda', 'Wynne', 'Marild', 'Aethra', 'Rosith', 'Brenna', 'Tilda', 'Sigrid', 'Gwenlian', 'Nona', 'Carys', 'Hanne'], // prettier-ignore
  kin: ['Thornley', 'Ashworth', 'Miller', 'Rowby', 'Carrow', 'Stoneman', 'Fenlow', 'Brookfield', 'Wicker', 'Hartley', 'Longmarsh', 'Reedman', 'Crowley', 'Blackwood'], // prettier-ignore
  town: [['Alder', 'Carr', 'Hallow', 'Stan', 'Wulf', 'Oster'], ['Brack', 'Lange', 'Merri', 'Sund', 'Hythe', 'Rush']], // prettier-ignore
  end: [['ford', 'crag', 'holt'], ['water', 'mouth', 'strand']], // prettier-ignore
};
