# Sludge Squadron

A vertical shooter in the spirit of Battle Squadron, Hybris and 1942, flown over simulated water. The river starts super blue and gets more polluted the closer you get to the Sludge Mother. Kill her and it runs clean again.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5195 in a browser with WebGPU (current Chrome, Edge or Safari).

## Play

| Key | Does |
| --- | --- |
| Arrows or WASD | Steer |
| Space | Start, shoot |
| B | Big bomb: clears the screen |
| N | Music on or off |
| M | Mute everything |
| H | Hide the bottom bar |

- Shoot down a whole formation, or ground outposts, to get power capsules (formations only count when you shoot them, not when you bomb them). Each one adds cannons and makes the ship bigger, up to five levels.
- You start with two bombs and can hold five. Red pick-ups from pumps and barges give one more, and so does beating a boss. A bomb hurts the boss but does not kill it outright.
- Any hit costs one cannon level. With no extra cannons left it costs a life.
- Trees count as a hit too.
- The boss: take out the six tentacle tips, then shoot the eye while it is open.

## The water

- `simulation.js`: two layers of moving waves, plus a 512 x 512 ripple simulation that follows the camera. Its channels hold height, speed, foam and oil, so wakes, splashes and slicks are all real.
- `water.js`: bends the picture of the river bed, absorbs light with depth, then adds sky, sun glitter, foam and the rainbow film on the oil. `taint` (0 to 1) drives the pollution.
- `caustics.js`: sunlight on the river bed, bent by the same waves you see on the surface, so wakes and bomb blasts throw moving light on the stones. Adapted from Sierra Water by Rehan (see `CREDITS.md`).
- `river.js`: the river bed, islands and outpost spots, looping every 400 units.

## The music

Original tunes in `public/music`, saved as real 8-channel `.mod` files, so they open in MilkyTracker or OpenMPT. Browsers only allow sound after a click or key press.

- `music/songs.mjs`: the tunes, written as note patterns. Change something and run `npm run music`.
- `music/instruments.mjs`: the 8-bit instruments. The chip waves come from two CC0 tunes by congusbongus (see `music/cc0/CREDITS.md`). The distorted guitar, growl bass, blade lead, choir, orchestra hit and drums are made in code.
- `src/modplayer.js`: a small replayer that works like the Amiga sound chip: 8-bit samples, no interpolation, channels panned left right right left. The chip itself had four channels; trackers like OctaMED mixed eight.

All models and sound effects are made in code too.
