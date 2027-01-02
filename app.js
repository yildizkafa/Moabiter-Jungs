"use strict";
/* Allesterwinski – tägliches Rätsel aus Karte und Reihenfolgen. Ablauf: start -> (raten -> auflösen) x 4 -> Wünsche -> Ergebnis */
(() => {
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const fmt = n => new Intl.NumberFormat("de-DE").format(n);
const kmText = d => (d < 1 ? fmt(Math.round(d * 100) * 10) + " m" : fmt(d < 10 ? Math.round(d * 10) / 10 : Math.round(d)) + " km");
const missText = d => d === 0 ? "Volltreffer" : kmText(d) + " daneben";
const DAY = 864e5, dayNo = iso => Date.parse(iso + "T00:00Z") / DAY;
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());   // JJJJ-MM-TT

/* Speicher auf dem Gerät */
const KEY = "wo-war-das-v1";
let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* leer beginnen */ }
mem = { name: "", code: "", run: 1, games: {}, friends: {}, sent: {}, plans: {}, used: [], wish: { f: [], g: [], l: "", t: "" }, wishes: {}, asks: {}, bonus: {}, ...mem };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* privater Modus */ } };

/* Rundencode aus dem Link (?r=...). Er bleibt in der Adresse, damit die App vom Home-Bildschirm ihn kennt */
const clean = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
const urlCode = clean(new URLSearchParams(location.search).get("r"));
if (urlCode) mem.code = urlCode;
const urlName = new URLSearchParams(location.hash.slice(1)).get("n");   // das Widget gibt den Spitznamen mit
if (urlName && !mem.name) mem.name = urlName.trim().replace(/\s+/g, " ").slice(0, 16);
const keepUrl = () => { if (mem.code) history.replaceState(null, "", location.pathname + "?r=" + mem.code); };
keepUrl(); save();

/* Runden: Testlauf "T3" oder Tag "D20829" */
const isLive = () => !!CFG.launch && today() >= CFG.launch;
const TEST_RUNS = 99;
const roundKey = () => isLive() ? "D" + dayNo(today()) : "T" + mem.run;
const item = id => { const [k, l, q, s, lat, lon, a, r, tags, v] = POOL[id]; return { id, k, l, q, s, lat, lon, a, r, tags, v }; };
/* Vier Fragen von leicht nach schwer, spätere zählen mehr. Runden von früher haben drei zu je 1.000 */
const MAX = [1000, 1500, 2000, 2500], need = key => mem.plans[key]?.i.length || 4, maxAt = (n, i) => n === 4 ? MAX[i] : 1000, isDone = key => game(key).r.length >= need(key);
/* Ein weiterführender Link je Frage: Artikel der deutschen Wikipedia */
const wikiTitle = q => window.WIKI?.[q.id] || q.s;
const wikiLink = q => el("a", { className: "wiki", target: "_blank", rel: "noopener", href: "https://de.wikipedia.org/wiki/" + encodeURIComponent(wikiTitle(q).replace(/ /g, "_")).replace(/%2F/g, "/"), textContent: "Wikipedia: " + wikiTitle(q) });
const puzzlesOf = key => mem.plans[key].i.map(item);
/* Felder: Name, Bezeichnung im Rätsel, Beispiel, Grundgewicht */
const FIELD = { st: ["Städte", "Stadt", "Wo liegt Almaty?", 26], la: ["Staaten und Regionen", "Fläche", "Wo liegt Kerala?", 17], na: ["Natur und Landschaft", "Natur", "Wo liegt die Taklamakan?", 10], hi: ["Historische Regionen", "Historisch", "Wo lag Mesopotamien?", 6], kr: ["Kriege und Schlachten", "Krieg", "Wo war Gaugamela?", 6], kk: ["Kalter Krieg und Politik", "Politik", "Wo liegt Area 51?", 5], ka: ["Unglücke und Katastrophen", "Unglück", "Wo sank die Estonia?", 6], an: ["Antike und Archäologie", "Antike", "Wo lag Babylon?", 6], ba: ["Bauwerke und Technik", "Technik", "Wo steht der Hoover-Damm?", 6], ku: ["Musik, Film, Literatur", "Kultur", "Wo steht Graceland?", 5], ti: ["Tierarten", "Tierart", "Wo lebt das Okapi?", 5], "rä": ["Rätselhafte Orte", "Rätselhaft", "Wo brennt der Gaskrater?", 6], sp: ["Sport", "Sport", "Wo steht das Maracanã?", 1], de: ["Orte in Deutschland", "Deutschland", "Wo liegt Quedlinburg?", 15], be: ["Berlin", "Berlin", "Wo liegt Lübars?", 17], so: ["Reihenfolgen", "Reihenfolge", "", 0] };
const REGION = ["Europa", "Asien", "Afrika", "Amerika", "Ozeanien"], LEVEL = { leicht: [1, 1, 1, 2], gemischt: [1, 2, 2, 3], schwer: [2, 2, 3, 3] };
const titleOf = key => key[0] === "T" ? "Testlauf " + key.slice(1) : new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(+key.slice(1) * DAY));
const game = key => mem.games[key] ??= { r: [], seen: 0 };
const total = p => p.reduce((a, b) => a + b, 0), pts = g => g.r.map(x => x.p);
const squares = p => p.map((x, i) => x / maxAt(p.length, i)).map(x => x >= .75 ? "🟩" : x >= .4 ? "🟨" : "🟥").join("");

