"use strict";
/* Wo war das? – tägliches Ortsrätsel. Ablauf: start -> (raten -> auflösen) x 3 -> Ergebnis mit Rangliste */
(() => {
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const fmt = n => new Intl.NumberFormat("de-DE").format(n);
const kmText = d => (d < 1 ? fmt(Math.round(d * 100) * 10) + " m" : fmt(d < 10 ? Math.round(d * 10) / 10 : Math.round(d)) + " km");
const DAY = 864e5, dayNo = iso => Date.parse(iso + "T00:00Z") / DAY;
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());   // JJJJ-MM-TT

/* Speicher auf dem Gerät */
const KEY = "wo-war-das-v1";
let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* leer beginnen */ }
mem = { name: "", code: "", run: 1, games: {}, friends: {}, sent: {}, ...mem };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* privater Modus */ } };

/* Rundencode aus dem Link (?r=...). Er bleibt in der Adresse, damit die App vom Home-Bildschirm ihn kennt */
const clean = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
const urlCode = clean(new URLSearchParams(location.search).get("r"));
if (urlCode) mem.code = urlCode;
const keepUrl = () => { if (mem.code) history.replaceState(null, "", location.pathname + "?r=" + mem.code); };
keepUrl(); save();

/* Runden: Testlauf "T3" oder Tag "D20829" */
const isLive = () => !!CFG.launch && today() >= CFG.launch;
const TEST_RUNS = Math.floor(WWD.tests.length / 2);
const roundKey = () => isLive() ? "D" + dayNo(today()) : "T" + mem.run;
const puzzlesOf = key => { const n = +key.slice(1), at = (a, i) => a[((i % a.length) + a.length) % a.length];
  const raw = key[0] === "T" ? [at(WWD.tests, (n - 1) * 2), at(WWD.tests, (n - 1) * 2 + 1), at(WWD.testsBerlin, n - 1)]
    : (() => { const i = n - dayNo(CFG.launch), five = Math.floor(i / 5), r = i % 5, w = five * 14 + r * 3; return r === 4 ? [at(WWD.world, w), at(WWD.world, w + 1), at(WWD.berlin, five)] : [0, 1, 2].map(k => at(WWD.world, w + k)); })();
  return raw.map(([k, q, s, lat, lon, a]) => ({ k, q, s, lat, lon, a })); };
const titleOf = key => key[0] === "T" ? "Testlauf " + key.slice(1) : new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(+key.slice(1) * DAY));
const KIND = { c: "Stadt", e: "Ereignis", o: "Ort", t: "Tierart", b: "Berlin" };
const game = key => mem.games[key] ??= { r: [], seen: 0 };
const total = p => p.reduce((a, b) => a + b, 0), pts = g => g.r.map(x => x.p);
const squares = p => p.map(x => x >= 800 ? "🟩" : x >= 400 ? "🟨" : "🟥").join("");

