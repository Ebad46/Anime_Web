import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const ready = Boolean(url && key);
export const db = createClient(url || "http://localhost", key || "missing");
export const CATS = ["Dark","Intellectual","Mind Game","Fantasy","Trauma","Adult","Shonen","Wars","Funny","Romance","Horror","Fiction","Sci-Fi"];
export const STATUS = { watching:"Watching", completed:"Completed", plan_to_watch:"Plan to Watch", on_hold:"On Hold", dropped:"Dropped" } as const;
export const TYPES = ["TV","Movie","OVA","ONA","Special"] as const;
const int = z.number().int().min(0).nullable();
const text = z.string().nullable().default(null);
const inputSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  rating: z.number().int().min(1).max(10).nullable(),
  categories: z.array(z.string()).min(1, "Pick at least one category"),
  image_url: z.string().url("Poster must be a full URL").nullable(),
  notes: text,
  status: z.enum(["watching","completed","plan_to_watch","on_hold","dropped"]),
  episodes_total: int, episodes_watched: z.number().int().min(0),
  anime_type: z.enum(TYPES).nullable(), release_year: int, studio: text,
  is_favorite: z.boolean(), personal_rank: z.number().int().positive().nullable(),
  started_date: text, completed_date: text,
});
export const schema = inputSchema.refine(a => a.episodes_total === null || a.episodes_watched <= a.episodes_total, "Watched episodes exceed the total")
  .refine(a => a.status === "plan_to_watch" || a.status === "watching" || a.rating !== null, "Add a rating");
export const ownerInsertSchema = schema.and(z.object({ is_public: z.boolean() }));
export const ownerUpdateSchema = inputSchema.partial().strict();
export type Input = z.infer<typeof schema>;
export type Anime = Input & { id: string; is_public: boolean; created_at: string };
export const blank: Input = { title:"", rating:null, categories:[], image_url:null, notes:null, status:"plan_to_watch", episodes_total:null, episodes_watched:0, anime_type:null, release_year:null, studio:null, is_favorite:false, personal_rank:null, started_date:null, completed_date:null };