/* Rangliste: jede App meldet ihre letzten 7 Runden an die gemeinsame Runde und merkt sich die der anderen */
const okPts = p => Array.isArray(p) && (p.length === 3 || p.length === 4) && p.every((x, i) => Number.isInteger(x) && x >= 0 && x <= maxAt(p.length, i));
const okKey = k => /^(T\d{1,3}|D\d{5})$/.test(k);
const space = () => "allesterwinski-" + mem.code;   // gemeinsamer Bereich der Runde, darin je Spieler ein Eintrag
const slot = () => "p-" + [...new TextEncoder().encode(mem.name.toLowerCase())].map(b => b.toString(16).padStart(2, "0")).join("");
const doneKeys = () => Object.keys(mem.games).filter(isDone);
const timed = (url, opt = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };
let netOk = true;
/* Benutzte Rätsel als Bitfeld, damit alle dieselben kennen */
const packUsed = () => { const b = new Uint8Array(Math.ceil(POOL.length / 8)); for (const i of mem.used) b[i >> 3] |= 1 << (i & 7); return btoa(String.fromCharCode(...b)); };
const addUsed = ids => { mem.used = [...new Set([...mem.used, ...ids])].filter(i => i >= 0 && i < POOL.length); };
const okPlan = p => p && Array.isArray(p.i) && (p.i.length === 3 || p.i.length === 4) && new Set(p.i).size === p.i.length && p.i.every(i => Number.isInteger(i) && i >= 0 && i < POOL.length) && Number.isFinite(p.at);
const cleanWish = w => ({ f: (Array.isArray(w?.f) ? w.f : []).filter(k => Object.hasOwn(FIELD, k)), g: (Array.isArray(w?.g) ? w.g : []).filter(g => REGION.includes(g)), l: Object.hasOwn(LEVEL, String(w?.l)) ? w.l : "", t: String(w?.t || "").slice(0, 200) });
const byRound = (a, b) => a.slice(1) - b.slice(1);
async function post() {   // Ergebnisse, Wünsche und Rätselplan in einer Nachricht
  const live = roundKey()[0], h = Object.fromEntries(doneKeys().filter(k => k[0] === live).sort(byRound).slice(-120).map(k => [k, pts(mem.games[k])]));
  for (const k of Object.keys(mem.friends).filter(k => k[0] === live && !h[k] && mem.friends[k][meId()]).sort(byRound).slice(-120)) h[k] = mem.friends[k][meId()].p;   // Runden von einem anderen Gerät behalten
  const p = Object.fromEntries(Object.keys(mem.plans).filter(k => k[0] === live && !mem.plans[k].off).sort(byRound).slice(-3).map(k => [k, { i: mem.plans[k].i, at: mem.plans[k].at }]));
  const a = Object.fromEntries(Object.keys(mem.asks).filter(w => mem.asks[w][meId()]).sort(byRound).slice(-60).map(w => [w, mem.asks[w][meId()]])), g = Object.fromEntries(Object.entries(mem.bonus[meId()] || {}).sort(([x], [y]) => byRound(x, y)).slice(-60).map(([w, x]) => [w, { p: x.p, k: x.k }]));
  const body = JSON.stringify({ v: 1, n: mem.name, at: Date.now(), h, w: mem.wish, p, u: packUsed(), b: { a, g } });
  const now = await timed(CFG.server + space() + "/" + slot(), { method: "POST", headers: { "Content-Type": "application/json" }, body }); if (!now.ok) throw new Error("HTTP " + now.status);
  mem.dirty = false; save();
}
async function send(key) {
  if (!mem.code || !mem.name || !isDone(key) || (mem.sent[key] === mem.name && !mem.dirty)) return;
  await post(); mem.sent[key] = mem.name; save();
}
const takePlan = (key, p) => { const old = mem.plans[key]; if (old && (mem.games[key]?.r.length || (!old.off && old.at <= p.at))) return; mem.plans[key] = p; addUsed(p.i); };
async function pull() {
  if (!mem.code) return;
  const res = await timed(CFG.server + "export/" + space(), { cache: "no-store" }); if (!res.ok && res.status !== 404) throw new Error("HTTP " + res.status);   // 404: noch niemand hat gesendet
  for (const m of res.ok ? Object.values((await res.json()).entries || {}) : []) { try {
    const n = String(m.n || "").trim().slice(0, 16); if (m.v !== 1 || !n || typeof m.h !== "object") continue;
    const id = "=" + n.toLowerCase(), at = Number(m.at) || 0;
    for (const [k, p] of Object.entries(m.h)) { if (!okKey(k) || !okPts(p)) continue; const all = mem.friends[k] ??= {}; if (!all[id] || at >= all[id].at) all[id] = { n, p, at }; }
    if (m.w && id !== meId() && !(mem.wishes[id]?.at > at)) mem.wishes[id] = { n, at, ...cleanWish(m.w) };
    for (const [k, p] of Object.entries(m.p || {})) if (okKey(k) && okPlan(p)) takePlan(k, { i: p.i, at: p.at });
    if (id === meId() && !playing) {   // eigene Runden von einem anderen Gerät oder aus dem Browser übernehmen
      for (const [k, p] of Object.entries(m.h)) if (okKey(k) && okPts(p) && !mem.games[k]?.r.length && mem.plans[k]?.i.length === p.length) { mem.games[k] = { r: p.map(p => ({ p })), seen: p.length, wished: true }; mem.sent[k] = mem.name; }
      if (!wishText(mem.wish)) mem.wish = cleanWish(m.w);
    }
    for (const [w, x] of Object.entries(m.b?.a || {})) if (okWeek(w) && okAsk(x)) { const all = mem.asks[w] ??= {}; if (!(all[id]?.at >= x.at)) all[id] = x; }
    for (const [w, x] of Object.entries(m.b?.g || {})) if (okWeek(w) && Number.isInteger(x?.p) && x.p >= 0 && x.p <= 1000 && okKey(x.k)) { const all = mem.bonus[id] ??= {}; if (id !== meId() || !all[w]) all[w] = { p: x.p, k: x.k }; }
    if (typeof m.u === "string" && m.u.length < 2000) addUsed([...atob(m.u)].flatMap((c, j) => [0, 1, 2, 3, 4, 5, 6, 7].filter(b => c.charCodeAt(0) >> b & 1).map(b => j * 8 + b)));
  } catch { /* keine Ergebniszeile */ } }
  const keys = Object.keys(mem.friends).filter(k => k[0] === "D").sort(); for (const k of keys.slice(0, -400)) delete mem.friends[k];
  save();
}
let netWhy = "";
async function sync(key) {   // Senden und Laden unabhängig voneinander, damit ein Fehler nicht beides verhindert
  netWhy = ""; const why = (what, e) => { netOk = false; netWhy += (netWhy ? ", " : "") + what + ": " + (e?.name === "AbortError" ? "Zeitüberschreitung" : String(e?.message || e).slice(0, 60)); };
  netOk = true; try { await send(key); } catch (e) { why("Senden", e); } try { await pull(); } catch (e) { why("Laden", e); }
}

/* Rätselplan: Wer eine Runde zuerst öffnet, mischt sie nach den Wünschen aller. Alle anderen übernehmen diesen Plan */
const fold = s => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const STOP = new Set("aber alle auch bitte dann dass diese doch eher eine einen etwas finde fragen gern gerne gute haben immer kann koennen kommen mehr nicht nichts noch oder orte oefter raetsel schoen sehr sein sind sollen themen ueber viel viele welt weniger wenn wenig werden wuerde keine".split(" "));
const TOPIC = { krieg: "kr", schlacht: "kr", weltkrieg: "kr", film: "ku", musik: "ku", buch: "ku", literatur: "ku", serie: "ku", tier: "ti", tiere: "ti", sport: "sp", fussball: "sp", technik: "ba", raumfahrt: "ba", bauwerk: "ba", energie: "ba", kraftwerk: "ba", antike: "an", roemer: "an", archaeologie: "an", katastrophe: "ka", unglueck: "ka", politik: "kk", spionage: "kk", geschichte: "hi", natur: "na", staedte: "st", stadt: "st", bundesstaaten: "la", laender: "la", mysterien: "rä", botschaft: "be" };
let words = null;
const matches = text => { words ??= POOL.map(x => fold([x[2], x[3], x[6], x[8], ...(x[9] || []).map(v => v[0])].join(" ")).split(/[^a-z0-9]+/));
  const hits = new Set(); for (const tok of fold(text).split(/[^a-z0-9]+/)) { if ((tok.length < 4 && tok !== "usa" && tok !== "see") || STOP.has(tok)) continue; const stem = tok.length > 5 ? tok.slice(0, tok.length - 2) : tok, f = TOPIC[tok] || Object.entries(TOPIC).find(([w]) => w.length > 5 && w.startsWith(stem))?.[1];
    POOL.forEach((x, i) => { if (x[0] === f || words[i].some(w => w.startsWith(stem))) hits.add(i); }); }
  return hits; };
const seeded = key => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507) + 0x9e3779b9 | 0; const t = Math.imul(h ^ h >>> 13, 3266489909); return ((t ^ t >>> 16) >>> 0) / 2 ** 32; }; };
const draw1 = (rnd, list, weight) => { const w = list.map(weight), sum = w.reduce((a, b) => a + b, 0); let x = rnd() * sum; for (let i = 0; i < list.length; i++) if ((x -= w[i]) < 0) return list[i]; return list[list.length - 1]; };
function makePlan(key, off) {   // off: ohne Verbindung, dann für alle gleich aus der Rundennummer
  const rnd = off ? seeded(key) : Math.random, used = new Set(off ? [] : mem.used), wishes = off ? [] : [mem.wish, ...Object.entries(mem.wishes).filter(([id, w]) => id !== meId() && w.at > Date.now() - 21 * DAY).map(([, w]) => w)].filter(w => w.f.length || w.g.length || w.l || w.t.trim());
  const share = test => wishes.length ? wishes.filter(test).length / wishes.length : 0, lv = Object.keys(LEVEL).map(l => [l, wishes.filter(w => w.l === l).length]).sort((a, b) => b[1] - a[1]);
  const levels = LEVEL[lv[0][1] > lv[1][1] ? lv[0][0] : "gemischt"], texts = wishes.map(w => matches(w.t)).filter(h => h.size), out = [];
  const fieldW = Object.fromEntries(Object.entries(FIELD).map(([k, f]) => [k, f[3] * (wishes.some(w => w.f.length) ? .4 : 1) + 45 * share(w => w.f.includes(k)) / Math.max(1, share(w => w.f.length) * 3)]));
  const regionW = id => 1 + 2 * share(w => w.g.some(g => POOL[id][8].includes(g)));
  const slot = Math.floor(rnd() * levels.length), all = POOL.map((_, i) => i);   // eine der vier Fragen ist eine Reihenfolge
  levels.forEach((level, n) => {
    const taken = new Set(out.map(i => POOL[i][0])), fresh = i => !used.has(i) && !out.includes(i), free = i => fresh(i) && POOL[i][0] !== "so" && !(taken.has(POOL[i][0]) && POOL[i][0] !== "st"); let c = [];
    if (n === slot) { const so = all.filter(i => POOL[i][0] === "so" && fresh(i)), wish = texts.flatMap(h => so.filter(i => h.has(i) && POOL[i][1] === level)); c = wish.length && rnd() < .5 ? wish : so.filter(i => POOL[i][1] === level); if (!c.length) c = so; }
    if (!c.length && texts.length && rnd() < .45) { const hits = [...texts[Math.floor(rnd() * texts.length)]].filter(free); c = hits.filter(i => POOL[i][1] === level); if (!c.length) c = hits; }
    if (!c.length) { const fields = Object.keys(FIELD).filter(k => k !== "so" && (!taken.has(k) || k === "st")), k = draw1(rnd, fields, f => fieldW[f]);
      c = all.filter(i => POOL[i][0] === k && free(i) && POOL[i][1] === level); if (!c.length) c = all.filter(i => POOL[i][0] === k && free(i)); if (!c.length) c = all.filter(i => free(i) && POOL[i][1] === level); if (!c.length) c = all.filter(i => !out.includes(i)); }
    out.push(draw1(rnd, c, regionW)); });
  out.sort((a, b) => POOL[a][1] - POOL[b][1]);
  return { i: out, at: Date.now(), ...(off ? { off: true } : {}) };
}
async function ensurePlan(key) {
  const fix = CFG.fest?.[key]; if (fix && !game(key).r.length) { mem.plans[key] = { i: fix, at: 1 }; addUsed(fix); save(); return; }   // fest vorgegebene Runde
  if (mem.plans[key] && (!mem.plans[key].off || game(key).r.length)) return;
  try { await pull(); if (!mem.plans[key] || mem.plans[key].off) { mem.plans[key] = makePlan(key); addUsed(mem.plans[key].i); await post(); await new Promise(r => setTimeout(r, 1200)); await pull(); } }
  catch { if (!mem.plans[key]) mem.plans[key] = makePlan(key, true); }
  addUsed(mem.plans[key].i); save();
}
/* Spielstände von vor dem Umbau behalten ihre Rätsel */
for (const k of Object.keys(mem.games)) { if (k[0] === "T" && mem.games[k].r.length && !mem.plans[k] && LEGACY[k.slice(1) - 1]) { mem.plans[k] = { i: LEGACY[k.slice(1) - 1], at: 0 }; addUsed(mem.plans[k].i); } }
save();
const meId = () => "=" + mem.name.toLowerCase();
const others = key => Object.entries(mem.friends[key] || {}).filter(([id]) => id !== meId()).map(([, x]) => ({ n: x.n, p: x.p, b: bonusOn("=" + x.n.toLowerCase(), key), sum: total(x.p) + bonusOn("=" + x.n.toLowerCase(), key) }));

