// Shared campaigns. There is no login: the browser makes a random key once and sends it with every change. Only its
// hash is kept here, so a campaign can be changed or deleted by whoever holds the key it was made with, and by nobody
// else. Everything a browser sends is treated as hostile: text is cut and cleaned, every level goes through the game's
// own tidy(), and there are limits per key and for everybody together so the free tier cannot be filled by a script.
import { mutation, query } from './_generated/server';
import { v, ConvexError } from 'convex/values';
import { tidy } from '../src/level.js';

const MAX_LEVELS = 10, MAX_LEVEL_BYTES = 40000, MAX_MINE = 12, WRITES_A_DAY = 40, ALL_WRITES_A_DAY = 500, SHOWN = 60;
const no = (message) => { throw new ConvexError(message); };
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const card = (c) => ({ id: c._id, name: c.name, author: c.author, about: c.about, stages: c.stages, updated: c.updated });

async function ownerOf(key) {
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(key)) no('That key is not valid');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sludge-squadron:${key}`));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Count one write for today, and refuse when there have been too many. */
async function count(ctx, who, max, message) {
  const day = Math.floor(Date.now() / 86400000), rows = await ctx.db.query('writes').withIndex('by_who', (q) => q.eq('who', who)).take(8);
  const today = rows.find((r) => r.day === day); for (const r of rows) if (r.day !== day) await ctx.db.delete(r._id);
  if (today && today.count >= max) no(message);
  if (today) await ctx.db.patch(today._id, { count: today.count + 1 }); else await ctx.db.insert('writes', { who, day, count: 1 });
}
const spend = async (ctx, owner) => { await count(ctx, '*', ALL_WRITES_A_DAY, 'Too many campaigns were published today. Try again tomorrow'); await count(ctx, owner, WRITES_A_DAY, 'You have published a lot today. Try again tomorrow'); };
const wipe = async (ctx, id) => { for (const row of await ctx.db.query('levels').withIndex('by_campaign', (q) => q.eq('campaign', id)).take(MAX_LEVELS + 5)) await ctx.db.delete(row._id); };

/** Publish a new campaign, or with an id replace one of your own. Gives back its id. */
export const publish = mutation({
  args: { key: v.string(), id: v.optional(v.string()), name: v.string(), author: v.string(), about: v.string(), levels: v.array(v.string()) },
  handler: async (ctx, a) => {
    const owner = await ownerOf(a.key), name = clean(a.name, 40), author = clean(a.author, 24) || 'Anonymous', about = clean(a.about, 200);
    if (name.length < 3) no('Give the campaign a name of at least 3 letters');
    if (a.levels.length < 1 || a.levels.length > MAX_LEVELS) no(`A campaign has 1 to ${MAX_LEVELS} levels`);
    const levels = a.levels.map((text, i) => {
      if (text.length > MAX_LEVEL_BYTES) no(`Level ${i + 1} is too big`);
      let level; try { const raw = JSON.parse(text); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw 0; level = tidy(raw); level.name = clean(level.name, 40) || 'River'; level.boss.name = clean(level.boss.name, 30) || 'Monster'; } catch { no(`Level ${i + 1} is not a level`); }
      const json = JSON.stringify(level); if (json.includes('null') || json.length > MAX_LEVEL_BYTES) no(`Level ${i + 1} is not a level`);
      return { name: level.name, json };
    });
    await spend(ctx, owner);
    const doc = { name, author, about, owner, stages: levels.map((l) => l.name), updated: Date.now() };
    let id = a.id ? ctx.db.normalizeId('campaigns', a.id) : null;
    if (a.id) {
      const old = id && await ctx.db.get(id); if (!old || old.owner !== owner) no('That campaign is not yours to change');
      await wipe(ctx, id); await ctx.db.patch(id, doc);
    } else {
      if ((await ctx.db.query('campaigns').withIndex('by_owner', (q) => q.eq('owner', owner)).take(MAX_MINE)).length >= MAX_MINE) no(`You can have ${MAX_MINE} campaigns. Delete one first`);
      id = await ctx.db.insert('campaigns', { ...doc, hidden: false });
    }
    for (const [n, l] of levels.entries()) await ctx.db.insert('levels', { campaign: id, n, json: l.json });
    return id;
  },
});

/** Delete one of your own campaigns. */
export const remove = mutation({
  args: { key: v.string(), id: v.string() },
  handler: async (ctx, a) => {
    const owner = await ownerOf(a.key), id = ctx.db.normalizeId('campaigns', a.id), old = id && await ctx.db.get(id);
    if (!old || old.owner !== owner) no('That campaign is not yours to delete');
    await wipe(ctx, id); await ctx.db.delete(id); return true;                 // deleting is always allowed, also on a day the limits are used up
  },
});

/** The newest campaigns, without their levels and without anything about who owns them. */
export const list = query({ args: {}, handler: async (ctx) => (await ctx.db.query('campaigns').withIndex('by_hidden_updated', (q) => q.eq('hidden', false)).order('desc').take(SHOWN)).map(card) });

/** The campaigns made with this key. */
export const mine = query({ args: { key: v.string() }, handler: async (ctx, a) => { const owner = await ownerOf(a.key); return (await ctx.db.query('campaigns').withIndex('by_owner', (q) => q.eq('owner', owner)).take(MAX_MINE)).map((c) => ({ ...card(c), hidden: c.hidden })); } });

/** One campaign with its levels, ready to play. Null when it is gone or hidden. */
export const get = query({
  args: { id: v.string() },
  handler: async (ctx, a) => {
    const id = ctx.db.normalizeId('campaigns', a.id), c = id && await ctx.db.get(id); if (!c || c.hidden) return null;
    const rows = await ctx.db.query('levels').withIndex('by_campaign', (q) => q.eq('campaign', id)).take(MAX_LEVELS + 5);
    return { ...card(c), levels: rows.sort((p, q) => p.n - q.n).map((r) => r.json) };
  },
});