/* Rangliste: jede App meldet ihre letzten 7 Runden an die gemeinsame Runde und merkt sich die der anderen */
const okPts = p => Array.isArray(p) && p.length === 3 && p.every(x => Number.isInteger(x) && x >= 0 && x <= 1000);
const okKey = k => /^(T\d{1,3}|D\d{5})$/.test(k);
const topic = () => CFG.server + "wo-war-das-" + mem.code;
const doneKeys = () => Object.keys(mem.games).filter(k => mem.games[k].r.length === 3);
const timed = (url, opt = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(t)); };
let netOk = true;
async function send(key) {
  if (!mem.code || !mem.name || mem.sent[key] === mem.name || game(key).r.length < 3) return;
  const h = Object.fromEntries(doneKeys().filter(k => k[0] === key[0]).sort((a, b) => a.slice(1) - b.slice(1)).slice(-7).map(k => [k, pts(mem.games[k])]));
  const body = JSON.stringify({ v: 1, n: mem.name, at: Date.now(), h });
  const now = await timed(topic(), { method: "POST", body }); if (!now.ok) throw new Error("HTTP " + now.status);
  mem.sent[key] = mem.name; save();
  timed(topic() + "?delay=11h", { method: "POST", body }).catch(() => {});   // zweite Kopie: der Dienst löscht nach 12 Stunden
}
async function pull() {
  if (!mem.code) return;
  const res = await timed(topic() + "/json?poll=1&since=all&sched=1", { cache: "no-store" }); if (!res.ok) throw new Error("HTTP " + res.status);
  for (const line of (await res.text()).split("\n")) { try {
    const m = JSON.parse(JSON.parse(line).message), n = String(m.n || "").trim().slice(0, 16); if (m.v !== 1 || !n || typeof m.h !== "object") continue;
    for (const [k, p] of Object.entries(m.h)) { if (!okKey(k) || !okPts(p)) continue; const all = mem.friends[k] ??= {}, id = "=" + n.toLowerCase(), at = Number(m.at) || 0; if (!all[id] || at >= all[id].at) all[id] = { n, p, at }; }
  } catch { /* keine Ergebniszeile */ } }
  const keys = Object.keys(mem.friends).filter(k => k[0] === "D").sort(); for (const k of keys.slice(0, -40)) delete mem.friends[k];
  save();
}
async function sync(key) { try { await send(key); await pull(); netOk = true; } catch { netOk = false; } }
const meId = () => "=" + mem.name.toLowerCase();
const others = key => Object.entries(mem.friends[key] || {}).filter(([id]) => id !== meId()).map(([, x]) => ({ n: x.n, p: x.p, sum: total(x.p) }));

/* Karte */
const world = [[-58, -170], [74, 180]], berlin = [[52.33, 13.08], [52.68, 13.77]];
const SRC = [
  ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxNativeZoom: 18, attribution: "Bilder: Esri, Maxar, Earthstar Geographics" }],
  ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg", { maxNativeZoom: 15, attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> von EOX (Copernicus-Daten 2020)' }]
];
let src = 0; const layers = [];
const addTiles = (m, main) => { const make = () => { const [url, o] = SRC[src]; let bad = 0, good = 0;
    const l = L.tileLayer(url, { maxZoom: 18, detectRetina: main, ...o }).addTo(m);
    if (main) l.on("tileload", () => good++).on("tileerror", () => { if (++bad > 5 && bad > good && src === 0) { src = 1; for (const x of layers) { x.now.remove(); x.now = x.make(); } toast("Bildquelle gewechselt"); } });
    return l; }; const x = { make }; x.now = make(); layers.push(x); };
const map = L.map("map", { zoomControl: false, minZoom: 1, maxZoom: 18, zoomSnap: 0, zoomDelta: 1, wheelPxPerZoomLevel: 100, worldCopyJump: true, tapHold: false, doubleTapZoom: true, maxBounds: [[-86, -Infinity], [86, Infinity]], maxBoundsViscosity: 1 });
map.attributionControl.setPrefix(false); map.fitBounds(world); addTiles(map, true);
const mini = L.map("mini", { zoomControl: false, attributionControl: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, tapHold: false, zoomSnap: 0, fadeAnimation: false, zoomAnimation: false });
mini.setView([20, 10], 0); addTiles(mini, false);
const frame = L.rectangle([[0, 0], [1, 1]], { color: "#FF7A66", weight: 2, fill: true, fillOpacity: .15, interactive: false }).addTo(mini);
const drawMini = () => { if ($("mini").hidden) return; mini.setView(map.getCenter(), Math.max(0, Math.min(map.getZoom() - 4, 9)), { animate: false }); frame.setBounds(map.getBounds()); };
map.on("move zoom", drawMini);
const pad = () => ({ paddingTopLeft: [40, 150], paddingBottomRight: [40, 120] });
const icon = (cls, size, html = "") => L.divIcon({ className: cls, iconSize: [size, size], html });
const items = L.layerGroup().addTo(map);
let pin = null, saved = [null, null, null], round = "", puzzles = [], idx = 0, playing = false;

