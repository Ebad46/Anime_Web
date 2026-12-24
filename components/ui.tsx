"use client";
import { useState } from "react";
import { Heart, X } from "lucide-react";
import { Anime, Input, blank, schema, CATS, STATUS, TYPES } from "@/lib/db";

export function Poster({ src, title }: { src: string | null; title: string }) {
  const [bad, setBad] = useState("");
  return src && bad !== src
    ? <img className="poster" src={src} alt={title} loading="lazy" onError={() => setBad(src)} />
    : <div className="poster fallback" aria-label={title}>{title.slice(0, 2) || "?"}</div>;
}
export const Hearts = ({ r }: { r: number | null }) => r === null ? <small>Unrated</small> :
  <span className={`hearts ${r >= 9 ? "hi" : r >= 6 ? "mid" : "lo"}`}>
    {[1,2,3,4,5].map(i => <Heart key={i} size={13} fill={i <= Math.round(r / 2) ? "currentColor" : "none"} />)} <b>{r}/10</b>
  </span>;

export function Sheet({ children, close }: { children: React.ReactNode; close: () => void }) {
  return <div className="veil" onClick={close} onKeyDown={e => e.key === "Escape" && close()}>
    <div className="sheet" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
      <button autoFocus className="x" onClick={close} aria-label="Close"><X /></button>{children}
    </div></div>;
}

export function Form({ old, titles, save }: { old?: Anime; titles: string[]; save: (a: Input) => Promise<string | null> }) {
  const [a, set] = useState<Input>(old ?? blank);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const up = (p: Partial<Input>) => set({ ...a, ...p });
  const field = (label: string, k: keyof Input, type = "text") =>
    <label>{label}<input type={type} value={String(a[k] ?? "")} onChange={e => up({ [k]: e.target.value === "" ? (k === "title" ? "" : k === "episodes_watched" ? 0 : null) : type === "number" ? Number(e.target.value) : e.target.value })} /></label>;
  const dupe = a.title.trim() && a.title.toLowerCase() !== old?.title.toLowerCase() && titles.includes(a.title.trim().toLowerCase());
  return <form onSubmit={async e => {
    e.preventDefault();
    const full = a.status === "completed" && a.episodes_total !== null ? { ...a, episodes_watched: a.episodes_total } : a;
    const p = schema.safeParse(full);
    if (!p.success) return setErr(p.error.issues[0].message);
    setBusy(true); setErr((await save(p.data)) ?? ""); setBusy(false);
  }}>
    <h2>{old ? "Edit anime" : "Add anime"}</h2>
    {field("Title", "title")}{dupe && <p className="err">This title is already in your list.</p>}
    {field("Poster URL", "image_url", "url")}{a.image_url && <div style={{ width: 90 }}><Poster src={a.image_url} title={a.title} /></div>}
    <label>Status<select value={a.status} onChange={e => up({ status: e.target.value as Input["status"] })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <div className="rate">{[1,2,3,4,5,6,7,8,9,10].map(n => <button type="button" key={n} className={a.rating === n ? "on" : ""} onClick={() => up({ rating: a.rating === n ? null : n })}>{n}</button>)}</div>
    <button type="button" className={`chip ${a.is_favorite ? "on" : ""}`} aria-pressed={a.is_favorite} onClick={() => up({ is_favorite: !a.is_favorite })}>Favorite</button>
    <div className="wrap">{CATS.map(c => <button type="button" key={c} className={`chip ${a.categories.includes(c) ? "on" : ""}`} onClick={() => up({ categories: a.categories.includes(c) ? a.categories.filter(x => x !== c) : [...a.categories, c] })}>{c}</button>)}</div>
    <div className="two">{field("Episodes watched", "episodes_watched", "number")}{field("Total episodes", "episodes_total", "number")}{field("Release year", "release_year", "number")}{field("Studio", "studio")}
      {field("Started", "started_date", "date")}{field("Completed", "completed_date", "date")}{field("Personal rank", "personal_rank", "number")}
      <label>Type<select value={a.anime_type ?? ""} onChange={e => up({ anime_type: (e.target.value || null) as Input["anime_type"] })}><option value="">Not set</option>{TYPES.map(t => <option key={t}>{t}</option>)}</select></label></div>
    <label>Review<textarea rows={3} value={a.notes ?? ""} onChange={e => up({ notes: e.target.value || null })} /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="cta" disabled={busy}>{busy ? "Saving…" : "Save anime"}</button>
  </form>;
}
