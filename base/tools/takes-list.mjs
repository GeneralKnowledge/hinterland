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
};
