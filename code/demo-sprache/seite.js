// Anzeige und Bedienung. Verstanden, gelernt und entschieden wird nur in Python (rufe).
{
const $ = id => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const FASSUNG = "demo-sprache-1", FRUEHER = [], SVG = "http://www.w3.org/2000/svg", warte = ms => new Promise(r => setTimeout(r, ms));
let rufe = null, lage = null, wahl = null, ideen = [], beschaeftigt = false, ich = [220, 320], boden = 320, verlauf = [], wunschtext = "", sicher = 0;

// --- Speicher: nur in diesem Browser ---
const db = new Promise(ok => { try { const a = indexedDB.open("kortex-zuhause", 1); a.onupgradeneeded = () => a.result.createObjectStore("stand"); a.onsuccess = () => ok(a.result); a.onerror = () => ok(null); } catch { ok(null); } });
const lager = async (art, tu) => { const d = await db; if (!d) return null; return new Promise(ok => { try { const a = tu(d.transaction("stand", art).objectStore("stand")); a.onsuccess = () => ok(a.result); a.onerror = () => ok(null); } catch { ok(null); } }); };
const sichere = () => lager("readwrite", s => s.put({ stand: rufe.roh("sichern"), verlauf: verlauf.slice(-40), wunschtext }, FASSUNG));

// --- Zimmer ---
// Wo etwas steht, bestimmt die Welt in Python: x -1 links bis 1 rechts, z -1 hinten bis 1 vorne. Hier wird es nur gezeichnet.
const punkt = ([x, z]) => [220 + 190 * x, 311 + 89 * z], STUFE = 130;       // so viele Bildpunkte ist er oben im Regal höher als am Boden
const rand = x => Math.min(405, Math.max(35, x));
function verteile(ds) {
  const ort = {};
  for (const d of ds) if (d.ort) ort[d.id] = d.ort[2] > .9 ? [punkt(d.ort)[0], 82] : punkt(d.ort);
  for (const d of ds) if (d.unter) { const m = ds.find(e => e.id === d.unter), p = ort[d.unter]; ort[d.id] = [ort[d.id][0], p[1] - (d.ort[2] > .3 ? BILDER.HOEHE : BILDER.DRIN)[m.name]]; }
  for (const d of ds) if (d.hand || !ort[d.id]) ort[d.id] = [ich[0] + 30, ich[1] - 14];
  return ort;
}
function zeichne() {
  const ds = lage.dinge, ort = verteile(ds), g = $("dinge"), alle = [...ds, { id: "ich", name: "kortex", text: "Kortex" }];
  ort.ich = ich;
  // Was er gebaut und gegraben hat, und die Leiter, auf der er steht
  $("zimmer").classList.toggle("garten", lage.garten); $("raus").textContent = lage.garten ? "Ins Haus" : "Nach draußen"; $("bild").setAttribute("aria-label", lage.garten ? "Garten mit Kortex, Bäumen und Tieren" : "Zimmer mit Kortex, Möbeln, Tieren und Spielzeug");
  const [x0, z0] = lage.ich, hier = b => b[0] === x0 && b[1] === z0, stuetze = Math.max(0, ...lage.gebaut.filter(hier).map(b => b[2] + .3));
  const kulisse = (id, name, x, y, vorn) => { alle.push({ id, name, art: "kulisse", h: STUFE * lage.ich_y }); ort[id] = [rand(x), y]; ort[id].vorn = vorn; };
  lage.gebaut.forEach((b, i) => { const [x, y] = punkt(b); kulisse("bau" + i, "block", x, y - STUFE * Math.max(0, b[2]), y + (hier(b) ? .1 + b[2] / 10 : 0)); });
  lage.loecher.forEach((b, i) => { if (hier(b)) return; const [x, y] = punkt(b); kulisse("loch" + i, "loch", x, y, y - 40); });
  if (lage.ich_y < 0) { kulisse("tief", "loch", ich[0], boden, boden - .1); kulisse("lippe", "lippe", ich[0], boden, boden + 1.5); }
  if (lage.ich_y > stuetze) kulisse("leiter" + Math.round(lage.ich_y * 10), "leiter", ich[0], boden, boden + .05); zeichne.ort = ort;
  const da = new Set(alle.map(d => "d-" + d.id));
  [...g.children].forEach(c => { if (!da.has(c.id)) c.remove(); });
  for (const d of alle) {
    let e = $("d-" + d.id);
    if (e && e.dataset.du !== String(!!d.du)) { e.remove(); e = null; }
    if (!e) {
      e = document.createElementNS(SVG, "g"); e.id = "d-" + d.id; e.dataset.du = !!d.du; e.setAttribute("class", "ding"); e.innerHTML = BILDER.male(d) + BILDER.wolke(d) + (d.id === "ich" || d.art === "kulisse" ? "" : `<circle class="ring" cx="0" cy="${d.art === "mensch" ? -72 : -18}" r="${d.art === "mensch" ? 32 : 27}" style="pointer-events:all"/>`);
      if (d.art === "mensch") { const t = document.createElementNS(SVG, "text"); t.setAttribute("y", 15); e.append(t); }
      if (d.art === "kulisse") { e.setAttribute("aria-hidden", "true"); e.style.pointerEvents = "none"; } else if (d.id !== "ich") { e.setAttribute("role", "button"); e.setAttribute("tabindex", "0"); e.onclick = () => waehle(d.id); e.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); waehle(d.id); } }; }
      g.append(e);
    }
    const [x, y] = ort[d.id]; e.style.transform = `translate(${x}px,${y}px)`; e.dataset.y = ort[d.id].vorn ?? (d.hand ? boden + 1 : d.id === "ich" ? boden + .9 : d.unter ? ort[d.unter][1] + .5 : y);
    e.setAttribute("aria-label", d.text + (d.traurig ? ", traurig" : "")); e.classList.toggle("traurig", !!d.traurig); e.classList.toggle("an", d.id === wahl); if (d.art === "mensch") e.lastChild.textContent = d.du ? "Mama" : d.name[0].toUpperCase() + d.name.slice(1);
  }
  const reihe = [...g.children].sort((a, b) => a.dataset.y - b.dataset.y); if (reihe.some((e, i) => g.children[i] !== e)) { const f = document.activeElement; g.append(...reihe); if (g.contains(f)) f.focus(); }
}
function blase(text) {
  const b = $("blase"); b.replaceChildren(); b.toggleAttribute("hidden", !text); b.style.display = text ? "" : "none"; if (!text) return;
  const zeilen = []; for (const w of text.split(" ")) { if (zeilen.length && (zeilen.at(-1) + " " + w).length <= 24) zeilen[zeilen.length - 1] += " " + w; else zeilen.push(w); }
  const breit = Math.max(...zeilen.map(z => z.length)) * 8 + 24, h = zeilen.length * 18 + 14, x = Math.min(436 - breit / 2, Math.max(4 + breit / 2, ich[0])), y = ich[1] - 108 - h;
  const r = document.createElementNS(SVG, "rect"); for (const [a, w] of Object.entries({ x: x - breit / 2, y, width: breit, height: h, rx: 12 })) r.setAttribute(a, w); b.append(r);
  zeilen.forEach((z, i) => { const t = document.createElementNS(SVG, "text"); t.setAttribute("x", x); t.setAttribute("y", y + 21 + i * 18); t.textContent = z; b.append(t); });
}
const geh = l => { const [x, y] = punkt(l.ich); boden = y; ich = [rand(x), y - (l.ich_y > 0 ? STUFE : 65) * l.ich_y]; };

