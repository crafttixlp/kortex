// Anzeige der Gesprächsseite. Verstanden, entschieden und geantwortet wird nur in Python (rufe).
{
const $ = id => document.getElementById(id), SPEICHER = "kortex-reden-v1", VERLAUF = "kortex-reden-verlauf-v1";
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const IDEEN = ["Hallo Kortex", "Was machst du gerade?", "Was hast du heute erlebt?", "Was hast du dabei?", "Wie bekommt man Brot?", "Ich spiele gern Gitarre"];
const LEBEN = "kortex-reden-leben-v1", ANFANG = 120, TAKT = 4000;
let rufe = null, verlauf = [], sicher = 0, leben = { saat: 0, n: ANFANG };
const neuesLeben = () => ({ saat: 1 + Math.floor(Math.random() * 1e6), n: ANFANG });

function lebe(n) {
  const s = rufe("lebe", n); leben.n = s.n;
  $("jetzt").hidden = false;
  $("jetzt").textContent = s.fertig ? "In seiner Übungswelt ruht er sich jetzt aus." : `In seiner Übungswelt: ${s.jetzt.replace(/^habe /, "hat ").replace(/^bin /, "ist ")}`;
  try { localStorage.setItem(LEBEN, JSON.stringify(leben)); } catch { /* ohne Speicher lebt er nur bis zum Schließen */ }
  return s;
}
// Holt sein Leben in kleinen Stücken nach, damit die Seite nicht stehen bleibt.
async function holeNach(n, melde) {
  for (let i = 0; i < n;) { const k = Math.min(20, n - i); if (lebe(k).fertig) break; i += k; melde?.(i / n); await new Promise(r => setTimeout(r)); }
}

function sichere() {
  let geht = true;
  try { localStorage.setItem(SPEICHER, JSON.stringify(rufe("zeilen"))); localStorage.setItem(VERLAUF, JSON.stringify(verlauf.slice(-60))); } catch { geht = false; }
  $("ort").textContent = geht ? "Gespeichert nur in diesem Browser auf deinem Gerät." : "Dein Browser speichert hier nicht. Beim Schließen ist alles weg.";
}
function stand() {
  const s = rufe("stand"), n = s.fakten.length + s.woerter.length;
  $("kopftitel").textContent = n ? `Was er schon weiß (${n})` : "Was er über dich weiß";
  const liste = xs => { const u = el("ul"); u.append(...xs.map(x => el("li", x))); return u; };
  $("wissen").replaceChildren(...(s.fakten.length ? [liste(s.fakten)] : [el("p", "Noch nichts. Erzähl ihm etwas von dir.", "klein")]),
    ...(s.woerter.length ? [el("p", "Wörter, die du ihm beigebracht hast:", "klein"), liste(s.woerter)] : []));
}
function zeige({ ich, er, gedanken }) {
  const e = el("div", er, "er"), d = el("details"); d.append(el("summary", "Seine Gedanken dazu"), ...gedanken.map(g => el("code", g))); e.append(d);
  $("verlauf").append(el("div", ich, "ich"), e); $("verlauf").scrollTop = 1e9;
}
function anfang() {
  const i = el("div"); i.id = "ideen";
  i.append(...IDEEN.map(t => { const b = el("button", t); b.type = "button"; b.onclick = () => sende(t); return b; }));
  $("verlauf").replaceChildren(el("p", "Kortex spricht hier selbst, ohne Sprachmodell. Nebenbei lebt er in einer kleinen Übungswelt, frag ihn ruhig danach. Erzähl ihm auch von dir. Kurze Sätze klappen am besten, und er liegt noch öfter daneben.", "klein"), i);
}
function sende(t) {
  if (!t || !rufe) return;
  $("ideen")?.remove();
  const a = rufe("schreibe", t), z = { ich: t, er: a.antwort, gedanken: a.gedanken };
  verlauf.push(z); zeige(z); stand(); sichere();
}
$("form").onsubmit = ev => { ev.preventDefault(); const t = $("text").value.trim(); $("text").value = ""; sende(t); };
$("weg").onclick = () => {
  clearTimeout(sicher);
  if ($("weg").textContent === "Alles löschen") { $("weg").textContent = "Wirklich löschen?"; sicher = setTimeout(() => { $("weg").textContent = "Alles löschen"; }, 5000); return; }
  $("weg").textContent = "Alles löschen"; leben = neuesLeben(); rufe("start", "[]", leben.saat); verlauf = []; sichere(); anfang(); stand(); lebe(20); holeNach(ANFANG - 20);
};
$("kopf").open = matchMedia("(min-width:900px)").matches;

async function lade() {
  const GROSS = { "pyodide.asm.wasm": 8647684, "bibliothek.json": 2690000, "kern.json": 1150000 }, da = {}, summe = Object.values(GROSS).reduce((a, b) => a + b);
  const hole = async n => {
    const a = await fetch(n); if (!a.ok) throw Error(n + " " + a.status);
    const l = a.body.getReader(), teile = []; da[n] = 0;
    for (let r; !(r = await l.read()).done;) { teile.push(r.value); da[n] += r.value.length; $("balken").style.width = Math.min(96, 96 * Object.values(da).reduce((x, y) => x + y) / summe) + "%"; }
    return new Blob(teile);
  };
  const [, bib, kern] = await Promise.all(Object.keys(GROSS).map(hole));
  $("ladetext").textContent = "Kortex wacht auf";
  const url = URL.createObjectURL(KortexPython.packe(JSON.parse(await bib.text())));
  const py = await loadPyodide({ indexURL: new URL(".", document.baseURI).href, stdLibURL: url, env: { PYTHONHASHSEED: "0", HOME: "/home/pyodide" }, stdout: () => {} });
  rufe = KortexPython.starteKortex(py, JSON.parse(await kern.text()));
  let zeilen = "[]"; try { zeilen = localStorage.getItem(SPEICHER) || "[]"; verlauf = JSON.parse(localStorage.getItem(VERLAUF) || "[]"); } catch { verlauf = []; }
  leben = neuesLeben();
  try { const l = JSON.parse(localStorage.getItem(LEBEN)); if (l?.saat > 0 && l.n >= 0) leben = l; } catch { /* dann eben ein neues */ }
  const bis = leben.n; $("ladetext").textContent = "Kortex erinnert sich an sein Leben"; $("balken").style.width = "0";
  rufe("start", zeilen, leben.saat); await holeNach(bis, x => { $("balken").style.width = 100 * x + "%"; });
  setInterval(() => { if (!document.hidden) lebe(1); }, TAKT);
  $("laden").hidden = true; $("reden").hidden = false;
  if (verlauf.length) verlauf.forEach(zeige); else anfang();
  stand(); sichere(); $("verlauf").scrollTop = verlauf.length ? 1e9 : 0;
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ text: $("text").value }));
const mit = d => { if (d?.text) $("text").value = d.text; }; hot?.ready ? hot.ready(mit) : mit(hot?.data);
lade().catch(e => { console.error(e); $("ladetext").textContent = "Kortex konnte nicht starten"; $("laden").append(el("p", "Bitte lade die Seite neu. Hilft das nicht, ist dein Browser vielleicht zu alt.", "klein")); });
}
