"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Home, Heart, Play, Clock, BarChart3, Sparkles, Settings, Plus, Search } from "lucide-react";
import { db, ready, Anime, Input, CATS, STATUS, schema } from "@/lib/db";
import type { AnimeMutation } from "@/lib/anime-api";
import { Poster, Hearts, Sheet, Form } from "@/components/ui";

const TABS = [["Home",Home],["Favorites",Heart],["Watching",Play],["Planned",Clock],["Stats",BarChart3],["Taste",Sparkles],["Settings",Settings]] as const;
const avg = (x: Anime[]) => { const r = x.flatMap(a => a.rating ?? []); return r.length ? (r.reduce((s, n) => s + n, 0) / r.length).toFixed(1) : "–"; };
const SORTS: Record<string, (a: Anime, b: Anime) => number> = {
  "Recently added": (a, b) => b.created_at.localeCompare(a.created_at),
  "Oldest added": (a, b) => a.created_at.localeCompare(b.created_at),
  "Highest rated": (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  "Lowest rated": (a, b) => (a.rating ?? 11) - (b.rating ?? 11),
  "A to Z": (a, b) => a.title.localeCompare(b.title), "Z to A": (a, b) => b.title.localeCompare(a.title),
  "Recently completed": (a, b) => (b.completed_date ?? "").localeCompare(a.completed_date ?? ""),
  "Most episodes": (a, b) => (b.episodes_total ?? -1) - (a.episodes_total ?? -1),
  "Least episodes": (a, b) => (a.episodes_total ?? 1e9) - (b.episodes_total ?? 1e9),
};
const download = (name: string, body: string) => { const l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([body])); l.download = name; l.click(); URL.revokeObjectURL(l.href); };

