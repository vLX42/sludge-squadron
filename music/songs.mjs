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

export const SONGS = {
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