/* Bonus: reihum beantwortet jede Woche einer eine Frage über sich, ab Sonntag raten die anderen. Woche "W2974" geht von Montag bis Sonntag */
const BONUS = window.BONUS || [], BONUS_MAX = 1000;
const okWeek = w => /^W\d{4}$/.test(w), weekOf = key => Math.floor((+key.slice(1) + 3) / 7), isSunday = key => (+key.slice(1) + 3) % 7 === 6;
/* Vorgabe (q = Nummer) oder eigene Frage (c: Text q, Art k, Einträge v). Bei "wahl" ist der erste Eintrag richtig */
const okOwn = c => c && typeof c.q === "string" && c.q.trim().length > 2 && c.q.length <= 120 && ["ort", "reihe", "wahl"].includes(c.k) && (c.k === "ort" || (Array.isArray(c.v) && (c.k === "reihe" ? c.v.length === 5 : c.v.length >= 2 && c.v.length <= 4) && c.v.every(t => typeof t === "string" && t.trim() && t.length <= 40)));
const bonusDef = x => { if (x.c) return { k: x.c.k, mine: x.c.q, text: x.c.q, v: x.c.v, up: "Oben: Platz 1", down: "Unten: Platz 5" }; const b = BONUS[x.q]; return { k: b[2] ? "reihe" : "ort", mine: b[0], text: b[1].replace("{N}", nameOf(x.id)), v: b[2], up: b[3], down: b[4] }; };
const okAsk = x => { if (!x || !Number.isFinite(x.at) || !(x.c ? okOwn(x.c) : BONUS[x.q])) return false; const k = x.c ? x.c.k : BONUS[x.q][2] ? "reihe" : "ort"; return k === "wahl" || (k === "reihe" ? Array.isArray(x.o) && [...x.o].sort().join("") === "01234" : Math.abs(x.lat) <= 86 && Math.abs(x.lon) <= 180); };
const bonusOn = (id, key) => Object.values(mem.bonus[id] || {}).reduce((s, x) => s + (x.k === key ? x.p : 0), 0);
const askOf = w => { const all = mem.asks[w] || {}, id = Object.keys(all).sort()[0]; return id ? { id, ...all[id] } : null; };
const nameOf = id => { let n = id === meId() ? mem.name : id.slice(1); for (const k of Object.keys(mem.friends)) if (mem.friends[k][id]) n = mem.friends[k][id].n; return n; };
function askedId(w) {   // wer in dieser Woche dran ist: alle, die zuletzt mitgespielt haben, reihum
  const from = (w - 2) * 7 - 3, ids = new Set([meId()]); for (const k of Object.keys(mem.friends)) if (k[0] === "D" && +k.slice(1) >= from) for (const id of Object.keys(mem.friends[k])) ids.add(id);
  const list = [...ids].sort(); return list.length < 2 ? null : list[(w - 2974 + 2) % list.length];
}

/* Bekannte Mitspieler: einmal antippen statt tippen */
const players = () => { const m = new Map(); for (const k of Object.keys(mem.friends).sort(byRound)) for (const [id, x] of Object.entries(mem.friends[k])) m.set(id, x.n); return [...m.values()].sort((a, b) => a.localeCompare(b, "de")); };
function setName(n) {   // wechselt jemand zu einem anderen bekannten Spieler, beginnt dieses Gerät mit dessen Spielstand
  if (mem.name && mem.name.toLowerCase() !== n.toLowerCase() && players().some(x => x.toLowerCase() === n.toLowerCase())) { mem.games = {}; mem.sent = {}; mem.wish = cleanWish(null); }
  mem.name = n; save(); try { navigator.storage?.persist?.(); } catch { /* nicht unterstützt */ }
}

/* Karte */
const world = [[-58, -170], [74, 180]], berlin = [[52.33, 13.08], [52.68, 13.77]], germany = [[47.2, 5.8], [55.1, 15.1]], areaOf = p => p?.k === "be" ? berlin : p?.k === "de" ? germany : world;
const SRC = [
  ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxNativeZoom: 18, attribution: "Bilder: Esri, Maxar, Earthstar Geographics" }],
  ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg", { maxNativeZoom: 15, attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> von EOX (Copernicus-Daten 2020)' }]
];
/* Kacheln, die nicht oder zu langsam laden, werden wiederholt; danach springt die Ersatzquelle ein */
const Tiles = L.TileLayer.extend({ createTile(coords, done) {
  const img = document.createElement("img"), z = this._getZoomForUrl(), url = this.getTileUrl(coords), backup = z <= 15 ? L.Util.template(SRC[1][0], { z, x: coords.x, y: coords.y }) : null; let n = 0, timer;
  const go = () => { const useBackup = n >= 2 && n % 2 === 0 && backup; clearTimeout(timer); timer = setTimeout(fail, 8000); img.src = useBackup ? backup : url + (n ? "?n=" + n : ""); if (useBackup) map.attributionControl.addAttribution(SRC[1][1].attribution); };
  const ok = () => { clearTimeout(timer); done(null, img); };
  const fail = () => { clearTimeout(timer); if (img.onload !== ok) return; n++; timer = setTimeout(() => { if (img.onload === ok) go(); }, Math.min(15000, 400 * 2 ** n)); };
  img.alt = ""; img.onload = ok; img.onerror = fail; go(); return img; } });
const addTiles = (m, main) => { const [url, o] = SRC[0];
  if (main) new Tiles(url, { ...o, maxZoom: 6, maxNativeZoom: 2, zIndex: 0, keepBuffer: 4 }).addTo(m);   // grobe Weltkarte darunter: nie eine leere Fläche
  new Tiles(url, { maxZoom: 18, detectRetina: main, zIndex: 1, ...o }).addTo(m); };
const map = L.map("map", { zoomControl: false, minZoom: 1, maxZoom: 18, zoomSnap: 0, zoomDelta: 1, wheelPxPerZoomLevel: 100, tapHold: false, doubleTapZoom: true, maxBounds: [[-86, -Infinity], [86, Infinity]], maxBoundsViscosity: 1 });
map.attributionControl.setPrefix(false); map.fitBounds(world); addTiles(map, true);
const mini = L.map("mini", { zoomControl: false, attributionControl: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, tapHold: false, zoomSnap: 0, fadeAnimation: false, zoomAnimation: false });
mini.setView([20, 10], 0); addTiles(mini, false);
const frame = L.rectangle([[0, 0], [1, 1]], { color: "#FF7A66", weight: 2, fill: true, fillOpacity: .15, interactive: false }).addTo(mini);
const drawMini = () => { if ($("mini").hidden) return; mini.setView(map.getCenter(), Math.max(0, Math.min(map.getZoom() - 4, 9)), { animate: false }); frame.setBounds(map.getBounds()); };
map.on("move zoom", drawMini);
const pad = () => ({ paddingTopLeft: [40, 150], paddingBottomRight: [40, 120] });
const icon = (cls, size, html = "") => L.divIcon({ className: cls, iconSize: [size, size], html });
const items = L.layerGroup().addTo(map);
let pin = null, round = "", puzzles = [], idx = 0, playing = false, task = null;   // task: Karte gehört gerade der Bonusfrage

