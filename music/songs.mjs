// The tunes, original for this game. Four bars of sixteen steps per pattern.
// Lead: note names, with an automatic echo and, where `harmony` is set, a second voice on chord notes below it.
// Bass: semitones above the chord root. Drums: K kick, S snare, T/t toms, and H hat, O open hat, C crash on a track of their own.
// Chord layers: riff (guitar), arp (x root, X octave up), pad (a whole chord per sample) and hit. Riff and pad share a track.
const x = (bar, fill) => [bar, bar, bar, fill ?? bar];
const GALLOP = '0 . 0 0 0 . 0 0 0 . 0 0 0 . 12 10', SIXTEEN = '0 0 0 0 0 0 12 0 0 0 0 0 0 0 12 10', HALF = '0 . . . . . 0 . 7 . . . 12 . 7 .', LONG = '0 . . . . . . . . . . . . . . .';
const HARD = 'K.K.S..KK.K.S.K.', DOUBLE = 'KKK.S.KKK.K.S.KK', BLAST = 'KKKKS.KKKKKKS.KK', CRASHING = 'K.K.S.KKSSTTttSS', ROLL = 'K.K.S.S.SSSSSSSS';
const MAIN = '0 0 . 0 0 . 3! . 0 0 . 0 1! . . .', CHUGS = '0 0 . 0 0 . 0 0 0 0 . 0 0! . . .', RING = '0! . . . . . 0 0 0! . . . . . 0 0', EVIL = '0 0 . 0 1! . 0 0 . 0 6! . 5! . 3! .';
const STAB = 'x..x..X.x..x..X.', EIGHT = 'x.X.x.X.x.X.x.X.', ROLLING = 'x.xXx.xXx.xXx.XX';
const TICK = 'H.HHO.HHH.HHO.HH', SOFT = 'H...H...H...H.H.', WIDE = '..O...O...O...O.';
const riff = (steps) => ({ riff: steps }), arp = (inst, rhythm, vol) => ({ arp: inst, rhythm, vol }), pads = (kind, rhythm = 'x...............', vol) => ({ pad: kind, rhythm, vol });