export default function App() {
  const [all, setAll] = useState<Anime[]>([]), [matched, setMatched] = useState<string[] | null>(null);
  const [tab, setTab] = useState("Home"), [cats, setCats] = useState<string[]>([]), [mode, setMode] = useState<"all"|"any">("all");
  const [q, setQ] = useState(""), [sort, setSort] = useState("Recently added"), [min, setMin] = useState(0), [status, setStatus] = useState(""), [type, setType] = useState("");
  const [owner, setOwner] = useState(false), [open, setOpen] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null);
  const [msg, setMsg] = useState(""), [slide, setSlide] = useState(0), [limit, setLimit] = useState(30);

  const loadPublic = useCallback(async () => {
    const rows: Anime[] = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await db.from("anime_list").select("*").order("created_at").range(i, i + 999);
      if (error) return setMsg("Could not load: " + error.message);
      rows.push(...(data as Anime[])); if (data.length < 1000) break;
    }
    setAll(rows);
  }, []);
  const load = useCallback(async (asOwner = false) => {
    if (asOwner) {
      try {
        const response = await fetch("/api/anime");
        if (!response.ok) {
          const result = await response.json();
          setMsg(result.error ?? "Could not load your collection");
          if (response.status === 401) {
            setOwner(false);
            setAll([]);
            await loadPublic();
          }
          return;
        }
        setAll(await response.json());
      } catch (error) {
        if (error instanceof TypeError) { setMsg("Could not reach the server"); return; }
        throw error;
      }
      return;
    }
    await loadPublic();
  }, [loadPublic]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const initialize = async () => {
      try {
        const response = await fetch("/api/auth/session");
        if (!response.ok) {
          setMsg("Could not check sign-in status");
          await load();
          return;
        }
        const session = await response.json();
        if (!live) return;
        setOwner(Boolean(session.authenticated));
        await load(Boolean(session.authenticated));
      } catch (error) {
        if (error instanceof TypeError) { setMsg("Could not reach the server"); return; }
        throw error;
      }
    };
    void initialize();
    return () => { live = false; };
  }, [load]);
  // Category matching runs in Postgres: @> for all, && for any
  useEffect(() => {
    if (!cats.length) return setMatched(null);
    if (owner) {
      setMatched(all.filter(a => mode === "all"
        ? cats.every(category => a.categories.includes(category))
        : cats.some(category => a.categories.includes(category))).map(a => a.id));
      return;
    }
    let live = true;
    const base = db.from("anime_list").select("id");
    (mode === "all" ? base.contains("categories", cats) : base.overlaps("categories", cats))
      .then(({ data, error }) => { if (live) error ? setMsg(error.message) : setMatched(data!.map(r => r.id)); });
    return () => { live = false; };
  }, [cats, mode, all, owner]);
  useEffect(() => { const t = setInterval(() => setSlide(s => s + 1), 4500); return () => clearInterval(t); }, []);
  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(""), 4000); return () => clearTimeout(t); } }, [msg]);

  const list = useMemo(() => all.filter(a =>
    (!matched || matched.includes(a.id)) && (tab !== "Favorites" || a.is_favorite) && (tab !== "Watching" || a.status === "watching") && (tab !== "Planned" || a.status === "plan_to_watch") &&
    (!q || (a.title + " " + (a.notes ?? "")).toLowerCase().includes(q.toLowerCase())) && (!min || (a.rating ?? 0) >= min) && (!status || a.status === status) && (!type || a.anime_type === type)
  ).sort(SORTS[sort]), [all, matched, tab, q, min, status, type, sort]);
  const top = useMemo(() => all.filter(a => a.rating !== null).sort((a, b) => (a.personal_rank ?? 1e9) - (b.personal_rank ?? 1e9) || b.rating! - a.rating! || a.title.localeCompare(b.title)).slice(0, 10), [all]);
  const hero = top.slice(0, 5)[slide % Math.max(1, Math.min(5, top.length))];
  const shared = all.some(a => a.is_public);
  const sel = all.find(a => a.id === open);

  async function mutate(operation: AnimeMutation) {
    try {
      const response = await fetch("/api/anime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(operation),
      });
      const result = await response.json();
      if (response.status === 401) {
        setOwner(false);
        setAll([]);
        await load(false);
      }
      return { error: response.ok ? null : { message: result.error ?? "Request failed" } };
    } catch (error) {
      if (error instanceof TypeError) return { error: { message: "Could not reach the server" } };
      throw error;
    }
  }
  async function run(operation: AnimeMutation, ok: string) {
    const { error } = await mutate(operation);
    setMsg(error ? error.message : ok); if (!error) await load(owner); return error?.message ?? null;
  }
  async function save(v: Input) {
    const operation: AnimeMutation = edit === "new"
      ? { operation: "insert", rows: [{ ...v, is_public: shared }] }
      : { operation: "update", id: edit!, values: v };
    const e = await run(operation, "Saved");
    if (!e) setEdit(null); return e;
  }
  const patch = (id: string, v: Partial<Anime>) => run({ operation: "update", id, values: v }, "Updated");
  async function importJson(f: File) {
    try {
      const raw: unknown = JSON.parse(await f.text()); if (!Array.isArray(raw)) throw new Error("File must hold a list");
      const seen = new Set(all.map(a => a.title.toLowerCase())), add: (Input & { is_public: boolean })[] = []; let skip = 0;
      for (const r of raw) { const p = schema.safeParse(r); if (p.success && !seen.has(p.data.title.toLowerCase())) { seen.add(p.data.title.toLowerCase()); add.push({ ...p.data, is_public: shared }); } else skip++; }
      if (add.length) await run({ operation: "insert", rows: add }, `Imported ${add.length}, skipped ${skip}`); else setMsg(`Nothing new. Skipped ${skip}`);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Import failed"); }
  }
  const csv = () => { const keys = Object.keys(all[0] ?? {}) as (keyof Anime)[]; download("anime.csv", [keys.join(","), ...all.map(a => keys.map(k => { let v = String(Array.isArray(a[k]) ? (a[k] as string[]).join("; ") : a[k] ?? ""); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }).join(","))].join("\n")); };

  if (!ready) return <main><div className="panel"><h1>Almost there</h1><p>Add <code>SUPA_URL</code> and <code>SUPA_ANON</code> to <code>.env.local</code> locally or to the Vercel project environment variables, then rebuild or restart the app.</p></div></main>;
  const byCat = CATS.map(c => { const x = list.filter(a => a.categories.includes(c)); return { c, n: x.length, avg: avg(x), rated: x.filter(a => a.rating).length }; });
  const bars = (rows: [string, number, string][]) => { const m = Math.max(1, ...rows.map(r => r[1])); return rows.map(([k, v, t]) => <div className="bar" key={k}><span>{k}</span><i><em style={{ width: `${v / m * 100}%` }} /></i><b>{t}</b></div>); };
  const months = [...new Set(list.flatMap(a => a.completed_date?.slice(0, 7) ?? []))].sort().reverse().slice(0, 12);

  return <>
    <nav>{TABS.map(([n, Icon]) => <button key={n} className={tab === n ? "on" : ""} onClick={() => setTab(n)}><Icon size={20} /><span>{n}</span></button>)}</nav>
    <main>
      <header><h1>Anime Vault</h1><label className="search"><Search size={16} /><input aria-label="Search titles and reviews" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></label></header>
      {tab === "Home" && hero && <section className="hero" key={hero.id} onClick={() => setOpen(hero.id)}>
        <Poster src={hero.image_url} title={hero.title} /><div className="speed" />
        <div className="info"><b>#{slide % Math.min(5, top.length) + 1}</b><h2>{hero.title}</h2><p>{hero.notes}</p><Hearts r={hero.rating} /><button className="cta">Details</button></div>
      </section>}
      {tab !== "Settings" && <div className="filters">
        <div className="chips">{CATS.map(c => <button key={c} className={`chip ${cats.includes(c) ? "on" : ""}`} onClick={() => setCats(cats.includes(c) ? cats.filter(x => x !== c) : [...cats, c])}>{c}</button>)}</div>
        <div className="chips">
          <button className="chip" onClick={() => setMode(mode === "all" ? "any" : "all")}>Match {mode.toUpperCase()}</button>
          <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>{Object.keys(SORTS).map(s => <option key={s}>{s}</option>)}</select>
          <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}><option value="">Any status</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select aria-label="Minimum rating" value={min} onChange={e => setMin(+e.target.value)}><option value={0}>Any rating</option>{[5,6,7,8,9,10].map(n => <option key={n} value={n}>{n}+</option>)}</select>
          <select aria-label="Type" value={type} onChange={e => setType(e.target.value)}><option value="">Any type</option>{["TV","Movie","OVA","ONA","Special"].map(t => <option key={t}>{t}</option>)}</select>
          {(cats.length || q || status || min || type) ? <button className="chip" onClick={() => { setCats([]); setQ(""); setStatus(""); setMin(0); setType(""); }}>Clear filters ({cats.length + [q, status, min, type].filter(Boolean).length})</button> : null}
        </div></div>}

      {["Home","Favorites","Watching","Planned"].includes(tab) && <>
        <div className="grid">{list.slice(0, limit).map((a, i) => <article key={a.id} tabIndex={0} style={{ animationDelay: `${(i % 10) * 50}ms` }} onClick={() => setOpen(a.id)} onKeyDown={e => e.key === "Enter" && setOpen(a.id)}>
          <Poster src={a.image_url} title={a.title} />{a.is_favorite && <Heart className="fav" fill="currentColor" />}
          <h3>{a.title}</h3><Hearts r={a.rating} />
          <small>{STATUS[a.status]} · EP {a.episodes_watched}/{a.episodes_total ?? "??"}</small><small>{a.categories.join(", ")}</small>
        </article>)}</div>
        {!list.length && <p className="panel">Nothing here yet. {owner ? "Tap + to add an anime, or clear your filters." : "Clear your filters, or sign in under Settings."}</p>}
        {list.length > limit && <button className="cta" onClick={() => setLimit(limit + 30)}>Show more</button>}
        {tab === "Home" && top.length > 0 && <section className="panel"><h2>Top 10</h2>{top.map((a, i) => <button className="row" key={a.id} onClick={() => setOpen(a.id)}><b>#{i + 1}</b><span>{a.title}</span><Hearts r={a.rating} /></button>)}</section>}
      </>}
      {tab === "Stats" && <>
        <div className="grid">{([["Total", list.length], ["Average", avg(list)], ...Object.entries(STATUS).map(([k, v]) => [v, list.filter(a => a.status === k).length]), ["Episodes watched", list.reduce((s, a) => s + a.episodes_watched, 0)], ["Episodes left", list.reduce((s, a) => s + (a.episodes_total === null ? 0 : a.episodes_total - a.episodes_watched), 0)]] as [string, string|number][]).map(([k, v]) => <div className="panel" key={k}><h2>{v}</h2><small>{k}</small></div>)}</div>
        <section className="panel"><h2>Ratings</h2>{bars([10,9,8,7,6,5,4,3,2,1].map(n => { const c = list.filter(a => a.rating === n).length; return [String(n), c, String(c)]; }))}</section>
        <section className="panel"><h2>Completed by month</h2>{months.length ? bars(months.map(m => { const c = list.filter(a => a.completed_date?.startsWith(m)).length; return [m, c, String(c)]; })) : <p>Add completion dates to see this.</p>}</section>
      </>}
      {tab === "Taste" && <>
        <section className="panel"><h2>What you rate highest</h2>{byCat.some(x => x.rated >= 2) ? bars(byCat.filter(x => x.rated >= 2).sort((a, b) => +b.avg - +a.avg).map(x => [x.c, +x.avg, x.avg])) : <p>Rate at least 2 anime in one category.</p>}</section>
        <section className="panel"><h2>What you watch most</h2>{bars(byCat.filter(x => x.n).sort((a, b) => b.n - a.n).map(x => [x.c, x.n, String(x.n)]))}</section>
      </>}
      {tab === "Settings" && <section className="panel">
        {!owner ? <form onSubmit={async e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            const response = await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: String(f.get("id")), password: String(f.get("p")) }),
            });
            const result = await response.json();
            if (!response.ok) { setMsg(result.error ?? "Sign-in failed"); return; }
            setOwner(true);
            setMsg("Signed in");
            await load(true);
          } catch (error) {
            if (error instanceof TypeError) { setMsg("Could not reach the server"); return; }
            throw error;
          }
        }}>
          <h2>Owner sign in</h2><input name="id" type="text" autoComplete="username" placeholder="ID" required /><input name="p" type="password" autoComplete="current-password" placeholder="Password" required /><button className="cta">Sign in</button></form>
        : <><h2>Your collection</h2>
          <button className="cta" disabled={!all.length} onClick={() => run({ operation: "set-public", isPublic: !shared }, shared ? "Sharing off" : "Sharing on")}>{shared ? "Stop sharing" : "Share with friends"}</button>
          {shared && <p>Friends can view at this site’s address without signing in.</p>}
          <button className="chip" onClick={() => download("anime.json", JSON.stringify(all, null, 2))}>Export JSON</button><button className="chip" onClick={csv}>Export CSV</button>
          <label>Import JSON<input type="file" accept=".json" onChange={e => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} /></label>
          <button className="chip" onClick={async () => {
            try {
              const response = await fetch("/api/auth/logout", { method: "POST" });
              if (!response.ok) { setMsg("Sign out failed"); return; }
              setOwner(false);
              await load(false);
              setMsg("Signed out");
            } catch (error) {
              if (error instanceof TypeError) { setMsg("Could not reach the server"); return; }
              throw error;
            }
          }}>Sign out</button></>}
      </section>}
    </main>
    {owner && <button className="fab" aria-label="Add anime" onClick={() => setEdit("new")}><Plus /></button>}
    {sel && !edit && <Sheet close={() => setOpen(null)}>
      <div style={{ width: 160, margin: "auto" }}><Poster src={sel.image_url} title={sel.title} /></div>
      <h2>{sel.title}</h2><Hearts r={sel.rating} />
      <div className="wrap">{sel.categories.map(c => <span className="chip" key={c}>{c}</span>)}</div>
      <p>{[STATUS[sel.status], sel.anime_type, sel.studio, sel.release_year].filter(Boolean).join(" · ")}</p>
      <p>Episodes {sel.episodes_watched}/{sel.episodes_total ?? "??"}{sel.episodes_total ? ` (${Math.round(sel.episodes_watched / sel.episodes_total * 100)}%, ${sel.episodes_total - sel.episodes_watched} left)` : ""}</p>
      {sel.episodes_total ? <progress max={sel.episodes_total} value={sel.episodes_watched} /> : null}
      <p>{sel.notes}</p>
      <small>Started {sel.started_date ?? "–"}, completed {sel.completed_date ?? "–"}, added {sel.created_at.slice(0, 10)}</small>
      {owner && <div className="wrap">
        <button className="chip" disabled={!sel.episodes_watched} onClick={() => patch(sel.id, { episodes_watched: sel.episodes_watched - 1 })}>−1 episode</button>
        <button className="chip" disabled={sel.episodes_watched === sel.episodes_total} onClick={() => patch(sel.id, { episodes_watched: sel.episodes_watched + 1 })}>+1 episode</button>
        <button className="chip" onClick={() => patch(sel.id, { is_favorite: !sel.is_favorite })}>{sel.is_favorite ? "Unfavorite" : "Favorite"}</button>
        <button className="chip" onClick={() => setEdit(sel.id)}>Edit details</button>
        <button className="chip" onClick={async () => { if (confirm(`Delete ${sel.title}?`) && !(await run({ operation: "delete", id: sel.id }, "Deleted"))) setOpen(null); }}>Delete</button></div>}
    </Sheet>}
    {edit && owner && <Sheet close={() => setEdit(null)}><Form old={all.find(a => a.id === edit)} titles={all.map(a => a.title.toLowerCase())} save={save} /></Sheet>}
    {msg && <div className="toast" role="status">{msg}</div>}
  </>;
}
