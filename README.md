<p align="center"><img src="public/logo.webp" width="520" alt="Sludge Squadron"></p>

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
| J | Next tune |
| Q | Effects: auto, high, medium, low |
| C | Campaigns, from the title screen |
| M | Mute everything |
| H | Hide the bottom bar |

- Shoot down a whole formation, or ground outposts, to get power capsules (formations only count when you shoot them, not when you bomb them). Each one adds cannons and makes the ship bigger, up to five levels.
- You start with two bombs and can hold five. Red pick-ups from pumps and barges give one more, and so does beating a boss. A bomb hurts the boss but does not kill it outright.
- Any hit costs one cannon level. With no extra cannons left it costs a life.
- Only the glowing core in the middle of the ship can be hit, and it stays the same size however big the ship gets. The ship moves at one speed in every direction and stops the moment you let go.
- A bomb dropped in the instant you are hit still saves you. Losing a ship clears every shot on screen.
- Trees count as a hit too.
- Each stage is the same every time, so it can be learned. Enemy shots are pink and come in set shapes: flyers fire short rows at you, turrets rows of three, rafts rings that block space, barges three-way fans. Nothing fires from off screen, from behind you, or point blank from the ground.
- Quick kills build a chain that multiplies points, up to x8. Being hit resets it, bomb kills do not count. Extra ship at 40,000 points and then every 80,000.
- After the boss you get a report with up to three medals: 70% destroyed, 90% destroyed, no ship lost. Bombs you saved pay a bonus.
- The boss: take out the six tentacle tips, then shoot the eye while it is open. She burns more the more she is hurt, and near the end smoke drifts over the eye.

## Level editor

Press L on the title screen, or open http://localhost:5195/editor.html.

- **River**: drag near a bank and it follows the pointer (Shift smooths), drag out islands, lay bridges, place cannons, pumps and the six kinds of waves. The map is drawn with the game's own terrain code, so what you see is what you fly. Roughness 0% makes the shore exactly the line you drew.
- **End monster**: pick one of five (four slime monsters and the Dredger Crab, a machine on eight legs that throws small crabs after you), then change its body, hits, arms, spikes, size, colours, fire and smoke. Attacks are built from eight kinds (arm shots, eye ring, sprinkler, wiper, wall with a gap, spokes, shotgun, crab drones), each with one way through that can be learned. They can run together or in turns, and change when her health drops below a mark. The real fight runs beside the sliders and changes as you move them.
- **Test flight** flies the level from the start, **Fly from here** from where the map is. Levels are saved in the browser and can be downloaded as a small JSON file. `?level=name` plays a saved one in the full game.

`src/level.js` is the level format, the built-in level and the monsters. `src/crab.js` is the robot crab. `src/terrain.js` turns a level into ground, for the game and the editor alike.

## The water

- `simulation.js`: two layers of moving waves, plus a 512 x 512 ripple simulation that follows the camera. Its channels hold height, speed, foam and oil, so wakes, splashes and slicks are all real.
- `water.js`: bends the picture of the river bed, absorbs light with depth, then adds sky, sun glitter, foam and the rainbow film on the oil. `taint` (0 to 1) drives the pollution.
- `caustics.js`: sunlight on the river bed, bent by the same waves you see on the surface, so wakes and bomb blasts throw moving light on the stones. Adapted from Sierra Water by Rehan (see `CREDITS.md`).
- `models.js` and `models/build.py`: ships, guns, boats and pick-ups are modelled in Blender by a script (`npm run models`), which writes `src/assets/models.glb` and `models/sludge.blend`. Each model is one mesh with its paint, baked crease shadow, roughness, metalness and glow stored per corner, so it draws in one call.
- `wear.js`: rust, chipped paint, scuffs and a shallow bump for enemy hardware, the bases and the robot crab, all from the one noise texture. Your own ship stays clean.
- `river.js`: the height field of the level being played. The world loops once per level, and the boss lake sits where it closes.

## The site

