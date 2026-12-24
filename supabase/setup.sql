-- Run once in the Supabase SQL Editor.
create table public.anime_list (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title))>0),
 rating int check (rating between 1 and 10),
 categories text[] not null default '{}',
 image_url text, notes text,
 status text not null default 'plan_to_watch' check (status in ('watching','completed','plan_to_watch','on_hold','dropped')),
 episodes_total int check (episodes_total>=0),
 episodes_watched int not null default 0 check (episodes_watched>=0),
 anime_type text check (anime_type in ('TV','Movie','OVA','ONA','Special')),
 release_year int, studio text,
 is_favorite boolean not null default false,
 personal_rank int check (personal_rank>0),
 started_date date, completed_date date,
 is_public boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (episodes_total is null or episodes_watched<=episodes_total)
);
create index on public.anime_list using gin (categories);
create index on public.anime_list (rating desc);
create index on public.anime_list (created_at desc);

create function public.touch() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger touch before update on public.anime_list for each row execute function public.touch();

alter table public.anime_list enable row level security;
create policy read on public.anime_list for select using (is_public);
