// The tunes, original for this game. Four bars of sixteen steps per pattern.
// Lead: note names, with an automatic echo and, where `harmony` is set, a second voice on chord notes below it.
// Bass: semitones above the chord root. Drums: K kick, S snare, T/t toms, and H hat, O open hat, C crash on a track of their own.
// Chord layers: arp (x root, X octave up), pad (a whole chord per sample) and hit.
const x = (bar, fill) => [bar, bar, bar, fill ?? bar];
const DRIVE = '0 . 0 12 . 0 12 . 0 . 0 12 . 0 10 12', RUN = '0 . 12 . 0 . 12 . 0 . 12 . 0 0 12 7', HALF = '0 . . . . . 0 . 7 . . . 12 . 7 .', LONG = '0 . . . . . . . . . . . . . . .';
const BEAT = 'K.H.S.H.K.K.S.HH', FILL = 'K.H.S.H.KSTTttSS', BIG = 'K.O.S.O.KKO.S.OH', SLOW = 'K...H...S...H.K.', ROLL = 'K...S.S.SSSSSSSS';
const STAB = 'x..x..X.x..x..X.', EIGHT = 'x.X.x.X.x.X.x.X.', ROLLING = 'x.xXx.xXx.xXx.XX', CHOP = 'x.....x.....x...';
const TICK = 'H.HHO.HHH.HHO.HH', SOFT = 'H...H...H...H.H.', WIDE = '..O...O...O...O.';
const arp = (inst, rhythm, vol) => ({ arp: inst, rhythm, vol }), pads = (kind, rhythm = 'x...............', vol) => ({ pad: kind, rhythm, vol });

