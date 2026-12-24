import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.SUPA_URL;
  const key = process.env.SUPA_SRK;
  if (!url || !key) throw new Error("Set SUPA_URL and SUPA_SRK");

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