`site/` is the homepage. `npm run site` builds the game into `out/play` and lays the homepage over it; `.github/workflows/build.yml` does the same on every push to `main` and publishes it with GitHub Pages. The screenshots in `site/img` and the clip are taken from the running game. `site/jukebox.js` is the music player on the homepage: it plays the `.mod` files with the game's own `src/modplayer.js`, which the site build copies next to it.

## Campaigns

A campaign is a chain of levels with a name. On the campaigns page (C on the title screen, or the button in the editor) you pick levels you saved in the editor, put them in order and publish. Everyone can then play it from the list or from its link, `?campaign=<id>`. Clearing a stage loads the next one with score, ships, bombs and cannons carried along; after the last stage it starts over one round harder.

The campaigns are stored in a small [Convex](https://convex.dev) database. The game is a static site, so nothing in the browser is secret, and the rules live on the server in `convex/campaigns.js`:

- **No login.** The browser makes a random key the first time you publish and keeps it. The server stores only a SHA-256 hash of it next to the campaign, and changing or deleting a campaign needs the key it was made with. The campaigns page can copy the key and take one over from another browser.
- **Nothing is trusted.** Names are cut and cleaned, every level goes through the game's own `tidy()` on the server and again in the game when it loads, and the pages put server text on screen as plain text.
- **Limits.** 10 levels a campaign, 40 kB a level, 12 campaigns and 40 changes a day per key, 500 changes a day for everyone together.
- **Moderation.** Set `hidden` on a campaign in the Convex dashboard, or delete the row.

`src/cloud.js` has the address of the database (public, like any web address) and the few calls the game makes. To run your own: `npx convex dev` makes a project, `npx convex deploy` puts the functions on it, and its address goes in `src/cloud.js`. With the repository secret `CONVEX_DEPLOY_KEY` set, the build workflow deploys the functions on every push to main.

## Christmas

From 1 December to 6 January the logo wears a Santa hat and snow, in the game, the editor and on the homepage. `?xmas` shows it any day and `?xmas=0` hides it. `design/xmas-logo.html` makes `public/logo-xmas.webp` from the normal logo: it finds every edge that faces up and lets snow settle there. Open it with the dev server running, save the canvas as a PNG and run `cwebp -q 88 -alpha_q 95` on it.

## Slower machines

The game watches how long one frame's work takes, up to the moment the graphics card is done with it, and steps the effects down when that no longer fits in a 60th of a second: High (full resolution, 2048 shadows, bloom), Medium (fewer pixels, 1024 shadows), Low (fewer pixels still, no shadows, no bloom). A phone starts on Medium and a software renderer on Low. Q picks a level by hand and remembers it; `?quality=low` sets it for one visit. The level shows next to the frame rate.

## The music

Original tunes in `public/music`, saved as real 8-channel `.mod` files, so they open in MilkyTracker or OpenMPT. Browsers only allow sound after a click or key press.

Two metal tunes (River Raid, Sludge Mother) and four rave and breakbeat ones: Toxic Rave (amen break, hoover, chord stabs), Outfall Riot (guitar riff over breaks, squealing 303), Bomb the Barge (hip house with orchestra hits and slap bass) and Acid Drain (four on the floor, two 303s, the long one at 2:40). The tunes run about two minutes before they come round. Each time through the river has its own tune and each monster brings one; both are picked in the level editor. J steps through all of them while you play.

- `music/songs.mjs`: the tunes, written as note patterns. Change something and run `npm run music`. Bass and acid lines take `12!` for an accent and `7~` for a slide.
- `music/instruments.mjs`: the 8-bit instruments. The chip waves come from two CC0 tunes by congusbongus (see `music/cc0/CREDITS.md`). The distorted guitar, growl bass, the leads (a pulse lead, a lead guitar, synth brass), choir, orchestra hit and drums are made in code.
- `src/modplayer.js`: a small replayer that works like the Amiga sound chip: 8-bit samples, no interpolation, channels panned left right right left. The chip itself had four channels; trackers like OctaMED mixed eight.

All models and sound effects are made in code too.