// --- Gespräch ---
function sprich(cls, text, merke = true) { $("verlauf").append(el("p", text, cls)); $("verlauf").scrollTop = 1e9; if (merke) verlauf.push([cls, text]); }
function knopf(text, tu, voll) { const b = el("button", text, voll ? "voll" : ""); b.type = "button"; b.disabled = beschaeftigt; b.onclick = tu; return b; }
function leiste() {
  const l = $("leiste"), d = lage.dinge.find(d => d.id === wahl), f = $("frage"), klein = d && d.text.replace(/^D/, "d"); let t = "", ks = [];
  if (lage.getroestet) { t = "Wie tut dir das?"; ks = [knopf("Danke, das tut gut", () => tue("reagiere", true), true), knopf("Nein, lass das", () => tue("reagiere", false))]; }
  else if (lage.fragt) {
    const f = lage.fragt; t = f.ding ? "Er fragt dich danach. Was sagst du ihm?" : "Er erzählt dir etwas.";
    ks = [f.ding ? f["heißt"] && knopf(`Das ist ${f["heißt"]}`, () => sende(`Das ist ${f["heißt"]}`), true) : knopf("Oh schön", () => sende("Oh schön"), true), knopf("Jetzt nicht", () => sende("Jetzt nicht"))].filter(Boolean);
  } else if (lage.gefragt && !d) {
    if (lage.gefragt === "offen") { t = "Stimmt das?"; ks = [knopf("Stimmt", () => tue("werte", true), true), knopf("Stimmt nicht", () => tue("werte", false))]; }
    else { t = lage.gefragt === "falsch" ? "Was wäre richtig gewesen?" : "Weißt du es? Dann sag es ihm."; ks = [knopf("Egal", () => tue("egal"))]; }
  } else if (lage.wunsch) {
    t = d ? "" : "Was will er? Tippe auf das Ding.";
    if (d) { if (d.art === "spielzeug" || d.art === "neu") ks.push(knopf("Ihm geben", () => tue("helfe", d.id, "gib"), true)); if (d.auf) ks.push(knopf("Aufmachen", () => tue("helfe", d.id, "auf"), !ks.length)); if (!ks.length) t = "Das kann er nicht bekommen. Tippe auf etwas anderes."; }
  } else if (d) {
    t = d.du ? "Das bist du, Mama." : `Du zeigst auf: ${d.text}`; const heisst = d.art === "mensch" ? d.name[0].toUpperCase() + d.name.slice(1) : d.text; if (d.art !== "neu") ks.push(knopf(`Das ist ${heisst}`, () => sende(`Das ist ${heisst}`)));
    ks.push(knopf("Nicht mehr zeigen", () => waehle(null)));
  } else if (lage.lobbar) { t = "Hat er es richtig gemacht?"; ks = [knopf("Gut gemacht", () => tue("urteile", true), true), knopf("Nein", () => tue("urteile", false))]; }
  else ks = ["Was hast du gemacht?", ...ideen.filter(s => s !== "Was hast du gemacht?")].map(s => knopf(s, () => sende(s)));
  f.hidden = !t; f.textContent = t; l.replaceChildren(...ks); l.scrollLeft = 0; $("verlauf").scrollTop = 1e9;
  $("text").placeholder = d && !lage.wunsch ? "Sag ihm, was das ist" : lage.gefragt && lage.gefragt !== "offen" ? "Zum Beispiel: neben der Kiste" : "Frag oder bitte Kortex";
  for (const b of document.querySelectorAll("#tasten button,#senden")) b.disabled = beschaeftigt;
}
function waehle(k) { if (beschaeftigt) return; wahl = wahl === k ? null : k; zeichne(); leiste(); }
async function zeigeSchritt(s) {
  geh(s.lage); zeichne(); await warte(500);
  lage = s.lage; zeichne();
  if (s.art === "fragt" || s.art === "erzählt") { blase(s.text); sprich("er", `„${s.text}“`); if (s.lage.fragt?.ding) { wahl = s.lage.fragt.ding; zeichne(); } }
  else if (s.art === "sagt") { blase(s.text); wunschtext = s.text; sprich("er", `„${s.text}“`); } else sprich("tat", `Kortex ${s.text}.`);
  await warte(450);
}
async function tue(name, ...a) {
  if (beschaeftigt) return; beschaeftigt = true; leiste(); await warte(20);
  try {
    if (name !== "sage" || !lage.wunsch) wunschtext = "";
    blase(""); const r = rufe(name, ...a); if (r.art !== "worauf") wahl = null;
    for (const t of r.teile || [r]) await zeige(t);
    if (r.lage) { lage = r.lage; geh(lage); }
    ideen = rufe("ideen"); zeichne(); await sichere();
  } catch (e) { console.error(e); sprich("tat", "Da ist etwas schiefgegangen. Tippe auf „Neuer Tag“ und versuch es noch einmal.", false); }
  beschaeftigt = false; leiste();
}
async function zeige(r) {
    if (r.neu?.length) sprich("tat", r.art === "gezeigt" ? `Neu für ihn: ${r.neu.join(", ")}.` : `Noch nie gehört: ${r.neu.join(", ")}.`);
    if (r.fehlt?.length) sprich("tat", `Gerade nicht da: ${r.fehlt.join(", ")}.`);
    if (r.art === "gezeigt") sprich("tat", "Kortex schaut hin und merkt es sich.");
    if (r.art === "worauf") sprich("tat", "Tippe zuerst im Bild auf das Ding, das du meinst. Dann sag, was es ist.");
    if (r.art === "unklar") { const f = r.wort ? r.wort + "?" : "Hm?"; blase(f); sprich("er", `„${f}“`); sprich("tat", (r.wort ? "Das Wort kennt er nicht" : "Das hat er nicht verstanden") + ", deshalb fragt er nach. Sag es anders. Macht er es dann richtig, lobe ihn, und er merkt sich auch, was du zuerst gesagt hast."); }
    if (r.art === "nichts") sprich("tat", "Damit kann Kortex nichts anfangen.");
    if (r.art === "bitte") sprich("er", `${r.sicher > .75 ? "Er versteht" : r.sicher > .4 ? "Er glaubt, du meinst" : "Er rät"}: ${r.sinn}`);
    if (r.art === "lob") sprich("tat", r.auch ? `Er merkt sich, dass es richtig war und dass du mit „${r.auch}“ dasselbe meintest.` : "Er merkt sich, dass es richtig war."); if (r.art === "tadel") sprich("tat", "Er merkt sich, dass du etwas anderes meintest.");
    if (r.art === "reagiert") sprich("tat", r.gut ? "Dir geht es besser. Er merkt sich, was dir geholfen hat." : "Er merkt sich, dass du das gerade nicht magst.");
    if (r.art === "antwort") { if (r.text) { blase(r.text); sprich("er", `„${r.text}“`); } else sprich("tat", "Kortex sagt nichts dazu."); }
    if (r.art === "stimmt") sprich("tat", "Er merkt sich, dass die Antwort gut war."); if (r.art === "berichtigt") sprich("tat", "Er merkt sich, was richtig gewesen wäre.");
    if (r.art === "erfahren") sprich("tat", r.gemerkt ? "Kortex merkt sich, was du ihm erzählt hast." : "Kortex hört zu.");
    if (r.art === "beantwortet") sprich("tat", r.ding ? "Kortex merkt sich deine Antwort." : "Kortex freut sich, dass du zuhörst."); if (r.art === "abgelehnt") sprich("tat", "Kortex lässt dich erst einmal in Ruhe.");
    if (r.art === "gebracht") sprich("tat", r.da ? "Da liegt etwas, das er noch nie gesehen hat. Tippe darauf und gib ihm einen Namen, zum Beispiel: Das ist ein Wuppi." : "Alle unbekannten Dinge sind schon da.");
    if (r.art === "hingelegt") sprich("tat", "Da liegt etwas zum Zählen. Frag ihn zum Beispiel: „Wie viele " + r.was + " sind da?“");
    if (r.art === "gezaehlt") sprich("tat", `Kortex hört dir beim Zählen zu. ${r.kann === r.bis ? `Er kann jetzt bis ${r.kann} zählen` : `Allein kommt er bis ${r.kann || "null"}. Zähl es ihm noch einmal vor`}.`);
    if (r.art === "geholfen") sprich("ich", r.text);
    if (r.art === "szene") { geh(r.lage); sprich("tat", "Kortex hat geschlafen. Es ist ein neuer Tag, und das Zimmer sieht anders aus."); }
    if (r.art === "raus") { geh(r.lage); sprich("tat", r.lage.garten ? "Ihr geht hinaus in den Garten." : "Ihr geht wieder ins Haus."); }
    for (const s of r.schritte || []) await zeigeSchritt(s);
    if (r.art === "ratlos" || r.ratlos) sprich("tat", "Er weiß gerade nicht, womit er dir helfen kann.");
}
function sende(t) { if (!t || !rufe || beschaeftigt) return; sprich("ich", t); tue("sage", t, wahl || ""); }
function begruesse() {
  sprich("tat", "Demo: Kortex spricht hier mit einem kleinen eigenen Sprachteil, der nur aus dem gelernt hat, was er in seinem Zuhause hörte. Frag ihn „Was hast du gemacht?“, am besten nachdem du ihn ein paarmal um etwas gebeten hast. Die Sätze sind kurz, manchmal falsch, und freies Plaudern kann er nicht.", false);
  sprich("tat", "Kortex kennt die Wörter hier nur, weil er sie in seinem Zuhause erlebt hat. Bitte ihn um etwas, zum Beispiel mit einem der Vorschläge. Lob und Nein helfen ihm beim Lernen. Tippst du auf ein Ding, kannst du ihm sagen, wie es heißt. Er kennt auch Orte und Wege: „Gib mir den Ball neben der Kiste“ oder „Geh zwei Schritte nach links“. Auch „Bau dich nach oben“, „Kletter runter“ und „Grab zwei Blöcke nach rechts“ versteht er. Links und rechts gelten so, wie du es auf dem Bildschirm siehst, vorne ist unten. Wer eine Regenwolke über sich hat, ist traurig. Tippst du auf „Ich bin traurig“, versucht er, dich zu trösten. Mit „Zählen“ legst du ihm Dinge hin: „Wie viele Äpfel sind da?“, „Gib mir drei Äpfel“, „Zähl bis fünf“, „2 + 3“. Du kannst ihn auch etwas fragen, zum Beispiel „Wo ist der Ball?“ oder „Wie geht es dir?“.", false);
}
$("form").onsubmit = ev => { ev.preventDefault(); if (beschaeftigt) return; const t = $("text").value.trim(); $("text").value = ""; sende(t); };
for (const n of ["mache", "bringe", "zaehlen", "szene", "raus"]) $(n).onclick = () => tue(n);
$("traurig").onclick = () => { sprich("tat", "Du bist traurig. Kortex sieht es dir an."); tue("traurig"); };
$("weg").onclick = async () => {
  clearTimeout(sicher); const b = $("weg");
  if (b.textContent === "Von vorn anfangen") { b.textContent = "Wirklich alles vergessen?"; sicher = setTimeout(() => { b.textContent = "Von vorn anfangen"; }, 5000); return; }
  b.textContent = "Von vorn anfangen"; lage = rufe("start", ""); geh(lage); wahl = null; verlauf = []; $("verlauf").replaceChildren(); blase(""); begruesse(); ideen = rufe("ideen"); zeichne(); leiste(); sichere();
};

