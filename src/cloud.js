// Shared campaigns live in a small Convex database (the server side is in convex/). The address below is public, the
// way the address of any website is: nothing in the browser is secret. What keeps the data safe are the rules on the
// server, which check every change. There is no login. The first time you publish, the browser makes a random key and
// keeps it; the server stores only a hash of it next to your campaign, and lets nobody change the campaign without it.
export const CLOUD = (typeof localStorage !== 'undefined' && localStorage.getItem('sludge-cloud')) || 'https://tough-bass-97.eu-west-1.convex.cloud';

async function call(kind, path, args) {
  if (!CLOUD) throw new Error('Sharing is not set up yet');
  const res = await fetch(`${CLOUD}/api/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: `campaigns:${path}`, args, format: 'json' }) });
  const data = await res.json().catch(() => null);
  if (data?.status !== 'success') throw new Error(typeof data?.errorData === 'string' ? data.errorData : 'The campaign server did not answer. Try again in a moment');
  return data.value;
}

const KEY = 'sludge-key';
/** This browser's key, made on first use: 32 random bytes. Whoever has it can change the campaigns made with it. */
export function myKey() {
  let key = localStorage.getItem(KEY);
  if (!key) { key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); localStorage.setItem(KEY, key); }
  return key;
}
export const hasKey = () => !!localStorage.getItem(KEY);
/** Take over a key copied from another browser. False when it does not look like one. */
export function useKey(key) { key = String(key).trim(); if (!/^[A-Za-z0-9_-]{32,64}$/.test(key)) return false; localStorage.setItem(KEY, key); return true; }

export const cloud = {
  list: () => call('query', 'list', {}),
  get: (id) => call('query', 'get', { id }),
  mine: () => (hasKey() ? call('query', 'mine', { key: myKey() }) : Promise.resolve([])),
  publish: (campaign) => call('mutation', 'publish', { key: myKey(), ...campaign }),
  remove: (id) => call('mutation', 'remove', { key: myKey(), id }),
};
