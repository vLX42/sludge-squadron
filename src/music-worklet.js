// Runs the replayer on the audio thread, so a busy frame never makes the music stutter.
import { ModPlayer, parseMod } from './modplayer.js';

registerProcessor('amiga', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.play = null;
    this.port.onmessage = ({ data }) => { this.id = data.id; this.play = data.bytes ? new ModPlayer(parseMod(data.bytes), sampleRate, { loop: data.loop }) : null; };
  }
  process(_, [[L, R]]) {
    if (this.play) { this.play.render(L, R); if (this.play.ended) { this.play = null; this.port.postMessage({ ended: this.id }); } }
    return true;
  }
});
