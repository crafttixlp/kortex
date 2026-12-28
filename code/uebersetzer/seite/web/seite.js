// Anzeige der Mitlese-Seite. Gedacht, übersetzt und gelernt wird in Python (rufe).
{
const $ = id => document.getElementById(id), SPEICHER = "kortex-woerter-v1";
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
let rufe = null;

// --- Speichern: Datenbank der Seite, dazu eine Kopie im Browser für alles, was noch nicht angekommen ist ---
let woerter = {}, wartet = {}, db = null, lokal = true;      // name -> {name, text, t}; wartet: name -> Eintrag oder null (löschen)
try { const d = JSON.parse(localStorage.getItem(SPEICHER) || "{}"); woerter = d.woerter || {}; wartet = d.wartet || {}; } catch { lokal = false; }
const liste = () => Object.values(woerter).filter(x => x && typeof x.name === "string" && typeof x.text === "string").sort((a, b) => (a.t || 0) - (b.t || 0));
function merke() { try { localStorage.setItem(SPEICHER, JSON.stringify({ woerter, wartet })); lokal = true; } catch { lokal = false; } zeigeOrt(); }
function zeigeOrt() {
  const n = Object.keys(wartet).length;
  $("ort").textContent = db && !n ? "Deine Wörter sind online bei dieser Seite gespeichert." : lokal ? "Deine Wörter sind gerade nur in diesem Browser gespeichert." : "Dein Browser speichert hier nicht. Beim Schließen sind neue Wörter weg.";
}
let schickt = false;
async function schicke() {
  if (!db || schickt) return; schickt = true;
  try {
    for (let n; (n = Object.keys(wartet)[0]) !== undefined;) {
      const x = wartet[n], d = db.doc("woerter/" + n);
      if (x) await d.set({ name: x.name, text: x.text, t: x.t }); else await d.delete();
      if (wartet[n] === x) delete wartet[n];
    }
  } catch (e) { console.error(e); setTimeout(schicke, 15000); }
  schickt = false; merke();
}
function aendere(name, text) {
  if (text) woerter[name] = { name, text, t: Date.now() }; else delete woerter[name];
  wartet[name] = woerter[name] || null; merke(); schicke(); return wende();
}
async function verbinde() {
  db = await window.claude?.use?.("db") || null; if (!db) return zeigeOrt();
  db.collection("woerter").onSnapshot(s => {
    if (s.metadata?.fromCache) return;
    const da = {}; for (const d of s.docs) { const x = d.data(); da[x.name] = { name: x.name, text: x.text, t: x.t }; }
    for (const [n, x] of Object.entries(wartet)) if (x) da[n] = x; else delete da[n];
    const gleich = JSON.stringify(Object.entries(da).sort()) === JSON.stringify(Object.entries(woerter).sort());
    woerter = da; merke(); if (!gleich && rufe) { wende(); if (!stufe && !$("antwort").value) frage(); }
  }, e => { console.error(e); db = null; zeigeOrt(); });
  schicke(); zeigeOrt();
}
const ruf = (n, ...a) => rufe(n, ...a.map(x => JSON.stringify(x)));

// --- Gedanken ---
const ART = { vorhaben: "Plan", erlebnis: "Erlebt", regel: "Gelernt", gefahr: "Gefahr", lage: "Lage", frage: "Frage", wissen: "Wissen",
  wieso: "Grübelt", erinnerung: "Erinnert", vermutung: "Vermutet", ratlos: "Ratlos", einfall: "Einfall", einsicht: "Einsicht", bestaetigt: "Stimmt", widerlegt: "Irrtum", schreck: "Schreck" };
let strom = [], laeuft = false, takt = 0, reihe = [];
const fakten = d => Object.entries(d || {}).map(([k, n]) => `${k} ${Math.round(n * 100) / 100}`).join(", ");
const roh = g => [g.ziel && `ziel ${g.ziel}`, g.ausprobieren && `neugier ${g.ausprobieren}`, g.schritte?.length && g.schritte.join(" → "), g.ding, g.handlung, g.an && `wie ${g.an}`, g.wozu?.length && `für ${g.wozu.join(", ")}`, g.ok === true ? "ja" : g.ok === false ? "nein" : "",
  fakten(g.aenderung), g.braucht && Object.keys(g.braucht).length ? "braucht " + fakten(g.braucht) : "", g.bringt && Object.keys(g.bringt).length ? "bringt " + fakten(g.bringt) : "", g.risiko && `risiko ${g.risiko.toFixed(2)}`].filter(Boolean).join(" | ");
function satz(text, ziel) {                                 // „unbekannte Wörter“ zum Antippen
  ziel.replaceChildren(...text.split(/(„[^“]+“)/).map(t => {
    if (t[0] !== "„") return document.createTextNode(t);
    const b = el("button", t, "luecke"); b.type = "button"; b.onclick = () => { halt(); frage(t.slice(1, -1).replaceAll(" ", "_")); location.hash = "#woerter"; }; return b; }));
}
function zeile(x) {
  const li = el("li", null, x.g.art), d = el("div"), p = el("p"); satz(x.satz, p); d.append(p, el("code", roh(x.g))); li.append(el("span", ART[x.g.art] || x.g.art), d); return li;
}
function zeigeStrom() { $("strom").replaceChildren(...strom.map(zeile)); $("leer").hidden = strom.length > 0; }
let vorn = null;
function zeige(x) {
  if (vorn) { strom.unshift(vorn); $("strom").prepend(zeile(vorn)); if (strom.length > 80) { strom.pop(); $("strom").lastChild.remove(); } $("leer").hidden = true; }
  vorn = x; satz(x.satz, $("jetzt"));
}
function denke() {
  if (!laeuft) return;
  try {
    if (!reihe.length) {
      const s = ruf("schritt"); reihe = s.gedanken;
      $("zahlen").textContent = `Tag ${s.tag}, Schritt ${s.nr}, Leben ${Math.round(100 * Math.max(0, s.leben))} %, satt ${Math.round(100 * s.hunger)} %`;
      if (s.ziel) { reihe.forEach(zeige); reihe = []; halt(); $("start").disabled = true; $("zahlen").textContent = `Er hat den Enderdrachen nach ${s.nr} Schritten besiegt.`; return; }
    }
    zeige(reihe.shift());
  } catch (e) { console.error(e); halt(); $("zahlen").textContent = "Hier ist etwas schiefgegangen. Bitte starte ein neues Leben."; return; }
  takt = setTimeout(denke, +$("tempo").value);
}
function halt() { laeuft = false; clearTimeout(takt); $("start").textContent = "Start"; }
$("start").onclick = () => { if (laeuft) return halt(); laeuft = true; $("start").textContent = "Pause"; denke(); };
function neuesLeben() { halt(); ruf("leben", 100000 + Math.floor(Math.random() * 900000)); strom = []; reihe = []; vorn = null; zeigeStrom(); $("start").disabled = false; $("jetzt").textContent = "Drück auf Start, dann denkt er los."; $("zahlen").textContent = "Er weiß am Anfang nichts und probiert alles aus. Sein Ziel ist der Enderdrache."; }
$("neu").onclick = neuesLeben;
$("roh").onchange = e => $("strom").classList.toggle("roh", e.target.checked);

// --- Wörter ---
let jetztFrage = null, stufe = "", halb = "", ohne = [], stand = null;
function wende() {                                          // neues Wörterbuch: Stand, Liste und alte Gedanken erneuern
  const vor = stand; stand = ruf("setze", liste());
  $("stand").textContent = `Er kennt ${stand.kennt} von ${stand.von} Minecraft-Gegenständen`; $("anteil").style.width = 100 * stand.kennt / stand.von + "%";
  const alle = [vorn, ...reihe, ...strom].filter(Boolean); if (alle.length) { const neu = ruf("sage", alle.map(x => x.g)); alle.forEach((x, i) => { x.satz = neu[i]; }); if (vorn) satz(vorn.satz, $("jetzt")); zeigeStrom(); }
  const l = liste().reverse(); $("keine").hidden = l.length > 0;
  $("liste").replaceChildren(...l.map(x => { const li = el("li"), a = el("button", "Ändern", "link"), w = el("button", "Löschen", "link"); a.onclick = () => { frage(x.name); $("antwort").value = x.text; scrollTo(0, 0); $("antwort").focus(); }; w.onclick = () => { aendere(x.name, null); $("nun").textContent = `„${x.name.replaceAll("_", " ")}“ ist gelöscht.`; }; li.append(el("p", `${x.name.replaceAll("_", " ")}: ${x.text}`), a, w); return li; }));
  return vor ? stand.kennt - vor.kennt : 0;
}
function stelle(neu, text, tipp) { stufe = neu; $("fragetext").textContent = text; $("antwort").value = ""; $("antwort").placeholder = tipp; $("wahl").replaceChildren(); $("form").hidden = false; }
function frage(name) {
  jetztFrage = name ? { name } : ruf("frage", ohne); const f = jetztFrage;
  if (!f) { stelle("", "Gerade fehlt ihm kein Wort.", ""); $("form").hidden = true; $("wozu").textContent = ohne.length ? "Übersprungene Wörter kommen beim nächsten Öffnen wieder." : ""; return; }
  stelle("", `Wie heißt „${f.name.replaceAll("_", " ")}“ auf Deutsch?`, "zum Beispiel: die Tür");
  $("wozu").textContent = f.gedanke ? `Das Wort fehlte ihm schon ${f.oft}-mal in seinen Gedanken.` : f.oft > 1 ? `Das hilft bei bis zu ${f.oft} Gegenständen` + (f.beispiele?.length ? `, etwa ${f.beispiele.map(b => b.replaceAll("_", " ")).join(", ")}.` : ".") : "";
}
function fertig(text) {
  const n = jetztFrage.name, plus = aendere(n, text);
  $("nun").textContent = `Danke! „${n.replaceAll("_", " ")}“ heißt jetzt ${text.split(",")[0]}.` + (plus > 1 ? ` Damit versteht er ${plus} Gegenstände mehr.` : "");
  frage();
}
function pruefe(text) {
  const d = ruf("deute", text);
  if (d.unklar === "wort") return;
  if (!d.unklar) return fertig(d.text);
  halb = d.text;
  if (d.unklar === "artikel") {
    stelle("artikel", `Heißt es der, die oder das ${halb}?`, ""); $("form").hidden = true;
    $("wahl").replaceChildren(...["der", "die", "das"].map(a => { const b = el("button", `${a} ${halb}`); b.onclick = () => pruefe(`${a} ${halb}`); return b; }));
  } else {
    stelle("mehrzahl", `${halb}: Wie heißen mehrere davon?`, "zum Beispiel: Türen");
    const b = el("button", "Zählt man nicht (wie Holz)"); b.onclick = () => fertig(halb); $("wahl").replaceChildren(b);
  }
}
$("form").onsubmit = e => {
  e.preventDefault(); const t = $("antwort").value.trim(); if (!t || !rufe || !jetztFrage) return;
  try { if (stufe === "mehrzahl") fertig(`${halb}, ${t.replace(/^die\s+/i, "").replaceAll(",", "")}`); else pruefe(t); } catch (x) { console.error(x); $("nun").textContent = "Das habe ich nicht verstanden. Schreib es bitte so: die Tür"; }
};
$("weiter").onclick = () => { if (jetztFrage) ohne.push(jetztFrage.name); $("nun").textContent = ""; frage(); };

// --- Laden ---
function ansicht() {
  const w = location.hash === "#woerter";
  for (const a of document.querySelectorAll("nav a")) a.hash === (w ? "#woerter" : "#gedanken") ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  if (!rufe) return; $("gedanken").hidden = w; $("woerter").hidden = !w; scrollTo(0, 0);
  if (w) { halt(); if (!stufe && !$("antwort").value && (!jetztFrage || jetztFrage.oft)) frage(); }
}
addEventListener("hashchange", ansicht); ansicht();
async function lade() {
  const GROSS = { "pyodide.asm.wasm": 8647684, "bibliothek.json": 2672784, "kern.json": 160000 }, da = {}, summe = Object.values(GROSS).reduce((a, b) => a + b);
  const hole = async n => {
    const a = await fetch(n); if (!a.ok) throw Error(n + " " + a.status);
    const l = a.body.getReader(), teile = []; da[n] = 0;
    for (let r; !(r = await l.read()).done;) { teile.push(r.value); da[n] += r.value.length; $("balken").style.width = Math.min(96, 96 * Object.values(da).reduce((x, y) => x + y) / summe) + "%"; }
    return new Blob(teile);
  };
  const [, bib, kern] = await Promise.all(Object.keys(GROSS).map(hole));
  $("ladetext").textContent = "Kortex wacht auf";
  const url = URL.createObjectURL(KortexPython.packe(JSON.parse(await bib.text())));
  const py = await loadPyodide({ indexURL: new URL(".", document.baseURI).href, stdLibURL: url, stdout: () => {} });
  rufe = KortexPython.starteKortex(py, JSON.parse(await kern.text()));
  neuesLeben(); wende(); $("laden").hidden = true; ansicht(); if (!jetztFrage) frage();
  const alt = halbfertig; if (alt?.name) { frage(alt.name); $("antwort").value = alt.text || ""; }
}
let halbfertig = null; const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ name: $("antwort").value && !stufe ? jetztFrage?.name : null, text: $("antwort").value }));
const mit = d => { halbfertig = d || null; }; hot?.ready ? hot.ready(mit) : mit(hot?.data);
zeigeOrt(); verbinde().catch(e => { console.error(e); db = null; zeigeOrt(); });
lade().catch(e => { console.error(e); $("ladetext").textContent = "Kortex konnte nicht starten"; $("laden").append(el("p", "Bitte lade die Seite neu. Hilft das nicht, ist dein Browser vielleicht zu alt.", "klein")); });
}