const toast = text => { const t = $("toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2600); };
const show = view => { playing = view === "play"; document.body.classList.toggle("playing", playing); $("top").hidden = view === "panel"; $("play").hidden = view !== "play"; $("mini").hidden = view !== "play"; $("reveal").hidden = view !== "reveal"; $("panel").hidden = view !== "panel"; if (view === "panel") $("panel").scrollTop = 0; };
const wrap = ll => L.latLng(ll.lat, ((ll.lng + 180) % 360 + 360) % 360 - 180);

/* Merkpunkte A, B, C: Ausschnitt speichern und wieder hinspringen */
const flags = L.layerGroup().addTo(map);
const drawMarks = () => { const box = $("marks"); box.replaceChildren(); flags.clearLayers();
  saved.forEach((v, i) => { const name = "ABC"[i];
    box.append(el("button", { type: "button", textContent: name, className: v ? "set" : "", ariaLabel: v ? "Zu Merkpunkt " + name : "Ausschnitt als " + name + " merken", onclick: () => {
      if (v) map.setView(v.at, v.zoom, { animate: true }); else { saved[i] = { at: map.getCenter(), zoom: map.getZoom() }; toast(name + " gemerkt. Erneut tippen springt hierher zurück."); drawMarks(); } } }));
    if (v) L.marker(v.at, { icon: icon("flag", 26, name), interactive: false }).addTo(flags); });
  if (saved.some(Boolean)) box.append(el("button", { type: "button", textContent: "×", className: "clear", ariaLabel: "Merkpunkte löschen", onclick: () => { saved = [null, null, null]; drawMarks(); } })); };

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
const near = (ll, ref) => { let lon = ll.lng; while (lon - ref > 180) lon -= 360; while (lon - ref < -180) lon += 360; return [ll.lat, lon]; };

function play() {
  const g = game(round); idx = g.r.length; if (idx >= 3) return result();
  const p = puzzles[idx]; items.clearLayers(); setPin(null); saved = [null, null, null]; drawMarks();
  $("kind").textContent = KIND[p.k] + " · " + (idx + 1) + " von 3"; $("sum").textContent = (round[0] === "T" ? "Testlauf " + round.slice(1) + " · " : "") + fmt(total(pts(g))) + " Pkt";
  $("question").textContent = p.q; $("hint").textContent = idx === 0 ? "2 Sekunden halten gibt den Tipp ab. Mit A, B, C merkst du dir Ausschnitte." : "";
  show("play"); map.invalidateSize(); mini.invalidateSize(); map.fitBounds(p.k === "b" ? berlin : world, { ...(p.k === "b" ? pad() : {}), animate: false }); drawMini();
}
function guess(ll) {
  if (!playing) return; ll = wrap(ll); const p = puzzles[idx], g = game(round), d = km(ll, [p.lat, p.lon]);
  g.r.push({ lat: +ll.lat.toFixed(5), lon: +ll.lng.toFixed(5), d: +d.toFixed(3), p: Math.round(1000 * Math.exp(-d / CFG.km[p.k])) }); save(); reveal(idx);
}
function reveal(i) {
  const p = puzzles[i], x = game(round).r[i], goal = L.latLng(p.lat, p.lon), mine = L.latLng(near(L.latLng(x.lat, x.lon), p.lon));
  show("reveal"); items.clearLayers(); saved = [null, null, null]; drawMarks(); pin = null;
  L.polyline([mine, goal], { color: "#fff", weight: 3, dashArray: "6 7", interactive: false }).addTo(items);
  L.marker(goal, { icon: icon("goal", 30), interactive: false }).addTo(items);
  L.marker(mine, { icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 31], html: '<div class="pin"></div>' }), interactive: false }).addTo(items);
  $("kind").textContent = "Lösung · " + (i + 1) + " von 3"; $("sum").textContent = fmt(total(pts(game(round)))) + " Pkt"; $("question").textContent = p.a; $("hint").textContent = p.k === "c" ? "" : p.q;
  $("points").textContent = fmt(x.p) + " Punkte"; $("dist").textContent = kmText(x.d) + " daneben"; $("next").textContent = i === 2 ? "Zum Ergebnis" : "Weiter";
  map.fitBounds(L.latLngBounds([mine, goal]), { ...pad(), maxZoom: p.k === "b" ? 15 : 9, animate: false });
}
$("submit").onclick = () => pin && guess(pin.getLatLng());
$("next").onclick = () => { const g = game(round); g.seen = g.r.length; save(); g.r.length >= 3 ? result() : play(); };
const overview = () => map.flyToBounds(puzzles[idx]?.k === "b" ? berlin : world, { duration: .6 });
$("mini").onclick = overview; $("mini").onkeydown = e => { if (e.key === "Enter" || e.key === " ") overview(); };

