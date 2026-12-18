// The game's front door. A level has to be known before the game's modules load, so a campaign asked for with
// ?campaign=id is fetched here first and kept for this tab; each of its stages is then a page load of its own.
import { cloud } from './cloud.js';

const id = new URLSearchParams(location.search).get('campaign'), SLOT = 'sludge-campaign';
if (id) {
  let have = null; try { have = JSON.parse(sessionStorage.getItem(SLOT)); } catch { /* fetch it again */ }
  if (have?.id !== id) {
    sessionStorage.removeItem(SLOT);
    try { const c = await cloud.get(id); if (c) sessionStorage.setItem(SLOT, JSON.stringify(c)); } catch { /* the game says so on the title screen */ }
  }
}
await import('./main.js');