export const SONGS = {
  // Stage: A minor, 138 bpm, about 90 seconds before it repeats
  stage: {
    title: 'river run', bpm: 138, loopTo: 1, order: 'I H A1 A2 B1 B2 H D1 D2 C1 C2 B1 B3',
    patterns: {
      I: { chords: 'Am Am F G', bass: RUN, drums: ['C.H.H.H.K.H.H.H.', 'K.H.H.H.K.H.H.H.', 'K.H.S.H.K.H.S.H.', ROLL], chord: [arp('square', STAB), pads('str', undefined, 26)], hats: TICK, rise: true, lead: [] },
      H: { chords: 'Am F G Em', bass: DRIVE, drums: ['C.H.S.H.K.K.S.HH', BEAT, BEAT, FILL], chord: [pads('str', CHOP), arp('square', ROLLING, 24)], hats: TICK, inst: 'square', vol: 34, lead: ['A4 E5 A5 . E5 A5 . E5 G5 . E5 . D5 . E5 .', 'A4 C5 F5 . C5 F5 . C5 E5 . C5 . A4 . C5 .', 'B4 D5 G5 . D5 G5 . D5 F5 . D5 . B4 . D5 .', 'B4 E5 G5 . E5 G5 . E5 A5 . G5 . E5 . D5 .'] },
      A1: { chords: 'Am F G Em', bass: DRIVE, drums: ['C.H.S.H.K.K.S.HH', BEAT, BEAT, FILL], chord: [arp('square', STAB), pads('str', undefined, 28)], hats: TICK, inst: 'buzz', lead: ['A4 . . . . . E5 . . . . . D5 . C5 .', 'C5 . . . . . A4 . . . . . B4 . C5 .', 'D5 . . . . . B4 . . . . . D5 . E5~ .', 'E5 . . . G5 . . . B4 . . . D5 . E5 .'] },
      A2: { chords: 'Am F G Am', bass: DRIVE, drums: x(BEAT, FILL), chord: [arp('square', STAB), pads('str', undefined, 28)], hats: TICK, rise: true, inst: 'buzz', lead: ['A4 . . . . . E5 . . . . . A5 . G5 .', 'F5 . . . . . C5 . . . . . F5 . E5 .', 'D5 . . . . . G5 . . . . . F5 . D5 .', 'E5 . . . . . . . C5 . B4 . A4 . . .'] },
      B1: { chords: 'F G Am Am', bass: DRIVE, drums: ['C.O.S.O.KKO.S.OH', BIG, BIG, FILL], chord: [pads('str', CHOP), arp('square', ROLLING, 24)], hats: WIDE, harmony: 'soft', inst: 'reed', lead: ['A5 . . A5 . . G5 . F5 . . . E5 . F5 .', 'G5 . . G5 . . F5 . D5 . . . D5 . E5 .', 'E5 . . . . . C5 . . . A4 . B4 . C5 .', 'E5 . . . D5 . C5 . A4 . . . E5 . G5 .'] },
      B2: { chords: 'F G E E', bass: DRIVE, drums: [BIG, BIG, BIG, ROLL], chord: [pads('str', CHOP), arp('square', ROLLING, 24)], hats: WIDE, harmony: 'soft', inst: 'reed', lead: ['A5 . . A5 . . G5 . F5 . . . E5 . F5 .', 'G5 . . G5 . . A5 . B5 . . . A5 . G5 .', 'G#5 . . . . . B5 . . . . . E5 . . .', 'E5 . F5 . G#5 . A5 . B5 . A5 . G#5 . E5 .'] },
      B3: { chords: 'F G Am Am', bass: DRIVE, drums: [BIG, BIG, BIG, ROLL], chord: [pads('str', CHOP), arp('square', ROLLING, 24)], hats: WIDE, harmony: 'soft', inst: 'reed', lead: ['A5 . . A5 . . G5 . F5 . . . E5 . F5 .', 'G5 . . G5 . . A5 . B5 . . . A5 . G5 .', 'A5 . . . . . . . E5 . . . C5 . E5 .', 'A4 . . . . . . . . . . . . . . .'] },
      D1: { chords: 'Am F G E', bass: RUN, drums: ['C.H.S.H.K.K.S.HH', BEAT, BEAT, FILL], chord: [pads('str', CHOP), arp('tri', EIGHT, 26)], hats: TICK, inst: 'square', vol: 40, lead: ['A4 C5 E5 A5 E5 C5 A4 C5 E5 A5 G5 E5 D5 C5 B4 C5', 'A4 C5 F5 A5 F5 C5 A4 C5 F5 G5 F5 E5 D5 C5 D5 E5', 'B4 D5 G5 B5 G5 D5 B4 D5 G5 A5 G5 F5 E5 D5 E5 F5', 'E5 . G#5 . B5 . G#5 . E5 F5 E5 D5 B4 . G#4 .'] },
      D2: { chords: 'Am F Dm E', bass: RUN, drums: x(BEAT, FILL), chord: [arp('square', STAB), pads('str', CHOP)], hats: TICK, harmony: 'soft', inst: 'buzz', lead: ['A5 . . G5 A5 . E5 . C5 . C5 D5 E5 . G5 .', 'F5 . . E5 F5 . C5 . A4 . A4 B4 C5 . E5 .', 'D5 . . E5 F5 . A5 . F5 . F5 E5 D5 . F5 .', 'E5 . . F5 E5 . D5 . B4 . D5 . E5 . G#5 .'] },
      C1: { chords: 'Dm Am Bb C', bass: HALF, drums: ['C...H...S...H.K.', SLOW, SLOW, SLOW], chord: [pads('ah'), arp('tri', EIGHT, 24)], hats: SOFT, inst: 'bell', lead: ['A5 . . . . . F5 . . . . . D5 . . .', 'E5 . . . . . C5 . . . . . A4 . . .', 'D5 . . . . . F5 . . . . . A#5 . . .', 'G5 . . . . . . . E5 . . . C5 . . .'] },
      C2: { chords: 'Dm F Bb E', bass: HALF, drums: [SLOW, SLOW, SLOW, ROLL], chord: [pads('ah'), arp('tri', EIGHT, 28)], hats: SOFT, rise: true, inst: 'bell', lead: ['F5 . . . . . A5 . . . . . F5 . E5 .', 'C5 . . . . . F5 . . . . . A5 . . .', 'A#5 . . . A5 . . . F5 . . . D5 . . .', 'E5 . . . G#5 . . . B5 . . . . . . .'] },
    },
  },
  // Title: D minor, slow and heroic
  title: {
    title: 'sludge squadron', bpm: 112, loopTo: 1, order: 'I T1 T2 T3 T4 I2 T1 T3 T4',
    patterns: {
      I: { chords: 'Dm Bb F C', bass: LONG, drums: ['C...............', '................', '........H...H...', ROLL], chord: [pads('ah')], rise: true, inst: 'bell', lead: ['D5 . A5 . F5 . A5 . D5 . A5 . F5 . A5 .', 'D5 . A#5 . F5 . A#5 . D5 . A#5 . F5 . A#5 .', 'C5 . A5 . F5 . A5 . C5 . A5 . F5 . A5 .', 'C5 . G5 . E5 . G5 . C5 . G5 . E5 . G5 .'] },
      I2: { chords: 'Gm Dm Bb A', bass: HALF, drums: ['C...H...S...H...', SLOW, SLOW, ROLL], chord: [pads('ah'), arp('tri', EIGHT, 24)], hats: SOFT, rise: true, inst: 'bell', lead: ['D5 . A#5 . G5 . A#5 . D5 . A#5 . G5 . A#5 .', 'D5 . A5 . F5 . A5 . D5 . A5 . F5 . A5 .', 'D5 . A#5 . F5 . A#5 . D5 . A#5 . F5 . A#5 .', 'C#5 . A5 . E5 . A5 . C#5 . A5 . E5 . A5 .'] },
      T1: { chords: 'Dm Bb F C', bass: HALF, drums: ['C.H.S.H.K.K.S.H.', 'K.H.S.H.K.K.S.H.', 'K.H.S.H.K.K.S.H.', FILL], chord: [pads('str'), arp('square', STAB, 22)], hats: TICK, inst: 'soft', lead: ['D5 . . . . . A4 . D5 . E5 . F5 . . .', 'D5 . . . . . F5 . . . . . E5 . D5 .', 'C5 . . . . . A4 . C5 . D5 . F5 . . .', 'E5 . . . . . G5 . . . . . F5 . E5 .'] },
      T2: { chords: 'Dm Bb F C', bass: HALF, drums: x('K.H.S.H.K.K.S.H.', FILL), chord: [pads('str'), arp('square', STAB, 22)], hats: TICK, harmony: 'tri', inst: 'soft', lead: ['F5 . . . . . D5 . F5 . G5 . A5 . . .', 'A#5 . . . . . F5 . . . . . G5 . F5 .', 'A5 . . . . . F5 . C5 . F5 . A5 . . .', 'G5 . . . . . E5 . . . . . C5 . E5 .'] },
      T3: { chords: 'Gm Dm Bb A', bass: RUN, drums: ['C.O.S.O.K.K.S.O.', 'K.O.S.O.K.K.S.O.', 'K.O.S.O.K.K.S.O.', FILL], chord: [arp('square', EIGHT, 24), pads('ah')], hats: WIDE, harmony: 'soft', inst: 'reed', lead: ['D5 . . . G5 . . . A#5 . . . A5 . G5 .', 'A5 . . . . . F5 . . . D5 . E5 . F5 .', 'D5 . . . F5 . . . A#5 . . . A5 . F5 .', 'E5 . . . . . . . C#5 . . . A4 . . .'] },
      T4: { chords: 'Gm Dm A Dm', bass: RUN, drums: x('K.O.S.O.K.K.S.O.', ROLL), chord: [arp('square', EIGHT, 24), pads('ah')], hats: WIDE, harmony: 'soft', rise: true, inst: 'reed', lead: ['A#5 . . . A5 . G5 . D5 . . . G5 . . .', 'A5 . . . G5 . F5 . D5 . . . F5 . . .', 'E5 . . . G5 . . . A5 . . . G5 . E5 .', 'D5 . . . . . . . . . . . . . . .'] },
    },
  },
  // Boss: E phrygian, fast and nasty
  boss: {
    title: 'sludge mother', bpm: 164, loopTo: 1, order: 'R1 R2 M1 M2 R2 N1 M1 M2 N1 N2',
    patterns: {
      R1: { chords: 'Em Em F Em', bass: '0 0 . 0 1 . 0 . 0 0 . 0 3 . 1 .', bassInst: 'dub', drums: ['C...K...K...K...', 'K...K...K...K...', 'K.H.K.H.K.H.K.H.', ROLL], chord: [{ hit: 'hit', rhythm: 'x...............' }, pads('ah', undefined, 24)], hats: SOFT, rise: true, lead: [] },
      R2: { chords: 'Em Em F Em', bass: '0 0 . 0 1 . 0 . 0 0 . 0 3 . 1 .', bassInst: 'dub', drums: ['C.H.S.H.K.K.S.H.', 'K.H.S.H.K.K.S.H.', 'K.H.S.H.K.K.S.H.', FILL], chord: [{ hit: 'hit', rhythm: 'x..x..x.........' }, pads('ah', undefined, 28)], hats: TICK, inst: 'square', vol: 34, lead: ['E5 . B4 . E5 . F5 . E5 . B4 . G4 . B4 .', 'E5 . B4 . E5 . G5 . F5 . E5 . B4 . G4 .', 'F5 . C5 . F5 . A5 . F5 . C5 . A4 . C5 .', 'E5 . B4 . E5 . F5 . G5 . F5 . E5 . B4 .'] },
      M1: { chords: 'Em C F B', bass: RUN, bassInst: 'dub', drums: ['C.H.S.H.K.K.S.H.', BEAT, BEAT, FILL], chord: [pads('str', CHOP), arp('square', ROLLING, 24)], hats: TICK, harmony: 'soft', inst: 'buzz', lead: ['E5 . . . . . F5 . E5 . . . B4 . . .', 'C5 . . . . . E5 . G5 . . . E5 . . .', 'F5 . . . . . A5 . G5 . F5 . C5 . . .', 'D#5 . . . F#5 . . . B5 . . . A5 . F#5 .'] },
      M2: { chords: 'Em C Am B', bass: RUN, bassInst: 'dub', drums: x(BEAT, ROLL), chord: [pads('str', CHOP), arp('square', ROLLING, 24)], hats: TICK, harmony: 'soft', inst: 'buzz', lead: ['G5 . . . . . F5 . E5 . . . G5 . . .', 'G5 . . . E5 . . . C5 . . . E5 . . .', 'A5 . . . G5 . . . E5 . . . C5 . . .', 'B4 . D#5 . F#5 . D#5 . B5 . A5 . F#5 . D#5 .'] },
      N1: { chords: 'Em B Em F', bass: DRIVE, bassInst: 'dub', drums: ['C.O.S.O.KKO.S.OH', BIG, BIG, FILL], chord: [pads('ah', 'x.......x.......'), arp('square', STAB)], hats: WIDE, inst: 'square', vol: 40, lead: ['E5 G5 B5 G5 E5 G5 B5 G5 E5 G5 B5 G5 F5 E5 D5 B4', 'D#5 F#5 A5 F#5 D#5 F#5 A5 F#5 D#5 F#5 A5 F#5 A5 F#5 D#5 C5', 'E5 G5 B5 G5 E5 G5 B5 G5 B5 A5 G5 F5 E5 F5 G5 E5', 'F5 A5 F5 C5 F5 A5 F5 C5 A5 G5 F5 E5 F5 E5 C5 A4'] },
      N2: { chords: 'Am Em F B', bass: DRIVE, bassInst: 'dub', drums: [BIG, BIG, BIG, ROLL], chord: [pads('ah', 'x.......x.......'), arp('square', ROLLING, 24)], hats: WIDE, harmony: 'buzz', inst: 'reed', lead: ['A5 . . . . . G5 . E5 . . . C5 . . .', 'B4 . . . . . E5 . G5 . . . B5 . . .', 'A5 . . . F5 . . . C5 . . . F5 . . .', 'F#5 . . . . . . . B5 . . . D#5 . . .'] },
    },
  },
  // Short ones that do not repeat
  victory: {
    title: 'river clean', bpm: 150, order: 'V',
    patterns: { V: { chords: 'G C D G', bass: ['0 . 0 0 12 . 0 . 0 . 12 . 0 . 12 .', '0 . 0 0 12 . 0 . 0 . 12 . 0 . 12 .', '0 . 0 0 12 . 0 . 0 . 12 . 0 . 12 .', LONG], drums: ['C.HHS.H.K.H.S.H.', 'K.HHS.H.K.H.S.H.', 'K.HHS.H.K.STTttS', 'C...............'], chord: [pads('str'), arp('square', STAB, 24)], harmony: 'soft', inst: 'reed', lead: ['D5 . D5 D5 G5 . . . . . D5 . G5 . . .', 'E5 . E5 E5 G5 . . . . . E5 . G5 . . .', 'A5 . . . F#5 . . . A5 . . . A5 . B5 .', 'G5 . . . . . . . . . . . = . . .'] } },
  },
  gameover: {
    title: 'shot down', bpm: 96, order: 'G',
    patterns: { G: { chords: 'Am F E Am', bass: LONG, drums: ['C...............', '................', '............K.K.', 'C...............'], chord: [pads('ah'), arp('tri', EIGHT, 18)], harmony: 'tri', inst: 'soft', lead: ['E5 . . . D5 . . . C5 . . . B4 . . .', 'A4 . . . . . . . C5 . . . . . . .', 'B4 . . . A4 . . . G#4 . . . B4 . . .', 'A4 . . . . . . . . . . . = . . .'] } },
  },
};
