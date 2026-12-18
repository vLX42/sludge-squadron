// What the shared campaigns look like in the database. A campaign is a named chain of levels; the levels sit in a table
// of their own so that listing campaigns does not have to read every river.
import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  campaigns: defineTable({
    name: v.string(), author: v.string(), about: v.string(),
    owner: v.string(),                 // SHA-256 of the maker's key. The key itself is never stored
    stages: v.array(v.string()),       // the level names, in order
    updated: v.number(),
    hidden: v.boolean(),               // set this in the dashboard to take a campaign off the list
  }).index('by_owner', ['owner']).index('by_hidden_updated', ['hidden', 'updated']),
  levels: defineTable({ campaign: v.id('campaigns'), n: v.number(), json: v.string() }).index('by_campaign', ['campaign', 'n']),
  writes: defineTable({ who: v.string(), day: v.number(), count: v.number() }).index('by_who', ['who', 'day']),   // how often someone has written today
});