// ---- the rave set: breakbeats, a 303, a hoover and sampled chord stabs. Bass and line steps take 12! (accent) and 7~ (slide).
const AMEN = 'K.K.N..n.nKKN..n', AMEN2 = 'K.K.N..n.nK.N.Nn', THINK = 'K.kKN..n.kK.N.n.', FUNKY = 'K.K.N.K..nK.N.nn', FOUR = 'K...Q...K...Q...', FOURS = 'K...Q..kK...Q.K.', SNARES = 'K.K.N.N.NnNnNNNN';
const OFF = '..O...O...O...O.', SHUF = 'HHO.HHO.HHO.HHO.', BUSY = 'H.HHH.HHH.HHH.HH', REST = '. . . . . . . . . . . . . . . .';
const stabs = (steps, vol = 40) => ({ riff: steps, insts: ['raveMin', 'raveMin'], low: 48, vol }), hits = (steps, vol = 58) => ({ riff: steps, insts: ['hit', 'hit'], low: 48, vol });
const acid = (steps, vol = 34) => ({ line: steps, inst: 'acid', hot: 'acidHi', vol }), alarm = { hit: 'siren', rhythm: 'x...............', vol: 22 };
const RAVE = {
  // Toxic Rave: E minor, 146 bpm. Stabs and a hoover over an amen, the way 1991 did it
  rave: {
    title: 'toxic rave', bpm: 146, loopTo: 1, order: 'I A1 A2 C1 C1 B1 B2 A2 C1 C1',
    patterns: {
      I: { chords: 'Em Em Em Em', bass: [REST, REST, '0 . . . . . . . 0 . . . . . . .', '0 . . . 0 . . . 0 . 0 . 0 0 0 0'], bassInst: 'sub', drums: ['C...............', 'K...K...K...K...', 'K...K...K...K.K.', SNARES], chord: [stabs('0 . . 0 . . 0 . . . 3 . . 5 . .'), alarm], hats: OFF, rise: true, lead: [] },
      A1: { chords: 'Em Em Em Em', bass: '0 . . 0 . . 0 . . . 0 . 12 . 0 .', bassInst: 'sub', drums: ['C.K.N..n.nKKN..n', AMEN, AMEN, AMEN2], chord: [stabs('0 . . 0 . . 0 . . . 3 . . 5 . .')], hats: SHUF, inst: 'hoover', lead: ['E5 . . . . . D5 E5 . . G5 . E5 . D5 .', 'B4 . . . . . A4 B4 . . D5 . B4 . A4 .', 'E5 . . . . . D5 E5 . . G5 . A5 . B5 .', 'B5 . A5 . G5 . . . E5 . D5 . E5 . . .'] },
      A2: { chords: 'Em Em C D', bass: '0 . 0 . . 0 . . 0 . 0 . . 3 5 .', bassInst: 'sub', drums: ['C.K.N..n.nKKN..n', AMEN, AMEN, SNARES], chord: [{ pad: 'rave', rhythm: 'x..x..x...x..x..', sharp: true, vol: 40 }, acid('0 0 12 0 0! 0 12 0 3 0 12! 0 0 7~ 0 10', 28)], hats: SHUF, inst: 'hoover', lead: ['E5 . E5 . G5 . E5 . B5 . . . A5 . G5 .', 'E5 . E5 . G5 . E5 . B5 . . . A5 . B5 .', 'C5 . C5 . E5 . C5 . G5 . . . E5 . G5 .', 'D5 . D5 . F#5 . D5 . A5 . . . F#5 . A5 .'] },
      C1: { chords: 'Em Em G D', bass: '0 . . 0 . . 0 . . . 0 . 12 . 0 .', bassInst: 'sub', drums: ['C.K.N..n.nKKN..n', AMEN2, AMEN, AMEN2], chord: [{ pad: 'rave', rhythm: 'x..x..x...x..x..', sharp: true, vol: 42 }, acid('0 12 0 0 15! 0 12 0 0 10~ 0 12 0 7! 5 3', 28)], hats: SHUF, inst: 'hoover', lead: ['E5 G5 B5 E5 G5 B5 E5 G5 A5 B5 A5 G5 E5 D5 E5 .', 'B4 E5 G5 B4 E5 G5 B4 E5 A5 G5 E5 D5 B4 D5 E5 .', 'G5 B5 D5 G5 B5 D5 G5 B5 A5 B5 A5 G5 D5 B4 D5 .', 'D5 F#5 A5 D5 F#5 A5 D5 F#5 A5 . F#5 . D5 . . .'] },
      B1: { chords: 'C D Em Em', bass: '0 . . . . . . . 0 . . . . . 0 .', bassInst: 'sub', drums: x(FOUR, FOURS), chord: [pads('ah', undefined, 30), acid('0 0 12 0 0! 0 12 0 3 0 12! 0 0 7~ 0 10')], hats: OFF, inst: 'soft', lead: ['G5 . . . E5 . . . C5 . . . E5 . . .', 'A5 . . . F#5 . . . D5 . . . F#5 . . .', 'B5 . . . G5 . . . E5 . . . G5 . . .', 'B5 . . . . . . . . . . . = . . .'] },
      B2: { chords: 'C D Em Em', bass: '0 . 0 . 0 . 0 . 0 . 0 . 0 . 0 .', bassInst: 'sub', drums: ['K...K...K...K...', 'K...K...K...K...', 'K.N.K.N.K.N.K.N.', 'NNNNNNNNNNNNNNNN'], chord: [pads('ah', undefined, 30), acid('0 12 0 0 15! 0 12 0 0 10~ 0 12 0 7! 5 3'), alarm], hats: OFF, rise: true, lead: [] },
    },
  },
  // Outfall Riot: A minor, 138 bpm. A guitar riff riding a breakbeat, with the 303 squealing over the top
  outfall: {
    title: 'outfall riot', bpm: 138, loopTo: 1, order: 'I V1 V1b V2 CH BR V1b V2 CH CH',
    patterns: {
      I: { chords: 'Am Am Am Am', bass: LONG, bassInst: 'growl', drums: ['C...............', '................', 'K...K...K...K...', 'K.K.K.K.NNNNNNNN'], chord: [riff('0! . . 0 0 . 3! . . 0 5! . . 3! 0 .')], rise: true, lead: [] },
      V1: { chords: 'Am Am Am Am', bass: '0 . . 0 0 . 3 . . 0 5 . . 3 0 .', bassInst: 'growl', drums: ['C.kKN..n.kK.N.n.', THINK, THINK, AMEN2], chord: [riff(['0! . . 0 0 . 3! . . 0 5! . . 3! 0 .', '0! . . 0 0 . 3! . . 0 5! . 7! . 10! .', '0! . . 0 0 . 3! . . 0 5! . . 3! 0 .', '0 0 . 0 0 . 0 0 . 0 0 . 12! . 10! .']), acid('. . . . . . . . 12! . 10~ . 12~ . . .', 30)], hats: BUSY, lead: [] },
      V1b: { chords: 'Am Am Am Am', bass: '0 . . 0 0 . 3 . . 0 5 . . 3 0 .', bassInst: 'growl', drums: ['C.kKN..n.kK.N.n.', THINK, THINK, AMEN2], chord: [riff(['0! . . 0 0 . 3! . . 0 5! . . 3! 0 .', '0! . . 0 0 . 3! . . 0 5! . 7! . 10! .', '0! . . 0 0 . 3! . . 0 5! . . 3! 0 .', '0 0 . 0 0 . 0 0 . 0 0 . 12! . 10! .']), acid('. . . . . . . . 12! . 10~ . 12~ . . .', 30)], hats: BUSY, inst: 'blade', lead: ['A4 . . . . . . . C5 . . . A#4 . A4 .', 'A4 . . . . . . . E5 . . . D#5 . D5 .', 'A4 . . . . . . . C5 . . . A#4 . A4 .', 'E5 . D5 . C5 . A4 . G4 . A4 . . . . .'] },
      V2: { chords: 'Am Am C D', bass: '0 . . 0 0 . 3 . . 0 5 . . 3 0 .', bassInst: 'growl', drums: ['C.K.N..n.nKKN..n', AMEN, AMEN, SNARES], chord: [riff('0! . . 0 0 . 3! . . 0 5! . . 3! 0 .'), acid('0 0 12 0 0 3! 0 12 0 0 14! 12~ 0 7 0 3', 28)], hats: BUSY, harmony: 'buzz', inst: 'reed', lead: ['A5 . . G5 . . E5 . . D5 . . E5 . . .', 'A5 . . G5 . . E5 . . G5 . . A5 . . .', 'C5 . . E5 . . G5 . . E5 . . G5 . . .', 'D5 . . F#5 . . A5 . . F#5 . . A5 . B5 .'] },
      CH: { chords: 'F G Am Am', bass: '0 0 0 0 0 0 0 0 0 0 0 0 12 12 10 10', bassInst: 'growl', drums: ['C.K.N..n.nKKN..n', AMEN2, AMEN, AMEN2], chord: [riff('0 0 . 0 0 . 0 0 . 0 0 . 12! . 10! .'), acid('0 0 12 0 0 3! 0 12 0 0 14! 12~ 0 7 0 3', 28)], hats: SHUF, inst: 'blade', vol: 38, lead: ['A5 . . . . . F5 . C5 . . . F5 . A5 .', 'B5 . . . . . G5 . D5 . . . G5 . B5 .', 'C5 . E5 . A5 . E5 . C5 . E5 . A5 . B5 .', 'A5 . . . . . . . E5 . . . A4 . . .'] },
      BR: { chords: 'Am Am Am Am', bass: '0 . . . . . . . 0 . . . . . 3 .', bassInst: 'sub', drums: ['K.......N.......', 'K.....K.N.......', 'K.......N.....K.', SNARES], chord: [pads('str', undefined, 30), acid('0 0 12 0 0 3! 0 12 0 0 14! 12~ 0 7 0 3')], hats: OFF, rise: true, lead: [] },
    },
  },
  // Bomb the Barge: D minor, 118 bpm. Funky break, slap bass, orchestra hits and a bell hook, hip house for a shoot 'em up
  barge: {
    title: 'bomb the barge', bpm: 118, loopTo: 1, order: 'I H1 H1 H2 H3 BD H1 H2 H3 H3',
    patterns: {
      I: { chords: 'Dm Dm Dm Dm', bass: [REST, REST, '0 . . 0 . 0 . 10 12 . . 0 . 7 10 .', '0 . . 0 . 0 . 10 12 . . 0 . 7 10 .'], drums: ['C...............', '....P.......P...', 'K...Q...K...Q...', 'K.K.Q..KK.NnNNNN'], chord: [hits('0 . . . . . . 0 . . 0 . . . . .')], hats: OFF, lead: [] },
      H1: { chords: 'Dm Dm Dm Dm', bass: '0 . . 0 . 0 . 10 12 . . 0 . 7 10 .', drums: ['C.K.N.K..nK.N.nn', FUNKY, FUNKY, THINK], chord: [hits('0 . . . . . . 0 . . 0 . . . . .')], hats: BUSY, inst: 'blade', vol: 46, lead: ['D5 . . D5 . . F5 . . D5 . . C5 . D5 .', '. . . . . . . . A4 . C5 . D5 . . .', 'D5 . . D5 . . F5 . . G5 . . F5 . D5 .', '. . . . . . . . A5 . G5 . F5 . D5 .'] },
      H2: { chords: 'Dm Dm F G', bass: '0 . 0 . . 12 . 0 . 0 10 . 7 . 5 3', drums: ['C.K.N.K..nK.N.nn', FUNKY, THINK, FUNKY], chord: [hits('0 . . 0 . . 3 . . . 5 . . 3 . .', 48), arp('square', STAB, 22)], hats: BUSY, inst: 'bell', vol: 58, lead: ['A5 . F5 . D5 . F5 . A5 . . . G5 . F5 .', 'D5 . . . . . F5 . A5 . . . D6 . . .', 'C6 . A5 . F5 . A5 . C6 . . . A5 . F5 .', 'B5 . G5 . D5 . G5 . B5 . . . D6 . . .'] },
      H3: { chords: 'Bb C Dm Dm', bass: '0 . . 0 . 0 . 10 12 . . 0 . 7 10 .', drums: ['C.kKN..n.kK.N.n.', THINK, FUNKY, SNARES], chord: [{ pad: 'rave', rhythm: 'x.....x..x......', sharp: true, vol: 48 }, arp('square', STAB, 22)], hats: SHUF, harmony: 'buzz', inst: 'reed', vol: 52, lead: ['D5 . . F5 . . A#5 . . F5 . . D5 . F5 .', 'E5 . . G5 . . C5 . . G5 . . E5 . G5 .', 'F5 . . A5 . . D5 . . A5 . . F5 . A5 .', 'A5 . G5 . F5 . D5 . . . . . = . . .'] },
      BD: { chords: 'Dm Dm Dm Dm', bass: '0 . 0 . . 12 . 0 . 0 10 . 7 . 5 3', drums: ['K.......Q.......', 'K..K....Q.......', 'K.......Q..K....', 'K..K..K.Q.NnNNNN'], chord: [hits('0 . . 0 . . 3 . . . 5 . . 3 . .')], hats: OFF, lead: [] },
    },
  },
  // Acid Drain: C minor, 132 bpm. Four on the floor, two 303s arguing, and a break when it peaks
  acid: {
    title: 'acid drain', bpm: 132, loopTo: 1, order: 'I P1 P2 P3 P4 BD P1 P2 P4 P4',
    patterns: {
      I: { chords: 'Cm Cm Cm Cm', bass: '0 0 12 0 0 12! 0 0 3 0 12 0 0! 7~ 0 10', bassInst: 'acid', bassHot: 'acidHi', bassLow: 36, drums: ['................', '................', 'K...K...K...K...', 'K...K...K...K.KK'], chord: [], rise: true, lead: [] },
      P1: { chords: 'Cm Cm Cm Cm', bass: '0 0 12 0 0 12! 0 0 3 0 12 0 0! 7~ 0 10', bassInst: 'acid', bassHot: 'acidHi', bassLow: 36, drums: ['C...Q...K...Q...', FOUR, FOUR, FOURS], chord: [{ pad: 'rave', rhythm: 'x.....x.....x...', sharp: true, vol: 30 }, acid('. . 12 . . 12 . . 15! . . 12 . . 10~ .', 30)], hats: OFF, lead: [] },
      P2: { chords: 'Cm Cm G# Gm', bass: '0 12! 0 0 12 0 3~ 0 0 12 0 15! 12~ 0 7 10', bassInst: 'acid', bassHot: 'acidHi', bassLow: 36, drums: ['C...Q...K...Q...', FOUR, FOUR, FOURS], chord: [{ pad: 'rave', rhythm: 'x.....x.....x...', sharp: true, vol: 30 }], hats: SHUF, inst: 'bell', lead: ['G5 . D#5 . C5 . D#5 . G5 . D#5 . C5 . D#5 .', 'G5 . D#5 . C5 . D#5 . G5 . A#5 . G5 . D#5 .', 'G#5 . D#5 . C5 . D#5 . G#5 . D#5 . C5 . D#5 .', 'G5 . D5 . A#4 . D5 . G5 . D5 . A#5 . . .'] },
      P3: { chords: 'Fm Fm G# Gm', bass: '0 . 0 0 . 0 12! . 0 . 0 0 . 0 15! 12~', bassInst: 'acid', bassHot: 'acidHi', bassLow: 36, drums: ['C...Q...K...Q...', FOURS, FOUR, SNARES], chord: [pads('ah', undefined, 28), acid('12 12 . 12 15! . 12 . 12 12 . 10 12! . 7~ .', 30)], hats: SHUF, rise: true, inst: 'hoover', vol: 30, lead: ['C5 . . . . . . . F5 . . . G#5 . . .', 'G#5 . . . F5 . . . C5 . . . . . . .', 'C5 . . . . . . . D#5 . . . G#5 . . .', 'G5 . . . . . . . D5 . . . A#4 . . .'] },
      P4: { chords: 'Cm Cm Cm Cm', bass: '0 12! 0 0 12 0 3~ 0 0 12 0 15! 12~ 0 7 10', bassInst: 'acid', bassHot: 'acidHi', bassLow: 36, drums: ['C.K.N..n.nKKN..n', AMEN, AMEN, AMEN2], chord: [{ pad: 'rave', rhythm: 'x..x..x...x..x..', sharp: true, vol: 34 }, acid('12 12 . 12 15! . 12 . 12 12 . 10 12! . 7~ .', 30)], hats: SHUF, inst: 'hoover', lead: ['C5 . . C5 . . D#5 . C5 . . A#4 . . G4 .', 'C5 . . C5 . . D#5 . F5 . . D#5 . . C5 .', 'C5 . . C5 . . D#5 . C5 . . A#4 . . G4 .', 'G5 . F5 . D#5 . C5 . A#4 . C5 . . . . .'] },
      BD: { chords: 'Cm Cm Cm Cm', bass: '0 . 0 0 . 0 12! . 0 . 0 0 . 0 15! 12~', bassInst: 'acid', bassHot: 'acidHi', bassLow: 36, drums: ['C...............', '................', 'K...K...K...K...', 'K.K.K.K.KKKKKKKK'], chord: [pads('ah', undefined, 30), alarm], hats: OFF, rise: true, lead: [] },
    },
  },
};