const toast = text => { const t = $("toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); };
const show = view => { playing = view === "play"; document.body.classList.toggle("playing", playing); $("top").hidden = view === "panel"; $("play").hidden = view !== "play"; $("mini").hidden = view !== "play"; $("reveal").hidden = view !== "reveal"; $("panel").hidden = view !== "panel"; if (view === "panel") $("panel").scrollTop = 0; };
const wrap = ll => L.latLng(ll.lat, ((ll.lng + 180) % 360 + 360) % 360 - 180);

const setPin = ll => { pin?.remove(); pin = ll && L.marker(ll, { icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 31], html: '<div class="pin"></div>' }), interactive: false }).addTo(items); $("submit").disabled = !ll; };
map.on("click", e => { if (playing && Date.now() > hold.quiet) setPin(e.latlng); });

/* Halten zum Abgeben */
const hold = { quiet: 0, on: null, ids: new Set() };
const stopHold = () => { if (!hold.on) return; cancelAnimationFrame(hold.on.raf); hold.on = null; $("ring").className = ""; };
const box = $("map");
box.addEventListener("pointerdown", e => { hold.ids.add(e.pointerId); if (!playing || hold.ids.size > 1 || e.button > 0 || e.target.closest?.(".leaflet-control")) return stopHold();
  const h = hold.on = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), raf: 0 };
  const tick = now => { if (hold.on !== h) return; const f = (now - h.t) / CFG.holdMs, ring = $("ring");
    if (now - h.t > 250) { ring.className = "on"; ring.style.left = h.x + "px"; ring.style.top = h.y + "px"; $("arc").style.strokeDashoffset = 100 - 100 * Math.min(1, f); }
    if (f >= 1) { stopHold(); hold.quiet = Date.now() + 700; navigator.vibrate?.(30); const r = box.getBoundingClientRect(); guess(map.containerPointToLatLng([h.x - r.left, h.y - r.top])); return; }
    h.raf = requestAnimationFrame(tick); };
  h.raf = requestAnimationFrame(tick); }, true);
addEventListener("pointermove", e => { const h = hold.on; if (!h) return; h.x = e.clientX; h.y = e.clientY; if (Math.hypot(h.x - h.x0, h.y - h.y0) > 12) stopHold(); }, true);
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, e => { hold.ids.delete(e.pointerId); if (hold.on && performance.now() - hold.on.t > 500) hold.quiet = Date.now() + 400; stopHold(); }, true);
addEventListener("blur", () => { hold.ids.clear(); stopHold(); });
box.addEventListener("contextmenu", e => e.preventDefault());

const km = (a, b) => L.latLng(a).distanceTo(b) / 1000;
/* Abstand zur Fläche in km, innerhalb 0. Ohne Umriss zählt der Radius um den Punkt */
function distance(p, ll) {
  let best = Math.max(0, km(ll, [p.lat, p.lon]) - p.r); const kx = Math.cos(ll.lat * Math.PI / 180);
  for (const ring of AREAS[p.id] || []) { let inside = false; const pt = ring.map(([la, lo]) => { let d = lo - ll.lng; while (d > 180) d -= 360; while (d < -180) d += 360; return [d * kx, la - ll.lat]; });
    for (let i = 0, j = pt.length - 1; i < pt.length; j = i++) { const [x1, y1] = pt[j], [x2, y2] = pt[i], dx = x2 - x1, dy = y2 - y1; if ((y1 > 0) !== (y2 > 0) && x1 + dx * -y1 / dy > 0) inside = !inside;
      const f = Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy || 1))), d = km(ll, [ll.lat + y1 + f * dy, ll.lng + (x1 + f * dx) / kx]); if (d < best) best = d; }
    if (inside) return 0; }
  return best < (p.k === "be" ? 0 : 2) ? 0 : best;
}
const near = (ll, ref) => { let lon = ll.lng; while (lon - ref > 180) lon -= 360; while (lon - ref < -180) lon += 360; return [ll.lat, lon]; };

const headOf = i => FIELD[puzzles[i].k][1] + " · " + (i + 1) + " von " + need(round) + " · max. " + fmt(maxAt(need(round), i));
let at = "";   // welche Tafel offen ist
function play() {
  const g = game(round); idx = g.r.length; if (isDone(round)) return finish(); if (puzzles[idx].k === "so") return sorting();
  const p = puzzles[idx]; task = null; $("cancel").hidden = true; $("submit").textContent = "Tipp abgeben"; items.clearLayers(); setPin(null);
  $("kind").textContent = headOf(idx); $("sum").textContent = (round[0] === "T" ? "Testlauf " + round.slice(1) + " · " : "") + fmt(total(pts(g))) + " Pkt";
  $("question").textContent = p.q; $("hint").textContent = idx === 0 ? "2 Sekunden halten gibt den Tipp ab." : "";
  show("play"); map.invalidateSize(); mini.invalidateSize(); map.fitBounds(areaOf(p), { ...(areaOf(p) === world ? {} : pad()), animate: false }); drawMini();
}
function guess(ll) {
  if (!playing) return; ll = wrap(ll); if (task) { const t = task; task = null; return t.done(ll); } const p = puzzles[idx], g = game(round), d = distance(p, ll);
  g.r.push({ lat: +ll.lat.toFixed(5), lon: +ll.lng.toFixed(5), d: +d.toFixed(3), p: Math.round(maxAt(need(round), idx) * Math.exp(-((d / (CFG.km[p.k] || CFG.km.sonst)) ** .7))) }); save(); reveal(idx);
}
/* Reihenfolge: fünf Dinge sortieren. Es zählt, wie viele der zehn Paare richtig herum stehen */
const pairsOk = o => { let n = 0; for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) if (o[i] < o[j]) n++; return n; };
const valueOf = (p, v) => p.a ? fmt(v) + " " + p.a.replace(/ \(.*/, "") : v < 0 ? -v + " v. Chr." : String(v);
const sideOf = p => p.a ? ["Oben: am meisten, größten oder höchsten", "Unten: am wenigsten"] : ["Oben: am frühesten", "Unten: am spätesten"];
function sortList(names, seed, rankOf) {   // rankOf: richtiger Platz eines Eintrags, damit die Startreihenfolge nicht schon stimmt
  const rnd = seeded(seed), order = [0, 1, 2, 3, 4]; do { for (let i = 4; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } } while (pairsOk(order.map(rankOf)) > 7 || pairsOk(order.map(rankOf)) < 3);
  const list = el("ol", { className: "sort" }), move = (row, d) => { const o = d < 0 ? row.previousElementSibling : row.nextElementSibling; if (o) d < 0 ? o.before(row) : o.after(row); };
  for (const k of order) { const row = el("li", {}, el("span", { className: "grip", textContent: "≡", ariaHidden: "true" }), el("span", { className: "name", textContent: names[k] })); row.k = k;
    for (const [d, sign, word] of [[-1, "▲", "nach oben"], [1, "▼", "nach unten"]]) row.append(el("button", { type: "button", textContent: sign, ariaLabel: names[k] + " " + word, onclick: () => move(row, d) })); list.append(row); }
  let drag = null;
  list.onpointerdown = e => { const row = e.target.closest("li"); if (!row || e.target.closest("button")) return; drag = row; row.classList.add("drag"); list.setPointerCapture(e.pointerId); };
  list.onpointermove = e => { if (!drag) return; const mid = o => { const r = o.getBoundingClientRect(); return r.top + r.height / 2; }; let o; while ((o = drag.previousElementSibling) && e.clientY < mid(o)) o.before(drag); while ((o = drag.nextElementSibling) && e.clientY > mid(o)) o.after(drag); };
  list.onpointerup = list.onpointercancel = () => { drag?.classList.remove("drag"); drag = null; };
  return list;
}
function sorting() {
  const p = puzzles[idx], list = sortList(p.v.map(v => v[0]), round + ":" + p.id, k => k);
  const go = () => { const o = [...list.children].map(r => r.k), ok = pairsOk(o); game(round).r.push({ o, ok, p: Math.round(maxAt(need(round), idx) * Math.max(0, (ok - 4) / 6)) }); save(); reveal(idx); };
  const [up, down] = sideOf(p); at = "";
  $("panel").replaceChildren(el("p", { className: "note", textContent: headOf(idx) }), el("h1", { className: "ask", textContent: p.q }), el("p", { textContent: "Ziehe die fünf in die richtige Reihenfolge." }), el("p", { className: "note end", textContent: up }), list, el("p", { className: "note end", textContent: down }),
    el("div", { className: "row" }, el("button", { type: "button", className: "main", textContent: "Reihenfolge abgeben", onclick: go }))); show("panel");
}
function sortReveal(i) {
  const p = puzzles[i], x = game(round).r[i]; at = "";
  $("panel").replaceChildren(el("p", { className: "note", textContent: "Lösung · " + (i + 1) + " von " + need(round) }), el("h1", { className: "ask", textContent: p.s }), el("p", { className: "big", textContent: fmt(x.p) + " Punkte" }), el("p", { textContent: x.ok + " von 10 Paaren richtig" + (p.a.match(/\((.*)\)/) ? " · Werte: " + p.a.match(/\((.*)\)/)[1] : "") }),
    el("table", {}, ...p.v.map(([n, v], k) => { const mine = x.o.indexOf(k); return el("tr", {}, el("td", { className: "k", textContent: k + 1 }), el("td", {}, n, el("small", { textContent: mine === k ? "✓ richtig" : "bei dir Platz " + (mine + 1) })), el("td", { className: "n", textContent: valueOf(p, v) })); })),
    el("div", { className: "row" }, el("button", { type: "button", className: "main", textContent: "Weiter", onclick: advance }))); show("panel");
}
function reveal(i) {
  if (puzzles[i].k === "so") return sortReveal(i);
  const p = puzzles[i], x = game(round).r[i], goal = L.latLng(p.lat, p.lon), mine = L.latLng(near(L.latLng(x.lat, x.lon), p.lon));
  onNext = null; show("reveal"); items.clearLayers(); pin = null;
  const zone = L.featureGroup().addTo(items), style = { color: "#fff", weight: 2, fillColor: "#FF7A66", fillOpacity: .28, interactive: false }, rings = AREAS[p.id] || [];
  for (const ring of rings) L.polygon(ring.map(([la, lo]) => near(L.latLng(la, lo), p.lon)), style).addTo(zone);
  if (p.r) L.circle(goal, { radius: p.r * 1000, ...style, weight: rings.length ? 0 : 2, fillOpacity: rings.length ? .15 : .28 }).addTo(zone);
  L.polyline([mine, goal], { color: "#fff", weight: 3, dashArray: "6 7", interactive: false }).addTo(items);
  L.marker(goal, { icon: icon("goal", rings.length ? 14 : 30), interactive: false }).addTo(items);
  L.marker(mine, { icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 31], html: '<div class="pin"></div>' }), interactive: false }).addTo(items);
  $("kind").textContent = "Lösung · " + (i + 1) + " von " + need(round); $("sum").textContent = fmt(total(pts(game(round)))) + " Pkt"; $("question").textContent = p.a; $("hint").textContent = p.a.startsWith(p.s) && p.q.includes(p.s) ? "" : p.q;
  $("points").textContent = fmt(x.p) + " Punkte"; $("dist").textContent = missText(x.d); $("next").textContent = "Weiter";
  map.fitBounds(L.latLngBounds([mine, goal]).extend(zone.getBounds()), { ...pad(), maxZoom: p.k === "be" ? 15 : 9, animate: false });
}
$("submit").onclick = () => pin && guess(pin.getLatLng());
function advance() { const g = game(round); g.seen = g.r.length; save(); isDone(round) ? finish() : play(); }
let onNext = null;
$("next").onclick = () => { const f = onNext; onNext = null; f ? f() : advance(); };
const overview = () => { const turn = Math.round(map.getCenter().lng / 360) * 360; map.flyToBounds((task ? world : areaOf(puzzles[idx])).map(([la, lo]) => [la, lo + turn]), { duration: .6 }); };
$("mini").onclick = overview; $("mini").onkeydown = e => { if (e.key === "Enter" || e.key === " ") overview(); };

