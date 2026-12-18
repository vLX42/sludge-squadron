// The campaigns page: play what others have published, and chain your own saved levels into a campaign.
// Everything that comes from the server is put on the page as plain text, never as HTML.
import { store } from './level.js';
import { cloud, CLOUD, myKey, useKey } from './cloud.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const say = (text, kind = '') => { $('status').textContent = text; $('status').className = kind; };
const when = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const playUrl = (id) => `./?campaign=${encodeURIComponent(id)}`;
let chain = [], editing = null;          // chain: [{ name, local }] for a level saved here, [{ name, json }] for one that came from the server

function card(c, own) {
  const copy = el('button', { textContent: 'Copy link', onclick: async () => { try { await navigator.clipboard.writeText(new URL(playUrl(c.id), location.href).href); copy.textContent = 'Link copied'; } catch { copy.textContent = 'Could not copy'; } setTimeout(() => { copy.textContent = 'Copy link'; }, 1600); } });
  const row = el('div', { className: 'row' }, el('a', { className: 'btn go', href: playUrl(c.id), textContent: 'Play' }), copy);
  if (own) {
    const del = el('button', { textContent: 'Delete', onclick: async () => {
      if (del.textContent === 'Delete') { del.textContent = 'Really delete?'; setTimeout(() => { del.textContent = 'Delete'; }, 4000); return; }
      try { await cloud.remove(c.id); if (editing === c.id) fresh(); say(`Deleted ${c.name}`, 'ok'); refresh(); } catch (e) { say(e.message, 'bad'); }
    } });
    row.append(el('button', { textContent: 'Change', onclick: () => edit(c.id) }), del);
  }
  return el('article', { className: 'card' }, el('h3', { textContent: c.name }),
    el('p', { className: 'by', textContent: `by ${c.author}, ${c.stages.length} ${c.stages.length === 1 ? 'stage' : 'stages'}, ${when(c.updated)}${own && c.hidden ? ', hidden from the list' : ''}` }),
    ...(c.about ? [el('p', { textContent: c.about })] : []), el('ol', {}, ...c.stages.map((s) => el('li', { textContent: s }))), row);
}
async function refresh() {
  if (!CLOUD) { $('list').replaceChildren(el('p', { className: 'empty', textContent: 'Sharing is not switched on for this copy of the game.' })); $('publish').disabled = true; return; }
  try { const all = await cloud.list(); $('list').replaceChildren(...(all.length ? all.map((c) => card(c)) : [el('p', { className: 'empty', textContent: 'No campaigns yet. Be the first.' })])); }
  catch (e) { $('list').replaceChildren(el('p', { className: 'empty', textContent: e.message })); }
  try { const mine = await cloud.mine(); $('mine').replaceChildren(...(mine.length ? mine.map((c) => card(c, true)) : [el('p', { className: 'empty', textContent: 'Nothing published from this browser yet.' })])); } catch { /* the list above already says what is wrong */ }
}

function draw() {
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= chain.length) return; [chain[i], chain[j]] = [chain[j], chain[i]]; draw(); };
  $('chain').replaceChildren(...chain.map((s, i) => el('li', {}, el('i', { textContent: i + 1 }), el('span', { textContent: s.name }),
    el('button', { textContent: 'Up', disabled: i === 0, onclick: () => move(i, -1) }), el('button', { textContent: 'Down', disabled: i === chain.length - 1, onclick: () => move(i, 1) }),
    el('button', { textContent: 'Remove', onclick: () => { chain.splice(i, 1); draw(); } }))));
  $('chainEmpty').hidden = chain.length > 0;
  const names = store.names();
  $('saved').replaceChildren(...names.map((name) => el('li', {}, el('span', { textContent: name }), el('button', { textContent: 'Add', disabled: chain.length >= 10, onclick: () => { chain.push({ name, local: true }); draw(); } }))));
  $('savedEmpty').hidden = names.length > 0;
  $('publish').textContent = editing ? 'Publish the changes' : 'Publish campaign'; $('fresh').hidden = !editing;
}
function fresh() { editing = null; chain = []; $('cName').value = ''; $('cAbout').value = ''; draw(); }
async function edit(id) {
  try {
    const c = await cloud.get(id); if (!c) throw new Error('That campaign is hidden or gone');
    editing = id; $('cName').value = c.name; $('cAuthor').value = c.author === 'Anonymous' ? '' : c.author; $('cAbout').value = c.about;
    chain = c.levels.map((json, i) => ({ name: c.stages[i], json })); draw(); say(`Changing ${c.name}. Reorder, add or remove stages, then publish.`); $('cName').focus();
  } catch (e) { say(e.message, 'bad'); }
}

$('publish').onclick = async () => {
  const name = $('cName').value.trim(); if (name.length < 3) { say('Give the campaign a name of at least 3 letters', 'bad'); $('cName').focus(); return; }
  if (!chain.length) { say('Add at least one stage', 'bad'); return; }
  const levels = []; for (const s of chain) { const level = s.local ? store.load(s.name) : null; if (s.local && !level) { say(`The saved level ${s.name} is gone. Remove it from the stages`, 'bad'); return; } levels.push(s.local ? JSON.stringify(level) : s.json); }
  $('publish').disabled = true; say('Publishing');
  try {
    localStorage.setItem('sludge-author', $('cAuthor').value.trim());
    const id = await cloud.publish({ ...(editing ? { id: editing } : {}), name, author: $('cAuthor').value, about: $('cAbout').value, levels });
    say(`${editing ? 'Updated' : 'Published'} ${name}. It is in the list now.`, 'ok'); sessionStorage.removeItem('sludge-campaign'); editing = id; chain = chain.map((s, i) => ({ name: s.name, json: levels[i] })); draw(); refresh();
  } catch (e) { say(e.message, 'bad'); }
  $('publish').disabled = false;
};
$('fresh').onclick = () => { fresh(); say(''); };
$('copyKey').onclick = async () => { try { await navigator.clipboard.writeText(myKey()); $('keyNote').textContent = 'Copied. Keep it somewhere safe.'; } catch { $('keyNote').textContent = 'Could not copy from this page.'; } };
$('useKey').onclick = () => { if (useKey($('otherKey').value)) { $('otherKey').value = ''; $('keyNote').textContent = 'This browser now uses that key.'; fresh(); refresh(); } else $('keyNote').textContent = 'That does not look like a key.'; };
$('cAuthor').value = localStorage.getItem('sludge-author') || '';
draw(); refresh();