export const SONGS = {
  ...RAVE,
  // Stage: A minor with a flat second and a raised seventh, 152 bpm, 88 seconds
  stage: {
    title: 'river raid', bpm: 152, loopTo: 1, order: 'I H A1 A2 B1 B2 H D1 C1 H A1 A2 B1 B2',
    patterns: {
      I: { chords: 'Am Am Bb E', bass: '0 . . . . . . . 0 . . . . . 0 0', bassInst: 'growl', drums: ['C.......K.......', 'K.......K...K.K.', 'K...K...K...K.KK', ROLL], chord: [riff('0! . . . . . 0 0 3! . . . 1! . . .'), pads('ah', undefined, 22)], hats: SOFT, rise: true, lead: [] },
      H: { chords: 'Am Am Bb E', bass: GALLOP, bassInst: 'growl', drums: ['CK..S..KK.K.S.K.', HARD, HARD, CRASHING], chord: [riff(MAIN)], hats: TICK, inst: 'blade', lead: ['A4 . . A4 . . C5 . A4 . . A4 A#4 . . .', 'A4 . . A4 . . D#5 . D5 . C5 . A4 . G4 .', 'A#4 . . A#4 . . D5 . A#4 . . F5 . . E5 .', 'E5 . . D5 . . B4 . G#4 . B4 . E5 . G#5 .'] },
      A1: { chords: 'Am Am F E', bass: GALLOP, bassInst: 'growl', drums: ['CK..S..KK.K.S.K.', HARD, HARD, CRASHING], chord: [riff(CHUGS), arp('square', STAB, 18)], hats: TICK, inst: 'reed', lead: ['A4 . C5 . E5 . . . D#5 . E5 . C5 . A4 .', 'A4 . C5 . E5 . . . G5 . F5 . E5 . C5 .', 'F5 . . . E5 . C5 . A4 . . . C5 . F5 .', 'E5 . . . D5 . B4 . G#4 . . . B4 . D5 .'] },
      A2: { chords: 'Am Am Dm E', bass: GALLOP, bassInst: 'growl', drums: x(HARD, CRASHING), chord: [riff(CHUGS), arp('square', STAB, 18)], hats: TICK, rise: true, harmony: 'buzz', inst: 'reed', lead: ['A4 . C5 . E5 . . . D#5 . E5 . A5 . . .', 'A5 . G5 . E5 . . . G5 . F5 . E5 . C5 .', 'D5 . . . F5 . . . A5 . . . G#5 . A5 .', 'B5 . . . G#5 . . . E5 . . . F5 . D5 .'] },
      B1: { chords: 'Am F Dm E', bass: SIXTEEN, bassInst: 'growl', drums: ['CKK.S.KKK.K.S.KK', DOUBLE, DOUBLE, CRASHING], chord: [riff(RING), arp('square', ROLLING, 20)], hats: WIDE, harmony: 'buzz', inst: 'blade', vol: 38, lead: ['E5 . . . . . . . C5 . D5 . E5 . . .', 'F5 . . . . . . . E5 . C5 . A4 . . .', 'D5 . . . . . F5 . . . . . A5 . . .', 'G#5 . . . . . B5 . . . . . A5 . G#5 .'] },
      B2: { chords: 'Am G F E', bass: SIXTEEN, bassInst: 'growl', drums: x(DOUBLE, ROLL), chord: [riff(RING), arp('square', ROLLING, 20)], hats: WIDE, harmony: 'buzz', inst: 'blade', vol: 38, lead: ['A5 . . . . . . . G5 . E5 . C5 . E5 .', 'G5 . . . . . . . F5 . D5 . B4 . D5 .', 'F5 . . . . . . . E5 . C5 . A4 . C5 .', 'E5 . . F5 . . G#5 . B5 . A5 . G#5 . F5 .'] },
      D1: { chords: 'Am Bb Am E', bass: SIXTEEN, bassInst: 'growl', drums: ['CKK.S.KKK.K.S.KK', DOUBLE, DOUBLE, CRASHING], chord: [riff(CHUGS)], hats: TICK, inst: 'blade', lead: ['A4 C5 E5 A5 G#5 E5 C5 A4 B4 C5 D5 E5 F5 E5 D5 C5', 'D5 F5 A#5 F5 D5 F5 A#5 F5 D5 E5 F5 G5 A5 G5 F5 D5', 'E5 A5 E5 C5 E5 A5 E5 C5 D#5 E5 F5 E5 D#5 E5 C5 A4', 'G#4 B4 D5 F5 B4 D5 F5 G#5 D5 F5 G#5 B5 G#5 F5 E5 D5'] },
      C1: { chords: 'Am Bb Am E', bass: '0 . . . . . 0 0 0 . . . 0 . 0 .', bassInst: 'growl', drums: ['C.....KKS.....K.', 'K.....KKS.....K.', 'K.K...KKS...K.KK', ROLL], chord: [riff('0! . . . . . 0 0 3! . . . 1! . . .')], hats: SOFT, rise: true, harmony: 'blade', inst: 'blade', vol: 38, lead: ['A4 . . . . . . . A#4 . . . A4 . . .', 'D5 . . . . . . . A#4 . . . F4 . . .', 'E5 . . . . . D#5 . . . . . C5 . . .', 'B4 . . . . . . . E5 . . . G#5 . . .'] },
    },
  },
  // Title: D minor, slow enough to loom
  title: {
    title: 'sludge squadron', bpm: 124, loopTo: 1, order: 'I T1 T2 T3 T4 I2 T1 T3 T4',
    patterns: {
      I: { chords: 'Dm Bb Gm A', bass: LONG, bassInst: 'growl', drums: ['C...............', 'K.......K.......', 'K...T.T.K...t.t.', ROLL], chord: [pads('ah'), { hit: 'hit', rhythm: 'x...............' }], inst: 'blade', vol: 26, lead: ['D4 . . . . . . . D4 . E4 . F4 . . .', 'D4 . . . . . . . F4 . . . D4 . . .', 'G4 . . . . . . . D4 . G4 . A#4 . . .', 'A4 . . . . . . . C#5 . . . E5 . . .'] },
      I2: { chords: 'Gm Dm Bb A', bass: HALF, bassInst: 'growl', drums: ['C.....KKS.....K.', 'K.....KKS.....K.', 'K.K...KKS...K.KK', ROLL], chord: [riff('0! . . . . . 0 0 0! . . . 1! . . .')], hats: SOFT, rise: true, inst: 'blade', lead: ['D5 . . . . . A#4 . . . . . G4 . . .', 'A4 . . . . . F4 . . . . . D4 . . .', 'D5 . . . . . F5 . . . . . A#5 . . .', 'A5 . . . . . G5 . E5 . . . C#5 . . .'] },
      T1: { chords: 'Dm Bb Gm A', bass: GALLOP, bassInst: 'growl', drums: ['CK..S..KK.K.S.K.', HARD, HARD, CRASHING], chord: [riff(RING)], hats: TICK, inst: 'reed', lead: ['D5 . . . . . A4 . D5 . E5 . F5 . . .', 'D5 . . . . . F5 . . . . . E5 . D5 .', 'D5 . . . . . A#4 . D5 . G5 . F5 . . .', 'E5 . . . . . C#5 . . . . . A4 . C#5 .'] },
      T2: { chords: 'Dm Bb Gm A', bass: GALLOP, bassInst: 'growl', drums: x(HARD, CRASHING), chord: [riff(RING)], hats: TICK, harmony: 'buzz', inst: 'reed', lead: ['F5 . . . . . D5 . F5 . G5 . A5 . . .', 'A#5 . . . . . F5 . . . . . G5 . F5 .', 'A#5 . . . . . G5 . D5 . G5 . A#5 . . .', 'A5 . . . . . E5 . . . . . C#5 . E5 .'] },
      T3: { chords: 'Gm Dm Bb A', bass: SIXTEEN, bassInst: 'growl', drums: ['CKK.S.KKK.K.S.KK', DOUBLE, DOUBLE, CRASHING], chord: [riff(RING), arp('square', EIGHT, 18)], hats: WIDE, harmony: 'buzz', inst: 'blade', lead: ['D5 . . . G5 . . . A#5 . . . A5 . G5 .', 'A5 . . . . . F5 . . . D5 . E5 . F5 .', 'D5 . . . F5 . . . A#5 . . . A5 . F5 .', 'E5 . . . . . . . C#5 . . . A4 . . .'] },
      T4: { chords: 'Gm Dm A Dm', bass: SIXTEEN, bassInst: 'growl', drums: x(DOUBLE, ROLL), chord: [riff(RING), arp('square', EIGHT, 18)], hats: WIDE, harmony: 'buzz', rise: true, inst: 'blade', lead: ['A#5 . . . A5 . G5 . D5 . . . G5 . . .', 'A5 . . . G5 . F5 . D5 . . . F5 . . .', 'E5 . . . G5 . . . A5 . . . G5 . E5 .', 'D5 . . . . . . . . . . . . . . .'] },
    },
  },
  // Boss: E phrygian, 178 bpm, double kicks throughout
  boss: {
    title: 'sludge mother', bpm: 178, loopTo: 1, order: 'R1 R2 M1 M2 R2 N1 M1 M2 N1 N2',
    patterns: {
      R1: { chords: 'Em Em Em Em', bass: '0 0 . 0 1 . 0 0 . 0 6 . 5 . 3 .', bassInst: 'growl', drums: ['C...K...K...K...', 'K...K...K...K.KK', 'K.K.K.K.K.K.K.K.', ROLL], chord: [riff(EVIL), { hit: 'hit', rhythm: 'x...............' }], hats: SOFT, rise: true, lead: [] },
      R2: { chords: 'Em Em F Em', bass: '0 0 . 0 1 . 0 0 . 0 6 . 5 . 3 .', bassInst: 'growl', drums: ['CKKKS.KKKKKKS.KK', BLAST, BLAST, CRASHING], chord: [riff(EVIL), { hit: 'hit', rhythm: 'x...........x...' }], hats: TICK, inst: 'blade', lead: ['E5 . . . F5 . E5 . . . A#5 . A5 . G5 .', 'E5 . . . F5 . E5 . B4 . A#4 . B4 . D5 .', 'F5 . . . F#5 . F5 . . . B5 . A5 . F5 .', 'E5 . . . F5 . E5 . B4 . D#5 . E5 . G5 .'] },
      M1: { chords: 'Em C F B', bass: SIXTEEN, bassInst: 'growl', drums: ['CKKKS.KKKKKKS.KK', BLAST, BLAST, CRASHING], chord: [riff(CHUGS), arp('square', STAB, 18)], hats: TICK, harmony: 'buzz', inst: 'reed', lead: ['E5 . . . . . F5 . E5 . . . B4 . . .', 'C5 . . . . . E5 . G5 . . . E5 . . .', 'F5 . . . . . A5 . G5 . F5 . C5 . . .', 'D#5 . . . F#5 . . . B5 . . . A5 . F#5 .'] },
      M2: { chords: 'Em C Am B', bass: SIXTEEN, bassInst: 'growl', drums: x(BLAST, ROLL), chord: [riff(CHUGS), arp('square', STAB, 18)], hats: TICK, harmony: 'buzz', inst: 'reed', lead: ['G5 . . . . . F5 . E5 . . . G5 . . .', 'G5 . . . E5 . . . C5 . . . E5 . . .', 'A5 . . . G5 . . . E5 . . . C5 . . .', 'B4 . D#5 . F#5 . D#5 . B5 . A5 . F#5 . D#5 .'] },
      N1: { chords: 'Em B Em F', bass: GALLOP, bassInst: 'growl', drums: ['CKKKS.KKKKKKS.KK', BLAST, BLAST, CRASHING], chord: [riff(RING)], hats: WIDE, inst: 'blade', lead: ['E5 G5 B5 G5 E5 G5 B5 G5 E5 G5 B5 G5 F5 E5 D5 B4', 'D#5 F#5 A5 F#5 D#5 F#5 A5 F#5 D#5 F#5 A5 F#5 A5 F#5 D#5 C5', 'E5 G5 B5 G5 E5 G5 B5 G5 B5 A5 G5 F5 E5 F5 G5 E5', 'F5 A5 F5 C5 F5 A5 F5 C5 A5 G5 F5 E5 F5 E5 C5 A4'] },
      N2: { chords: 'Am Em F B', bass: GALLOP, bassInst: 'growl', drums: x(BLAST, ROLL), chord: [riff(RING), { hit: 'hit', rhythm: 'x...............' }], hats: WIDE, inst: 'blade', vol: 38, lead: ['A5 . . . . . G5 . E5 . . . C5 . . .', 'B4 . . . . . E5 . G5 . . . B5 . . .', 'A5 . . . F5 . . . C5 . . . F5 . . .', 'F#5 . . . . . . . B5 . . . D#5 . . .'] },
    },
  },
  // Short ones that do not repeat
  victory: {
    title: 'river clean', bpm: 160, order: 'V',
    patterns: { V: { chords: 'G C D G', bass: ['0 . 0 0 12 . 0 . 0 . 12 . 0 . 12 .', '0 . 0 0 12 . 0 . 0 . 12 . 0 . 12 .', '0 . 0 0 12 . 0 . 0 . 12 . 0 . 12 .', LONG], bassInst: 'growl', drums: ['C.HHS.H.K.H.S.H.', 'K.HHS.H.K.H.S.H.', 'K.HHS.H.K.STTttS', 'C...............'], chord: [riff(RING), arp('square', STAB, 22)], harmony: 'buzz', inst: 'reed', lead: ['D5 . D5 D5 G5 . . . . . D5 . G5 . . .', 'E5 . E5 E5 G5 . . . . . E5 . G5 . . .', 'A5 . . . F#5 . . . A5 . . . A5 . B5 .', 'G5 . . . . . . . . . . . = . . .'] } },
  },
  gameover: {
    title: 'shot down', bpm: 96, order: 'G',
    patterns: { G: { chords: 'Am F E Am', bass: LONG, drums: ['C...............', '................', '............K.K.', 'C...............'], chord: [pads('ah'), arp('tri', EIGHT, 18)], harmony: 'tri', inst: 'soft', lead: ['E5 . . . D5 . . . C5 . . . B4 . . .', 'A4 . . . . . . . C5 . . . . . . .', 'B4 . . . A4 . . . G#4 . . . B4 . . .', 'A4 . . . . . . . . . . . = . . .'] } },
  },
};
