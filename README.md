# Anime Vault

## Run
1. Create a Supabase project.
2. On a new database, run `supabase/setup.sql` in the Supabase SQL Editor. Do not rerun it if the table already exists.
3. In Supabase Project Settings → API Keys, copy the Project URL, anon key, and service-role key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service-role key private: do not prefix it with `NEXT_PUBLIC_` or commit it.
4. Owner sign-in is under Settings. Use ID `L` and password `shinigami`; these are checked by the app server, not Supabase Auth.
5. npm install && npm run dev  (Node 20+)
6. Phone on the same Wi-Fi: npm run dev -- -H 0.0.0.0, then open http://YOUR-PC-IP:3000

Sign in under Settings to manage the collection. Owner reads and writes use the private service-role key on the server. Add anime, then "Share with friends" to make it public and read-only.
Use HTTPS when deploying publicly.

## Vercel
Push to GitHub, import in Vercel, add the three environment variables above, deploy.

## Behaviour and limits
- Unrated anime sort last by rating. Personal rank orders the Top 10 first.
- One page with tabs (no separate routes). Posters use plain <img>, so any image URL works.
- Not included: CSV import, release year / episode count / completion date filters, category combination analytics, yearly chart, favorite-specific sort beyond the shared sort menu, lint setup, automated tests.
