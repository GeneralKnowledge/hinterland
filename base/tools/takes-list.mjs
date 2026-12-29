// Which recordings of Carnegie Mellon's library each movement of base/takes.js is made from. See takes.mjs.
// from: the recordings, or a rule that finds them by their description. -91_24 is that one with left and right changed over.
// dials: name: [[recordings of it, ordinary ones of the same person], ...]. few: at most so many of one person. both: also all of them mirrored.
const ODD = /obstacle|terrain|march|crouch|toe|sneak|creep|zombie|mummy|robot|limp|hurt|hobble|stiff|wild|arms out|balanc|carry|drunk|old|stair|step|back|side|turn|jump|run|jog|hop|stop|digital|figure|circle|chicken|cat |dinosaur|animal|human|mickey|gorilla|spastic|franken|bent|knees|apart|cross|quail|flamingo|clumsy|heavy|suitcase|throw|navigate|drag|subject|wander/i; // prettier-ignore
export const KINDS = {
  walk: {
    T: 20,
    cut: 'steps',
    both: true,
    few: 7,
    m: 12,
    from: d => /walk|stride/i.test(d) && !ODD.test(d),
    dials: {
      old: [['137_33', '137_29'], ['142_07', '142_13']], // prettier-ignore
      drunk: [['91_09', '91_29 91_31'], ['137_16', '137_29']], // prettier-ignore
      sad: [['91_13 91_14', '91_29 91_31'], ['142_15 142_05', '142_13'], ['82_10', '82_11 82_13'], ['111_14', '111_34'], ['113_10', '113_25']], // prettier-ignore
      proud: [['91_33 91_23', '91_29 91_31'], ['142_04', '142_13'], ['137_42', '137_29']], // prettier-ignore
      merry: [['142_08 142_09 142_06', '142_13'], ['82_12', '82_11 82_13'], ['104_11 104_12', '104_19']], // prettier-ignore
      shy: [['91_20', '91_29 91_31'], ['142_19', '142_13']], // prettier-ignore
      scared: [['91_32', '91_29 91_31'], ['142_17', '142_13']], // prettier-ignore
      hurried: [['91_17 91_22', '91_29 91_31'], ['142_14', '142_13']], // prettier-ignore
      tired: [['91_27 91_10', '91_29 91_31'], ['132_46', '136_20']], // prettier-ignore
      limp: [['91_24 91_25', '91_29 91_31']],
      hop: [['91_16', '91_29 91_31'], ['77_19 77_20 77_22']], // prettier-ignore
      belly: [['91_26 91_21', '91_29 91_31']],
      stiff: [['74_01 74_20'], ['132_40 132_41', '136_20']], // prettier-ignore
      march: [['132_37', '136_20'], ['91_19', '91_29 91_31'], ['111_13', '111_34'], ['113_09', '113_25']], // prettier-ignore
      clumsy: [['91_15', '91_29 91_31'], ['142_02 142_03', '142_13']], // prettier-ignore
      sneak: [['136_09 136_10', '136_20'], ['142_22', '142_13']], // prettier-ignore
      heavy: [['17_08 17_09'], ['132_53', '136_20'], ['137_42', '137_29']], // prettier-ignore
    },
  },
  run: {
    T: 20,
    cut: 'steps',
    run: true,
    slow: 1.7,
    quick: 6,
    both: true,
    few: 8,
    m: 8,
    from: d => /run|jog/i.test(d) && !/obstacle|circle|turn|veer|stop|start|wide|cross|leap|jump|figure|scramble|navigate|vignette|walk|tight|ball|careful|sneak|left|right/i.test(d), // prettier-ignore
  },
  // on the left leg alone, for whoever has lost the other
  hops: { T: 16, cut: 'steps', run: true, slow: 0.6, quick: 3, m: 3, from: '132_23 132_24 132_25 132_26 132_27 132_28'.split(' ') }, // prettier-ignore
  // standing about, waiting, looking round
  stands: { T: 30, cut: 'pieces', long: 6, m: 10, each: 4, upright: 0.35, from: '137_28 137_32 137_41 137_23 137_19 137_15 40_10 40_11 141_20 140_06 140_07 139_01 139_02 139_03 111_28 113_21 77_02 77_01 22_18 82_08'.split(' ') }, // prettier-ignore
  // sitting: hands on the knees or in the lap, chin in hand, rubbing the face
  sits: { T: 30, cut: 'pieces', seated: true, long: 5, m: 9, each: 5, from: '13_01 13_02 13_03 13_04 13_05 13_06 14_27 14_28 14_29 14_30 14_31 14_32 14_36 15_10 18_12 19_12 22_03 23_03 22_09 23_09 22_01 23_01 22_02 23_02'.split(' ') }, // prettier-ignore
  talks: { T: 36, cut: 'pieces', long: 4.5, m: 11, each: 4, from: '18_08 19_08 18_09 19_09 80_14 139_25 138_11 138_12 138_13 138_15 138_18 138_20 138_24 138_28 138_33 138_40 138_45 138_50 56_02'.split(' ') }, // prettier-ignore
  argues: { T: 32, cut: 'pieces', long: 3.6, m: 7, each: 5, from: '18_10 18_11 19_10 19_11 80_48 22_21 79_74'.split(' ') }, // prettier-ignore
  laughs: { T: 28, cut: 'pieces', long: 3.2, m: 4, each: 3, from: '13_14 13_15 13_16 14_17 14_18 14_19 79_70 80_44'.split(' ') }, // prettier-ignore
  weeps: { T: 28, cut: 'pieces', long: 4, m: 4, each: 3, from: '79_72 80_45 80_46 79_71'.split(' ') }, // prettier-ignore
  shivers: { T: 36, cut: 'pieces', long: 3, m: 3, each: 3, from: '79_68 80_41 80_42'.split(' ') }, // prettier-ignore
  // a blow with the right fist
  punch: { T: 16, cut: 'strokes', by: 'front', before: 0.42, after: 0.45, m: 6, each: 5, from: '143_23 14_01 14_02 14_03 13_17 13_18 79_08 80_10 02_05 141_14 144_20 144_21 111_19 113_13 17_10'.split(' ') }, // prettier-ignore
};