async function lade() {
  const GROSS = /*GROSS*/{}, da = {}, summe = Object.values(GROSS).reduce((a, b) => a + b, 0);
  const hole = async n => {
    const a = await fetch(n); if (!a.ok) throw Error(n + " " + a.status);
    const l = a.body.getReader(), teile = []; da[n] = 0;
    for (let r; !(r = await l.read()).done;) { teile.push(r.value); da[n] += r.value.length; $("balken").style.width = Math.min(96, 96 * Object.values(da).reduce((x, y) => x + y) / summe) + "%"; }
    return new Blob(teile);
  };
  const [, bib, kern, np] = await Promise.all(["pyodide.asm.wasm", "bibliothek.json", "kern.json", "numpy.json"].map(hole));
  $("ladetext").textContent = "Kortex wacht auf"; await warte(20);
  const py = await loadPyodide({ indexURL: new URL(".", document.baseURI).href, stdLibURL: URL.createObjectURL(KortexPython.packe(JSON.parse(await bib.text()))), env: { PYTHONHASHSEED: "0", HOME: "/home/pyodide" }, stdout: () => {} });
  rufe = KortexPython.starteKortex(py, JSON.parse(await kern.text()), JSON.parse(await np.text()));
  const alt = await lager("readonly", s => s.get(FASSUNG)); let vor = null, nr = 0;
  if (!alt) for (nr of FRUEHER) if ((vor = await lager("readonly", s => s.get("zuhause-" + nr)))) break;
  try { lage = rufe("start", alt?.stand || ""); verlauf = alt?.verlauf || []; wunschtext = alt?.wunschtext || ""; if (vor) { lage = rufe("uebernimm", vor.stand, nr); verlauf = vor.verlauf || []; } } catch (e) { console.error(e); lage = rufe("start", ""); }
  geh(lage);
  $("laden").hidden = true; $("haus").hidden = false;
  if (verlauf.length) verlauf.forEach(([c, t]) => sprich(c, t, false)); else begruesse();
  if (vor) { sprich("tat", "Neu: Kortex zählt laut, wenn du ihn bittest: „Zähl so weit du kannst“ oder „Zähl bis fünf“. Kennt er ein Wort nicht, fragt er nach, statt zu raten. Was du ihm beigebracht hast, kann er noch."); sichere(); }
  ideen = rufe("ideen"); zeichne(); leiste(); blase(lage.wunsch ? wunschtext : "");
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ text: $("text").value }));
const mit = d => { if (d?.text) $("text").value = d.text; }; hot?.ready ? hot.ready(mit) : mit(hot?.data);
lade().catch(e => { console.error(e); $("ladetext").textContent = "Kortex konnte nicht starten"; $("laden").append(el("p", "Bitte lade die Seite neu. Hilft das nicht, ist dein Browser vielleicht zu alt.", "tat")); });
}