/* Startseite und Ergebnis */
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function open() {   // passende Ansicht für die aktuelle Runde
  round = roundKey(); puzzles = puzzlesOf(round); const g = game(round);
  if (!mem.name || !mem.code) return start(); if (g.r.length > (g.seen || 0)) return reveal(g.r.length - 1); if (g.r.length >= 3) return result(); start();
}
function start() {
  const g = game(round), body = $("panel"), nameIn = el("input", { id: "name", maxLength: 16, value: mem.name, autocomplete: "nickname", enterKeyHint: "go" }), codeIn = mem.code ? null : el("input", { id: "code", maxLength: 40, autocapitalize: "none" });
  const go = () => { const n = nameIn.value.trim().replace(/\s+/g, " "), c = codeIn ? clean(codeIn.value) : mem.code; if (!n) { toast("Bitte einen Spitznamen eintragen"); return nameIn.focus(); } if (c.length < 8) { toast("Der Rundencode fehlt oder ist zu kurz"); return codeIn.focus(); } mem.name = n; mem.code = c; keepUrl(); save(); play(); };
  nameIn.onkeydown = e => { if (e.key === "Enter") go(); };
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  body.replaceChildren(...[
    round[0] === "T" ? el("span", { className: "badge", textContent: titleOf(round) }) : null,
    el("h1", { textContent: "Wo war das?" }),
    el("p", { textContent: "Drei Orte auf der Satellitenkarte finden. Je näher dein Tipp liegt, desto mehr Punkte." }),
    installed() ? null : el("div", {}, el("h2", { textContent: "Zuerst als App ablegen" }), ios
      ? el("ol", {}, el("li", { textContent: "In Safari auf „Teilen“ tippen." }), el("li", { textContent: "„Zum Home-Bildschirm“ wählen." }), el("li", { textContent: "Das Symbol „Wo war das?“ öffnen und dort spielen." }))
      : el("p", { textContent: "Im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen." }),
      el("p", { className: "note", textContent: "Browser und App speichern getrennt. Spiel deshalb immer am selben Ort." })),
    el("label", { htmlFor: "name", textContent: "Spitzname" }), nameIn,
    codeIn ? el("label", { htmlFor: "code", textContent: "Rundencode" }) : null, codeIn,
    el("div", { className: "row" }, el("button", { type: "button", className: "main", textContent: g.r.length ? "Weiterspielen" : "Spielen", onclick: go })),
    el("p", { className: "note", style: "margin-top:20px", textContent: "Spitzname und Punkte gehen an den öffentlichen Dienst ntfy.sh. Wer den Link der Runde hat, kann sie sehen." })
  ].filter(Boolean)); show("panel");
}
function rank(key) {
  const rows = [{ n: mem.name + " (du)", p: pts(game(key)), me: true }, ...others(key)].map(x => ({ ...x, sum: total(x.p) })).sort((a, b) => b.sum - a.sum), here = new Set(others(key).map(x => x.n.toLowerCase()));
  const known = new Map(); for (const k of Object.keys(mem.friends).filter(k => k[0] === key[0]).sort((a, b) => a.slice(1) - b.slice(1)).slice(-7)) for (const x of others(k)) if (!here.has(x.n.toLowerCase())) known.set(x.n.toLowerCase(), x.n);
  return el("table", {}, ...rows.map((x, i) => el("tr", { className: x.me ? "me" : "" }, el("td", { className: "k", textContent: i + 1 }), el("td", {}, x.n, el("small", { textContent: squares(x.p) })), el("td", { className: "n", textContent: fmt(x.sum) }))),
    ...[...known.values()].map(n => el("tr", { className: "open" }, el("td", { className: "k", textContent: "–" }), el("td", { textContent: n }), el("td", { className: "n", textContent: "noch offen" }))));
}
function week(key) {
  const last = +key.slice(1), t = key[0], sums = new Map(), add = (id, n, s, me) => { const x = sums.get(id) || { n, s: 0, c: 0, me }; x.s += s; x.c++; sums.set(id, x); };
  for (let i = last - 6; i <= last; i++) { const k = t + i; if (mem.games[k]?.r.length === 3) add(meId(), mem.name + " (du)", total(pts(mem.games[k])), true); for (const x of others(k)) add("=" + x.n.toLowerCase(), x.n, x.sum, false); }
  return el("table", {}, ...[...sums.values()].sort((a, b) => b.s - a.s).map((x, i) => el("tr", { className: x.me ? "me" : "" }, el("td", { className: "k", textContent: i + 1 }), el("td", {}, x.n, el("small", { textContent: x.c === 1 ? "1 Runde" : x.c + " Runden" })), el("td", { className: "n", textContent: fmt(x.s) }))));
}
function result() { const key = round; draw(key, true); sync(key).then(() => { if (!$("panel").hidden && round === key && game(key).r.length === 3) draw(key, false); }); }
function draw(key, busy) {
  const g = game(key), p = pts(g), test = key[0] === "T", scroll = $("panel").scrollTop;
  const text = "Wo war das? " + (test ? titleOf(key) : new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(+key.slice(1) * DAY))) + " " + squares(p) + " " + fmt(total(p)) + " Pkt";
  const share = async () => { try { if (navigator.share) return await navigator.share({ text }); } catch (e) { if (e.name === "AbortError") return; } location.href = "https://wa.me/?text=" + encodeURIComponent(text); };
  $("panel").replaceChildren(...[
    el("p", { textContent: titleOf(key) }), el("p", { className: "big", textContent: fmt(total(p)) + " Punkte" }), el("p", { textContent: squares(p) }),
    el("h2", { textContent: test ? "Rangliste dieses Testlaufs" : "Rangliste heute" }), rank(key),
    el("p", { className: "note", style: "margin-top:8px", textContent: busy ? "Ergebnisse werden geladen …" : !netOk ? "Rangliste gerade nicht erreichbar. Dein Ergebnis ist gespeichert und wird beim nächsten Öffnen gesendet." : others(key).length ? "" : "Noch kein Ergebnis von Freunden." }),
    el("div", { className: "row" }, el("button", { type: "button", className: "main", textContent: "Ergebnis teilen", onclick: share }), el("button", { type: "button", className: "plain", textContent: "Aktualisieren", onclick: result })),
    el("h2", { textContent: "Deine Tipps" }), el("table", {}, ...puzzlesOf(key).map((q, i) => el("tr", {}, el("td", {}, q.s, el("small", { textContent: q.a + " · " + kmText(g.r[i].d) + " daneben" })), el("td", { className: "n", textContent: fmt(p[i]) })))),
    el("h2", { textContent: test ? "Alle Testläufe" : "Letzte 7 Tage" }), week(key),
    test ? el("div", {}, el("h2", { textContent: "Testmodus" }), el("p", { className: "note", textContent: "Alle sehen im selben Testlauf dieselben Rätsel. Nach dem Launch gibt es täglich um Mitternacht drei neue." }), el("div", { className: "row" },
      mem.run < TEST_RUNS ? el("button", { type: "button", className: "main", textContent: "Testlauf " + (mem.run + 1) + " starten", onclick: () => { mem.run++; save(); round = roundKey(); puzzles = puzzlesOf(round); play(); } }) : el("p", { textContent: "Alle Testläufe sind gespielt." }),
      el("button", { type: "button", className: "plain", textContent: "Diesen wiederholen", onclick: () => { delete mem.games[key]; delete mem.sent[key]; save(); play(); } }))) : el("p", { className: "note", style: "margin-top:24px", textContent: "Die nächsten drei Rätsel kommen um Mitternacht." })
  ].filter(Boolean)); show("panel"); if (!busy) $("panel").scrollTop = scroll;
}
document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (roundKey() !== round && !playing) open(); else if (!$("panel").hidden && mem.name && game(round).r.length === 3) result(); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
open();
})();