/* Startseite und Ergebnis */
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function open() {   // passende Ansicht für die aktuelle Runde
  round = roundKey(); puzzles = mem.plans[round] ? puzzlesOf(round) : []; const g = game(round);
  if (!mem.name || !mem.code) return start(); if (g.r.length > (g.seen || 0)) return reveal(g.r.length - 1); if (mem.plans[round] && isDone(round)) return finish(); start();
}
const finish = () => game(round).wished ? result() : wishes();
async function begin() {
  if (!mem.plans[round] || (mem.plans[round].off && !game(round).r.length)) { $("panel").replaceChildren(el("h1", { textContent: "Rätsel werden gemischt …" }), el("p", { textContent: "Die Wünsche eurer Runde fließen ein." })); at = ""; show("panel"); await ensurePlan(round); }
  else if (!game(round).r.length) await pull().catch(() => {});
  if (isDone(round)) return finish();
  puzzles = puzzlesOf(round); play();
}
/* Klickstrecke nach jeder Runde: Themen, Regionen, Schwierigkeit, freier Text */
function wishes() {
  at = "";
  const w = { f: [...mem.wish.f], g: [...mem.wish.g], l: mem.wish.l };
  const chip = (title, sub, on, tap) => { const b = el("button", { type: "button", className: "chip", ariaPressed: String(on()) }, el("b", { textContent: title }), sub ? el("small", { textContent: sub }) : null); b.onclick = () => { tap(); for (const x of b.parentNode.children) x.ariaPressed = String(x.test()); }; b.test = on; return b; };
  const flip = (list, k) => { const i = list.indexOf(k); if (i < 0) list.push(k); else list.splice(i, 1); };
  const text = el("textarea", { id: "wishtext", maxLength: 200, rows: 3, value: mem.wish.t, placeholder: "z. B. Vulkane, Seidenstraße, Japan" });
  const done = () => { mem.wish = cleanWish({ ...w, t: text.value.trim() }); game(round).wished = true; save(); post().catch(() => {}).finally(result); };
  $("panel").replaceChildren(el("h1", { textContent: "Was soll öfter kommen?" }), el("p", { textContent: "Eure Antworten mischen die nächsten Rätsel. Ihr könnt sie nach jeder Runde ändern." }),
    el("h2", { textContent: "Themen" }), el("div", { className: "chips two" }, ...Object.entries(FIELD).filter(([k]) => k !== "so").map(([k, f]) => chip(f[0], f[2], () => w.f.includes(k), () => flip(w.f, k)))),
    el("h2", { textContent: "Weltregionen" }), el("div", { className: "chips" }, ...REGION.map(g => chip(g, "", () => w.g.includes(g), () => flip(w.g, g)))),
    el("h2", { textContent: "Schwierigkeit" }), el("div", { className: "chips" }, ...Object.keys(LEVEL).map(l => chip(l[0].toUpperCase() + l.slice(1), "", () => w.l === l, () => { w.l = w.l === l ? "" : l; }))),
    el("label", { htmlFor: "wishtext", textContent: "Eigene Idee" }), text,
    el("div", { className: "row stick" }, el("button", { type: "button", className: "main", textContent: "Weiter zur Rangliste", onclick: done }))); show("panel");
}
const wishText = w => [w.f.map(k => FIELD[k][0]).join(", "), w.g.join(", "), w.l, w.t && "„" + w.t + "“"].filter(Boolean).join(" · ");
function wishList() {
  const all = [{ n: mem.name + " (du)", ...mem.wish }, ...Object.entries(mem.wishes).filter(([id]) => id !== meId()).map(([, w]) => w)].filter(w => wishText(w));
  const copy = async () => { const t = "Wünsche für neue Rätsel:\n" + all.map(w => "- " + w.n.replace(" (du)", "") + ": " + wishText(w)).join("\n"); try { await navigator.clipboard.writeText(t); toast("Kopiert. Im Chat mit Claude einfügen."); } catch { toast("Kopieren hat nicht geklappt"); } };
  return el("div", {}, el("h2", { textContent: "Wünsche der Runde" }), all.length ? el("table", {}, ...all.map(w => el("tr", {}, el("td", {}, w.n, el("small", { textContent: wishText(w) }))))) : el("p", { className: "note", textContent: "Noch keine Wünsche." }),
    el("div", { className: "row" }, el("button", { type: "button", className: "plain", textContent: "Meine ändern", onclick: wishes }), all.length ? el("button", { type: "button", className: "plain", textContent: "Alle kopieren", onclick: copy }) : null));
}
function start(change) {
  at = "start"; const key = round;
  if (mem.code && !game(key).r.length) pull().then(() => { if (at !== "start" || playing || round !== key) return; if (mem.name && isDone(key)) return finish(); if (change !== "done" && !$("name")?.value) start("done"); }).catch(() => {});
  drawStart(change === true);
}
function drawStart(change) {
  const g = game(round), body = $("panel"), known = players(), asked = change || !mem.name, codeIn = mem.code ? null : el("input", { id: "code", maxLength: 40, autocapitalize: "none" });
  const nameIn = asked ? el("input", { id: "name", maxLength: 16, autocomplete: "nickname", enterKeyHint: "go", placeholder: known.length ? "Neuer Name" : "" }) : null;
  const go = n => { n = n.trim().replace(/\s+/g, " "); const c = codeIn ? clean(codeIn.value) : mem.code; if (!n) { toast("Bitte einen Spitznamen eintragen"); return nameIn.focus(); } if (c.length < 8) { toast("Der Rundencode fehlt oder ist zu kurz"); return codeIn.focus(); } mem.code = c; setName(n); keepUrl(); begin(); };
  if (nameIn) nameIn.onkeydown = e => { if (e.key === "Enter") go(nameIn.value); };
  const ios = /iPhone|iPad/.test(navigator.userAgent), past = history_(round, false);
  const button = () => el("div", { className: "row" }, el("button", { type: "button", className: "main", textContent: g.r.length ? "Weiterspielen" : "Spielen", onclick: () => go(nameIn ? nameIn.value : mem.name) }));
  body.replaceChildren(...[
    round[0] === "T" ? el("div", {}, el("span", { className: "badge", textContent: titleOf(round) })) : null,
    el("h1", { textContent: "Allesterwinski" }),
    el("p", { textContent: "Vier Fragen am Tag, von leicht nach schwer: Orte auf der Satellitenkarte finden und Dinge in die richtige Reihenfolge bringen. Spätere Fragen zählen mehr." }),
    installed() ? null : el("div", {}, el("h2", { textContent: "Zuerst als App ablegen" }), ios
      ? el("ol", {}, el("li", { textContent: "In Safari auf „Teilen“ tippen." }), el("li", { textContent: "„Zum Home-Bildschirm“ wählen." }), el("li", { textContent: "Das Symbol „Allesterwinski“ öffnen und dort spielen." }))
      : el("p", { textContent: "Im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen." }),
      el("p", { className: "note", textContent: "Fertige Runden siehst du mit demselben Spitznamen überall. Eine angefangene Runde bitte am selben Ort beenden." })),
    ...(asked ? [known.length ? el("h2", { textContent: "Wer bist du?" }) : null,
      known.length ? el("div", { className: "chips" }, ...known.map(n => el("button", { type: "button", className: "chip", onclick: () => go(n) }, el("b", { textContent: n })))) : null,
      el("label", { htmlFor: "name", textContent: known.length ? "Noch nicht dabei?" : "Spitzname" }), nameIn] : []),
    codeIn ? el("label", { htmlFor: "code", textContent: "Rundencode" }) : null, codeIn,
    button(),
    asked ? null : el("p", { className: "note", style: "margin-top:12px" }, "Du spielst als " + mem.name + ". ", g.r.length ? null : el("button", { type: "button", className: "link", textContent: "Anderer Name", onclick: () => drawStart(true) })),
    past,
    el("p", { className: "note", style: "margin-top:20px", textContent: "Spitzname, Punkte, Wünsche und Bonusantworten gehen an den öffentlichen Dienst mantledb.sh (USA) und liegen dort unverschlüsselt. Wer den Link der Runde hat, kann sie lesen." })
  ].filter(Boolean)); show("panel");
}
/* Verlauf: je Tag die Punkte aller Mitspieler, der Tagessieger ist hervorgehoben. withKey: auch die laufende Runde zeigen */
let allDays = false;
function history_(key, withKey) {
  const names = new Map(), days = new Map(), put = (k, id, n, s) => { names.set(id, n); if (!days.has(k)) days.set(k, new Map()); days.get(k).set(id, s); };
  const ok = k => k[0] === key[0] && (withKey ? +k.slice(1) <= +key.slice(1) : +k.slice(1) < +key.slice(1));
  for (const [k, all] of Object.entries(mem.friends)) if (ok(k)) for (const [id, x] of Object.entries(all)) put(k, id, x.n, total(x.p) + bonusOn(id, k));
  if (mem.name) for (const k of doneKeys()) if (ok(k)) put(k, meId(), mem.name, total(pts(mem.games[k])) + bonusOn(meId(), k));
  if (!days.size) return null;
  const sum = new Map(), wins = new Map(); for (const d of days.values()) { const top = Math.max(...d.values()); for (const [id, s] of d) { sum.set(id, (sum.get(id) || 0) + s); if (s === top && d.size > 1) wins.set(id, (wins.get(id) || 0) + 1); } }
  const ids = [...names.keys()].sort((a, b) => sum.get(b) - sum.get(a)).slice(0, 5), keys = [...days.keys()].sort(byRound).reverse(), shown = allDays ? keys : keys.slice(0, 14);
  const label = k => key[0] === "T" ? "Test " + k.slice(1) : new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(+k.slice(1) * DAY));
  const row = (title, cell, cls) => el("tr", { className: cls || "" }, el("td", { textContent: title }), ...ids.map(id => { const c = cell(id); return el("td", { className: "n" + (c.top ? " top" : ""), textContent: c.t }); }));
  const box = el("div", { className: "history" }, el("h2", { textContent: "Verlauf" }), el("div", { className: "scroll" }, el("table", {},
    el("tr", { className: "head" }, el("td"), ...ids.map(id => el("td", { className: "n" + (id === meId() ? " me" : ""), textContent: names.get(id) }))),
    ...shown.map(k => { const d = days.get(k), top = Math.max(...d.values()); return row(label(k), id => d.has(id) ? { t: fmt(d.get(id)), top: d.size > 1 && d.get(id) === top } : { t: "–" }); }),
    row("Gesamt", id => ({ t: fmt(sum.get(id)) }), "sum"), row("Tagessiege", id => ({ t: wins.get(id) || 0 })))),
    keys.length > shown.length ? el("div", { className: "row" }, el("button", { type: "button", className: "plain", textContent: "Alle " + keys.length + " Tage zeigen", onclick: () => { allDays = true; box.replaceWith(history_(key, withKey)); } })) : null);
  return box;
}
function rank(key) {
  const rows = [{ n: mem.name + " (du)", p: pts(game(key)), b: bonusOn(meId(), key), me: true }, ...others(key)].map(x => ({ ...x, sum: total(x.p) + x.b })).sort((a, b) => b.sum - a.sum), here = new Set(others(key).map(x => x.n.toLowerCase()));
  const known = new Map(); for (const k of Object.keys(mem.friends).filter(k => k[0] === key[0]).sort((a, b) => a.slice(1) - b.slice(1)).slice(-7)) for (const x of others(k)) if (!here.has(x.n.toLowerCase())) known.set(x.n.toLowerCase(), x.n);
  return el("table", {}, ...rows.map((x, i) => el("tr", { className: x.me ? "me" : "" }, el("td", { className: "k", textContent: i + 1 }), el("td", {}, x.n, el("small", { textContent: squares(x.p) + (x.b ? " + " + fmt(x.b) + " Bonus" : "") })), el("td", { className: "n", textContent: fmt(x.sum) }))),
    ...[...known.values()].map(n => el("tr", { className: "open" }, el("td", { className: "k", textContent: "–" }), el("td", { textContent: n }), el("td", { className: "n", textContent: "noch offen" }))));
}
function week(key) {
  const last = +key.slice(1), t = key[0], sums = new Map(), add = (id, n, s, me) => { const x = sums.get(id) || { n, s: 0, c: 0, me }; x.s += s; x.c++; sums.set(id, x); };
  for (let i = last - 6; i <= last; i++) { const k = t + i; if (mem.games[k] && isDone(k)) add(meId(), mem.name + " (du)", total(pts(mem.games[k])) + bonusOn(meId(), k), true); for (const x of others(k)) add("=" + x.n.toLowerCase(), x.n, x.sum, false); }
  return el("table", {}, ...[...sums.values()].sort((a, b) => b.s - a.s).map((x, i) => el("tr", { className: x.me ? "me" : "" }, el("td", { className: "k", textContent: i + 1 }), el("td", {}, x.n, el("small", { textContent: x.c === 1 ? "1 Runde" : x.c + " Runden" })), el("td", { className: "n", textContent: fmt(x.s) }))));
}
/* Bonusfragen auf der Ergebnisseite: beantworten, raten, auflösen */
const toResult = () => { items.clearLayers(); pin = null; task = null; result(); };
const bonusCard = (title, text, ...buttons) => el("section", { className: "bonus" }, el("h2", { textContent: title }), text ? el("p", { textContent: text }) : null, buttons.some(Boolean) ? el("div", { className: "row" }, ...buttons) : null);
const button_ = (cls, textContent, onclick) => el("button", { type: "button", className: cls, textContent, onclick });
function bonusCards(key) {
  if (key[0] !== "D" || !BONUS.length) return [];
  const out = [], now = weekOf(key), open = isSunday(key) ? now : now - 1, ask = askOf("W" + open);
  if (ask && ask.id !== meId()) { const w = "W" + open, mine = mem.bonus[meId()]?.[w], n = nameOf(ask.id);
    out.push(mine ? bonusCard("Bonusfrage über " + n, fmt(mine.p) + " von " + fmt(BONUS_MAX) + " Punkten", button_("plain", "Auflösung ansehen", () => bonusReveal(w))) : bonusCard("Bonusfrage über " + n, "Bis zu " + fmt(BONUS_MAX) + " Extrapunkte für heute. Offen bis Samstag.", button_("main", "Bonusfrage raten", () => bonusGuess(w)))); }
  if (ask && ask.id === meId()) { const got = Object.entries(mem.bonus).filter(([id, x]) => id !== meId() && x["W" + open]).map(([id, x]) => nameOf(id) + ": " + fmt(x["W" + open].p)).join(" · "); out.push(bonusCard("Deine Bonusfrage wird geraten", bonusDef(ask).mine + " " + (got || "Noch hat niemand geraten."))); }
  if (!ask && open >= 2974 && askedId(open) === meId()) out.push(bonusCard("Du bist dran: eine Frage über dich", "Deine Antwort fehlt noch. Sobald sie da ist, raten die anderen.", button_("main", "Frage ansehen", () => bonusAsk("W" + open))));
  if (open !== now) { const w = "W" + now, next = askOf(w), who = next?.id || askedId(now);
    if (who === meId()) out.push(next ? bonusCard("Deine Antwort ist gespeichert", bonusDef(next).mine + " Die anderen raten ab Sonntag.", button_("plain", "Ändern", () => next.c ? bonusOwn(w, next) : bonusAsk(w, next.q))) : bonusCard("Du bist dran: eine Frage über dich", "Die anderen raten deine Antwort ab Sonntag.", button_("main", "Frage ansehen", () => bonusAsk(w))));
    else if (who) out.push(bonusCard("Bonusfrage über " + nameOf(who), (next ? nameOf(who) + " hat eine Frage über sich gestellt. Ab Sonntag könnt ihr sie erraten, für bis zu " + fmt(BONUS_MAX) + " Extrapunkte." : nameOf(who) + " stellt diese Woche eine Frage über sich. Ab Sonntag raten die anderen.") + " Jede Woche ist ein anderer dran.")); }
  return out;
}
const openNote = () => el("p", { className: "warn", textContent: "Achtung: Frage und Antwort liegen unverschlüsselt beim Dienst mantledb.sh. Jeder mit eurem Spiel-Link kann sie lesen. Schreib nichts hinein, was geheim bleiben soll, etwa Adressen, Passwörter oder Antworten auf Sicherheitsfragen." });
const storeAsk = (w, x) => { (mem.asks[w] ??= {})[meId()] = { at: Date.now(), ...x }; mem.dirty = true; save(); toast("Gespeichert"); toResult(); };
const spot = ll => ({ lat: +ll.lat.toFixed(5), lon: +ll.lng.toFixed(5) });
function bonusAsk(w, q) {
  at = ""; const used = new Set(Object.entries(mem.asks).filter(([k]) => k !== w).map(([, x]) => x[meId()]?.q)), ids = BONUS.map((_, i) => i).filter(i => !used.has(i)), from = ((w.slice(1) - 2974) * 3) % BONUS.length;
  q ??= ids.find(i => i >= from) ?? ids[0] ?? 0; const b = BONUS[q], list = b[2] ? sortList(b[2], w + ":" + q, k => k) : null;
  $("panel").replaceChildren(...[el("p", { className: "note", textContent: "Bonusfrage über dich" }), el("h1", { className: "ask", textContent: b[0] }),
    el("p", { textContent: b[2] ? "Ziehe die fünf in deine Reihenfolge. Die anderen müssen sie später treffen." : "Zeig die Stelle auf der Karte. Die anderen müssen sie später finden." }),
    list && el("p", { className: "note end", textContent: b[3] }), list, list && el("p", { className: "note end", textContent: b[4] }),
    el("div", { className: "row" }, button_("main", list ? "Speichern" : "Auf der Karte zeigen", () => list ? storeAsk(w, { q, o: [...list.children].map(r => r.k) }) : onMap("Bonusfrage über dich", b[0], "Stelle speichern", ll => storeAsk(w, { q, ...spot(ll) }), () => bonusAsk(w, q))), button_("plain", "Anderer Vorschlag", () => bonusAsk(w, ids[(ids.indexOf(q) + 1) % ids.length]))),
    el("div", { className: "row" }, button_("plain", "Eigene Frage schreiben", () => bonusOwn(w)), button_("plain", "Zurück", toResult)), openNote()].filter(Boolean)); show("panel");
}
/* Eigene Frage: freier Text, Antwort als Ort, Reihenfolge oder Auswahl */
function bonusOwn(w, old, draft) {
  at = ""; const d = draft || { k: old?.c?.k || "wahl", q: old?.c?.q || "", v: { wahl: ["", "", "", ""], reihe: ["", "", "", "", ""], ...(old?.c?.v ? { [old.c.k]: [...old.c.v, "", "", ""].slice(0, old.c.k === "wahl" ? 4 : 5) } : {}) } };
  const again = () => bonusOwn(w, old, d), KIND = { wahl: ["Text", "Andere wählen aus"], ort: ["Ort", "Nadel auf der Karte"], reihe: ["Reihenfolge", "Fünf Dinge sortieren"] };
  const q = el("textarea", { id: "ownq", rows: 2, maxLength: 120, value: d.q, placeholder: "z. B. Welches Lied kann " + mem.name + " auswendig?", oninput: () => { d.q = q.value; } });
  const field = (i, label, hint) => [el("label", { htmlFor: "own" + i, textContent: label }), el("input", { id: "own" + i, maxLength: 40, autocomplete: "off", value: d.v[d.k][i], placeholder: hint || "", oninput: e => { d.v[d.k][i] = e.target.value; } })];
  const go = () => { const text = d.q.trim().replace(/\s+/g, " "); if (text.length < 3) { toast("Bitte die Frage eintragen"); return q.focus(); }
    if (d.k === "ort") return onMap("Deine eigene Frage", text, "Stelle speichern", ll => storeAsk(w, { c: { q: text, k: "ort" }, ...spot(ll) }), again);
    const v = d.v[d.k].map(t => t.trim().replace(/\s+/g, " ")), full = v.filter(Boolean); if (d.k === "wahl" && !v[0]) return toast("Die richtige Antwort fehlt"); if (d.k === "wahl" && full.length < 2) return toast("Mindestens eine falsche Antwort eintragen"); if (d.k === "reihe" && full.length < 5) return toast("Bitte alle fünf Plätze ausfüllen");
    if (new Set(full.map(t => t.toLowerCase())).size < full.length) return toast("Zwei Einträge sind gleich"); storeAsk(w, { c: { q: text, k: d.k, v: full }, ...(d.k === "reihe" ? { o: [0, 1, 2, 3, 4] } : {}) }); };
  $("panel").replaceChildren(...[el("p", { className: "note", textContent: "Bonusfrage über dich" }), el("h1", { className: "ask", textContent: "Eigene Frage" }), el("label", { htmlFor: "ownq", textContent: "Frage, so wie die anderen sie lesen" }), q,
    el("h2", { textContent: "Art der Antwort" }), el("div", { className: "chips" }, ...Object.entries(KIND).map(([k, [name, sub]]) => el("button", { type: "button", className: "chip", ariaPressed: String(d.k === k), onclick: () => { d.k = k; again(); } }, el("b", { textContent: name }), el("small", { textContent: sub })))),
    ...(d.k === "wahl" ? [...field(0, "Richtige Antwort"), ...field(1, "Falsche Antworten"), ...[2, 3].map(i => el("input", { maxLength: 40, autocomplete: "off", ariaLabel: "Falsche Antwort " + i, value: d.v.wahl[i], placeholder: "freiwillig", style: "margin-top:8px", oninput: e => { d.v.wahl[i] = e.target.value; } }))]
      : d.k === "reihe" ? [0, 1, 2, 3, 4].flatMap(i => field(i, "Platz " + (i + 1))) : [el("p", { style: "margin-top:16px", textContent: "Die Stelle setzt du im nächsten Schritt auf der Karte." })]),
    openNote(), el("div", { className: "row" }, button_("main", d.k === "ort" ? "Auf der Karte zeigen" : "Speichern", go), button_("plain", "Zurück", () => old ? toResult() : bonusAsk(w)))]); show("panel");
}
function onMap(kind, question, label, done, back) {
  task = { done, back }; items.clearLayers(); setPin(null); $("kind").textContent = kind; $("sum").textContent = ""; $("question").textContent = question; $("hint").textContent = "Tippen setzt die Nadel, 2 Sekunden halten gibt direkt ab.";
  $("submit").textContent = label; $("cancel").hidden = false; show("play"); map.invalidateSize(); mini.invalidateSize(); map.fitBounds(germany, { ...pad(), animate: false }); drawMini();
}
$("cancel").onclick = () => { const t = task; task = null; items.clearLayers(); pin = null; t ? t.back() : result(); };
function bonusGuess(w) {
  at = ""; const ask = askOf(w), b = bonusDef(ask), kind = "Bonus · max. " + fmt(BONUS_MAX);
  const store = x => { (mem.bonus[meId()] ??= {})[w] = { ...x, k: round }; mem.dirty = true; save(); post().catch(() => {}); bonusReveal(w); };
  if (b.k === "ort") return onMap(kind, b.text, "Tipp abgeben", ll => { const d = km(ll, [ask.lat, ask.lon]), miss = d < 1 ? 0 : d; store({ lat: +ll.lat.toFixed(5), lon: +ll.lng.toFixed(5), d: +miss.toFixed(3), p: Math.round(BONUS_MAX * Math.exp(-((miss / 100) ** .7))) }); }, result);
  if (b.k === "wahl") { const rnd = seeded(w + ":wahl"), order = b.v.map((_, i) => i).map(i => [rnd(), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    $("panel").replaceChildren(el("p", { className: "note", textContent: kind }), el("h1", { className: "ask", textContent: b.text }), el("p", { textContent: "Ein Tipp zählt sofort." }), el("div", { className: "chips pick" }, ...order.map(i => el("button", { type: "button", className: "chip", onclick: () => store({ i, p: i === 0 ? BONUS_MAX : 0 }) }, el("b", { textContent: b.v[i] })))), el("div", { className: "row" }, button_("plain", "Zurück", toResult))); return show("panel"); }
  const rankOf = k => ask.o.indexOf(k), list = sortList(b.v, w + ":guess", rankOf);
  $("panel").replaceChildren(el("p", { className: "note", textContent: kind }), el("h1", { className: "ask", textContent: b.text }), el("p", { textContent: "Ziehe die fünf in die Reihenfolge, die " + nameOf(ask.id) + " gewählt hat." }), el("p", { className: "note end", textContent: b.up }), list, el("p", { className: "note end", textContent: b.down }),
    el("div", { className: "row" }, button_("main", "Reihenfolge abgeben", () => { const o = [...list.children].map(r => r.k), ok = pairsOk(o.map(rankOf)); store({ o, ok, p: Math.round(BONUS_MAX * Math.max(0, (ok - 4) / 6)) }); }), button_("plain", "Zurück", toResult))); show("panel");
}
function bonusReveal(w) {
  at = ""; const ask = askOf(w), b = bonusDef(ask), x = mem.bonus[meId()][w];
  if (b.k === "wahl") { $("panel").replaceChildren(el("p", { className: "note", textContent: "Auflösung der Bonusfrage" }), el("h1", { className: "ask", textContent: b.text }), el("p", { className: "big", textContent: fmt(x.p) + " Punkte" }),
      el("table", {}, ...b.v.map((t, i) => el("tr", { className: i ? "" : "me" }, el("td", {}, t, i === 0 ? el("small", { textContent: x.p ? "✓ richtig, dein Tipp" : "richtige Antwort" }) : x.i === i ? el("small", { textContent: "dein Tipp" }) : null)))), el("div", { className: "row" }, button_("main", "Zur Rangliste", toResult))); return show("panel"); }
  if (b.k === "reihe") { $("panel").replaceChildren(...[el("p", { className: "note", textContent: "Auflösung der Bonusfrage" }), el("h1", { className: "ask", textContent: b.text }), el("p", { className: "big", textContent: fmt(x.p) + " Punkte" }), x.o ? el("p", { textContent: x.ok + " von 10 Paaren richtig" }) : null, el("p", { className: "note end", textContent: b.up }),
      el("table", {}, ...ask.o.map((k, i) => { const mine = x.o ? x.o.indexOf(k) : -1; return el("tr", {}, el("td", { className: "k", textContent: i + 1 }), el("td", {}, b.v[k], mine < 0 ? null : el("small", { textContent: mine === i ? "✓ richtig" : "bei dir Platz " + (mine + 1) }))); })),
      el("div", { className: "row" }, button_("main", "Zur Rangliste", toResult))].filter(Boolean)); return show("panel"); }
  const goal = L.latLng(ask.lat, ask.lon), mine = x.lat == null ? null : L.latLng(near(L.latLng(x.lat, x.lon), ask.lon)); show("reveal"); items.clearLayers(); pin = null; onNext = toResult;
  L.marker(goal, { icon: icon("goal", 30), interactive: false }).addTo(items);
  if (mine) { L.polyline([mine, goal], { color: "#fff", weight: 3, dashArray: "6 7", interactive: false }).addTo(items); L.marker(mine, { icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 31], html: '<div class="pin"></div>' }), interactive: false }).addTo(items); }
  $("kind").textContent = "Auflösung der Bonusfrage"; $("sum").textContent = ""; $("question").textContent = b.text; $("hint").textContent = ""; $("points").textContent = fmt(x.p) + " Punkte"; $("dist").textContent = mine ? missText(x.d) : ""; $("next").textContent = "Weiter";
  map.fitBounds(L.latLngBounds([mine || goal, goal]), { ...pad(), maxZoom: 14, animate: false });
}
function result() { const key = round; draw(key, true); sync(key).then(() => { if (!$("panel").hidden && round === key && at === "result") draw(key, false); }); }
function draw(key, busy) {
  at = "result";
  const g = game(key), p = pts(g), all = total(p) + bonusOn(meId(), key), test = key[0] === "T", scroll = $("panel").scrollTop;
  const text = "Allesterwinski " + (test ? titleOf(key) : new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(+key.slice(1) * DAY))) + " " + squares(p) + " " + fmt(all) + " Pkt\nMitspielen: " + location.origin + location.pathname + "?r=" + mem.code;
  const share = async () => { try { if (navigator.share) return await navigator.share({ text }); } catch (e) { if (e.name === "AbortError") return; } location.href = "https://wa.me/?text=" + encodeURIComponent(text); };
  $("panel").replaceChildren(...[
    el("p", { textContent: titleOf(key) }), el("p", { className: "big", textContent: fmt(all) + " Punkte" }), el("p", { textContent: squares(p) + (all > total(p) ? " + " + fmt(all - total(p)) + " Bonus" : "") }),
    el("h2", { textContent: test ? "Rangliste dieses Testlaufs" : "Rangliste heute" }), rank(key),
    el("p", { className: "note", style: "margin-top:8px", textContent: busy ? "Ergebnisse werden geladen …" : !netOk ? "Rangliste gerade nicht erreichbar. Dein Ergebnis ist gespeichert und wird beim nächsten Öffnen gesendet. (" + netWhy + ")" : others(key).length ? "" : "Noch kein Ergebnis von Freunden." }),
    el("div", { className: "row" }, el("button", { type: "button", className: "main", textContent: "Ergebnis teilen", onclick: share }), el("button", { type: "button", className: "plain", textContent: "Aktualisieren", onclick: result })),
    ...bonusCards(key),
    el("h2", { textContent: "Deine Tipps" }), el("table", {}, ...puzzlesOf(key).map((q, i) => el("tr", {}, el("td", {}, q.s, el("small", { textContent: g.r[i].d == null && g.r[i].ok == null ? "Auf einem anderen Gerät gespielt" : q.k === "so" ? g.r[i].ok + " von 10 Paaren richtig" : q.a + " · " + missText(g.r[i].d) }), wikiLink(q)), el("td", { className: "n", textContent: fmt(p[i]) })))),
    el("h2", { textContent: test ? "Alle Testläufe" : "Letzte 7 Tage" }), week(key),
    history_(key, true),
    wishList(),
    test ? el("div", {}, el("h2", { textContent: "Testmodus" }), el("p", { className: "note", textContent: "Alle sehen im selben Testlauf dieselben Rätsel. Neue Wünsche wirken ab dem nächsten Testlauf, den noch niemand geöffnet hat. Nach dem Launch gibt es täglich um Mitternacht vier neue." }), el("div", { className: "row" },
      mem.run < TEST_RUNS ? el("button", { type: "button", className: "main", textContent: "Testlauf " + (mem.run + 1) + " starten", onclick: () => { mem.run++; save(); round = roundKey(); begin(); } }) : el("p", { textContent: "Alle Testläufe sind gespielt." }),
      el("button", { type: "button", className: "plain", textContent: "Diesen wiederholen", onclick: () => { delete mem.games[key]; delete mem.sent[key]; save(); begin(); } }))) : el("p", { className: "note", style: "margin-top:24px", textContent: "Die nächsten vier Fragen kommen um Mitternacht." })
  ].filter(Boolean)); show("panel"); if (!busy) $("panel").scrollTop = scroll;
}
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (roundKey() !== round && !playing) open(); else if (at === "result" && !$("panel").hidden) result(); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
open();
})();
