// Anzeige der Ausprobier-Seite. Entschieden und gelernt wird nur in Python (rufe), hier wird nichts nachgespielt.
{
const $ = id => document.getElementById(id), SPEICHER = "kortex-tagebuch-v1";
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
let rufe = null, sicherbar = true, letzte = null, nummer = 0;

// --- Wörter ---
const STIL = { kurz: "Kurz antworten", erzaehlen: "Von sich erzählen", fragen: "Nachhaken", witz: "Witz machen", trost: "Trösten", kontra: "Widersprechen", schwaermen: "Begeistert sein", aufziehen: "Necken" };
const TAT = { kurz: "Kortex antwortet knapp", erzaehlen: "Kortex erzählt von sich", fragen: "Kortex hakt nach", witz: "Kortex macht einen Witz", trost: "Kortex tröstet", kontra: "Kortex widerspricht", schwaermen: "Kortex ist begeistert", aufziehen: "Kortex neckt dich" };
const SATZ = {
  kurz: ["Alles klar.", "Verstehe.", "Gut zu wissen."], erzaehlen: ["Das erinnert mich an etwas, das ich erlebt habe.", "Bei mir war das neulich ähnlich.", "Dazu fällt mir eine Geschichte ein."],
  fragen: ["Wie meinst du das genau?", "Und wie kam es dazu?", "Erzähl mal mehr davon."], witz: ["Das klingt nach einem Fall für die Witzabteilung.", "Darüber lacht sogar mein Speicher.", "Ich hätte fast gelacht, aber ich habe keinen Mund."],
  trost: ["Das klingt schwer. Ich höre dir zu.", "Das tut mir leid. Nimm dir Zeit.", "Du musst da nicht allein durch."], kontra: ["Das sehe ich anders.", "Da bin ich nicht überzeugt.", "Ich glaube, das stimmt so nicht."],
  schwaermen: ["Das ist ja großartig!", "Wie schön, das begeistert mich!", "Super, weiter so!"], aufziehen: ["Na, du bist mir ja einer.", "Typisch du.", "Das musste ja von dir kommen."] };
const FRAGE = { arbeit: "Was machst du beruflich?", hobby: "Hast du ein Hobby?", essen: "Was isst du am liebsten?", musik: "Welche Musik hörst du gern?", serie: "Welche Serie oder welchen Film magst du?", spiel: "Was ist dein Lieblingsspiel?", tier: "Hast du Haustiere?", wohnort: "In welcher Gegend wohnst du?", urlaub: "Wo würdest du gern mal Urlaub machen?", sport: "Machst du Sport?", morgen: "Bist du Frühaufsteher oder Nachteule?", ziel: "Hast du ein Ziel für dieses Jahr?" };
const THEMA = { arbeit: "Beruf", hobby: "Hobby", essen: "Lieblingsessen", musik: "Musik", serie: "Serie oder Film", spiel: "Lieblingsspiel", tier: "Haustiere", wohnort: "Wohngegend", urlaub: "Traumurlaub", sport: "Sport", morgen: "Früh oder spät", ziel: "Ziel" };
const LAGE = { "": "", lieb: "wenn du nett bist", spott: "wenn du ihn anmeckerst", klage: "wenn es dir schlecht geht", jubel: "wenn du dich freust", frage: "wenn du etwas fragst" };
const zahl = x => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2).replace(".", ",");

// --- Schreiben ---
function sichere() {
  const z = rufe("chat_zeilen");
  try { z.length ? localStorage.setItem(SPEICHER, JSON.stringify(z)) : localStorage.removeItem(SPEICHER); sicherbar = true; } catch { sicherbar = false; }
  $("ort").textContent = sicherbar ? "Gespeichert nur in diesem Browser auf deinem Gerät." : "Dein Browser speichert hier nicht. Beim Schließen ist alles weg.";
}
function zeigeStand(lage = "", wahl = null, vorher = null) {
  const s = rufe("stand", lage);
  $("tontitel").textContent = "Was bei dir gut ankommt" + (LAGE[lage] ? ", " + LAGE[lage] : "");
  $("stile").replaceChildren(...Object.entries(s.stile).map(([o, v]) => {
    const z = el("div", null, "st" + (o === wahl ? " wahl" : "") + (s.erlaubt.includes(o) ? "" : " aus")), u = el("u"), b = el("i"), w = Math.min(50, Math.abs(v) * 80);
    b.style.cssText = `width:${w}%;left:${v < 0 ? 50 - w : 50}%;background:var(${v < 0 ? "--schlecht" : "--gut"})`;
    u.append(b); z.append(el("span", STIL[o]), u, el("output", zahl(v))); return z; }));
  const d = vorher && Object.keys(s.stile).map(o => [o, s.stile[o] - vorher[o]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  $("hinweis").textContent = d && Math.abs(d[1]) >= 0.005 ? `Gerade gelernt: „${STIL[d[0]]}“ ${zahl(d[1])}.` : s.rueckmeldungen ? `Gelernt aus ${s.rueckmeldungen} Rückmeldungen.` : "Noch sind das nur Vermutungen. Er lernt aus den Knöpfen und aus deinen Antworten.";
  const w = Object.entries(s.wissen);
  $("wissen").replaceChildren(...(w.length ? [el("h2", "Was er über dich weiß"), (() => { const u = el("ul"); u.append(...w.map(([t, v]) => el("li", `${THEMA[t] || t}: ${v}`))); return u; })()] : []));
  return s;
}
function blase(a, n, neu) {
  const e = el("div", null, "er");
  e.append(el("strong", TAT[a.wahl]), el("em", [SATZ[a.wahl][n % 3], a.nachfrage && FRAGE[a.nachfrage]].filter(Boolean).join(" ")));
  if (a.erinnerungen?.length) e.append(el("small", "Dabei erinnert er sich an: " + a.erinnerungen.map(t => `„${t.slice(0, 120)}“`).join(", ")));
  if (a.nachfrage) e.append(el("small", `Er ist neugierig auf: ${THEMA[a.nachfrage]}. Deine nächste Antwort merkt er sich dazu.`));
  if (neu) {
    const d = el("div", null, "daumen");
    for (const [t, w] of [["Kam gut an", 0.8], ["Kam nicht gut an", -0.8]]) {
      const b = el("button", t); b.type = "button";
      b.onclick = () => { d.remove(); const v = rufe("stand", a.lage).stile; rufe("bewerte", w); sichere(); zeigeStand(a.lage, a.wahl, v); e.append(el("small", w > 0 ? "Du fandest das gut." : "Du fandest das nicht gut.")); };
      d.append(b);
    }
    e.append(d); letzte = d;
  }
  return e;
}
function begruessung() {
  $("verlauf").replaceChildren(el("p", "Schreib einfach los und sag Kortex mit den Knöpfen, was gut ankam. Oben siehst du, was er daraus lernt.", "klein"),
    el("p", "Wichtig: Die Sätze sind feste Platzhalter, denn ein Sprachmodell ist noch nicht angeschlossen. Er versteht deine Nachricht nur grob, an einzelnen Wörtern. Echt ist, welchen Ton er wählt, wonach er fragt, was er sich merkt und was er lernt.", "klein"));
}
function starteChat(zeilen) {
  rufe("chat_start", JSON.stringify(zeilen)); begruessung(); nummer = 0;
  const alt = zeilen.map(z => JSON.parse(z)).filter(z => z.typ === "anlass");
  alt.forEach((z, i) => { nummer++; if (i >= alt.length - 40) $("verlauf").append(el("div", z.anlass.text, "ich"), blase(z.antwort, i, false)); });
  zeigeStand();
}
$("form").onsubmit = ev => {
  ev.preventDefault(); const t = $("text").value.trim(); if (!t || !rufe) return;
  letzte?.remove(); const a = rufe("schreibe", t); $("text").value = "";
  $("verlauf").append(el("div", t, "ich"), blase(a, nummer++, true)); $("verlauf").scrollTop = 1e9;
  sichere(); zeigeStand(a.lage, a.wahl);
};
let sicher = 0;
$("weg").onclick = () => {
  clearTimeout(sicher);
  if ($("weg").textContent === "Alles löschen") { $("weg").textContent = "Wirklich löschen?"; sicher = setTimeout(() => { $("weg").textContent = "Alles löschen"; }, 5000); return; }
  $("weg").textContent = "Alles löschen"; rufe("vergiss"); sichere(); letzte = null; nummer = 0; begruessung(); zeigeStand();
  $("verlauf").append(el("p", "Gelöscht. Kortex kennt dich nicht mehr.", "klein"));
};
document.querySelector(".kopf").ontoggle = e => { $("zu").textContent = e.target.open ? "Einklappen" : "Ausklappen"; };

// --- Überleben ---
const DING = { log: "Holz", planks: "Bretter", stick: "Stöcke", wooden_pickaxe: "Holzspitzhacke", stone_pickaxe: "Steinspitzhacke", stone_sword: "Steinschwert", furnace: "Ofen", iron_ingot: "Eisen", iron_pickaxe: "Eisenspitzhacke", iron_sword: "Eisenschwert", iron_armor: "Eisenrüstung", flint_and_steel: "Feuerzeug", bow: "Bogen", diamond_pickaxe: "Diamantspitzhacke", diamond_sword: "Diamantschwert", nether_portal: "Netherportal", ender_eye: "Enderauge", bread: "Brot", cooked_beef: "Gebratenes Fleisch", beef: "Rohes Fleisch", dirt: "Erde", gravel: "Kies", flint: "Feuerstein", wheat: "Weizen", stone: "Stein", cobblestone: "Bruchstein", coal: "Kohle", coal_ore: "Kohleerz", iron_ore: "Eisenerz", raw_iron: "Roheisen", diamond_ore: "Diamanterz", diamond: "Diamant", obsidian: "Obsidian", cow: "Kuh", villager: "Dorfbewohner", iron_golem: "Eisengolem", zombie: "Zombie", spider: "Spinne", enderman: "Enderman", blaze: "Lohe", ender_dragon: "Enderdrache", rotten_flesh: "Verrottetes Fleisch", string: "Faden", ender_pearl: "Enderperle", blaze_rod: "Lohenrute", dragon_egg: "Drachenei", netherrack: "Netherstein", end_portal_frame: "Endportal", bone: "Knochen", bowl: "Schüssel", leather: "Leder", lily_pad: "Seerose", ink_sac: "Tintenbeutel", tripwire_hook: "Haken", stained_junk: "Müll" };
const ding = x => DING[x] || x, WOHIN = { overworld: "Oberwelt", nether: "Nether", the_end: "Das Ende" };
const MACHT = { erkunden: () => "Erkundet die Gegend", warten: () => "Wartet ab", schlafen: () => "Schläft", angeln: () => "Angelt", gehe_zu: x => "Geht zu: " + ding(x), abbauen: x => "Baut ab: " + ding(x), benutzen: x => "Benutzt: " + ding(x), angreifen: x => "Greift an: " + ding(x), essen: x => "Isst: " + ding(x), herstellen: x => "Stellt her: " + ding(x) };
const WARUM = { neugier: "aus Neugier", fernziel: "für sein Ziel, den Drachen", hunger: "gegen den Hunger", leben: "um wieder zu Kräften zu kommen" };
const MEILEN = ["wooden_pickaxe", "stone_pickaxe", "furnace", "iron_ingot", "iron_pickaxe", "diamond", "obsidian", "blaze_rod", "ender_pearl", "ender_eye", "besiegt:ender_dragon"];
let karte = null, weg = [], jetzt = null, laeuft = false, takt = 0, besucht = new Set();
function neuesLeben() {
  karte = rufe("leben_start", 100000 + Math.floor(Math.random() * 900000)); weg = []; besucht = new Set(); jetzt = null; halt();
  $("start").disabled = false; $("tat").textContent = "Drück auf Start, dann lebt er los."; $("grund").textContent = "Er weiß am Anfang nichts und muss alles selbst herausfinden. Sein Ziel ist der Enderdrache.";
  $("leben").style.width = $("hunger").style.width = "100%"; $("zahlen").textContent = ""; $("inv").textContent = "Noch nichts"; meilen([]); male();
}
const meilen = da => $("meilen").replaceChildren(...MEILEN.map(m => el("li", m.startsWith("besiegt:") ? "Drache besiegt" : ding(m), da.includes(m) ? "da" : "")));
function male() {
  const c = $("karte"), b = c.clientWidth, h = c.clientHeight, r = devicePixelRatio || 1; if (!b || !karte) return;
  c.width = b * r; c.height = h * r; const x = c.getContext("2d"), f = n => { const p = el("i"); p.style.color = `var(${n})`; c.after(p); const v = getComputedStyle(p).color; p.remove(); return v; };
  const dim = jetzt?.dim || "overworld", [ink, rot, gut, leise] = ["--ink", "--rot", "--gut", "--leise"].map(f), P = ([px, pz]) => [b / 2 + px / 175 * (b / 2 - 8), h / 2 + pz / 175 * (h / 2 - 14)];
  x.scale(r, r); x.lineWidth = 2; x.lineJoin = "round";
  for (const o of karte[dim]) { const [i, j] = P(o), da = besucht.has(dim + o); x.beginPath(); x.arc(i, j, da ? 6 : 3.5, 0, 7); x.fillStyle = da ? gut : leise; x.globalAlpha = da ? 1 : .4; x.fill(); }
  x.globalAlpha = .55; x.strokeStyle = ink; x.beginPath(); weg.filter(w => w.dim === dim).slice(-14).forEach((w, i) => x[i ? "lineTo" : "moveTo"](...P(w.pos))); x.stroke(); x.globalAlpha = 1;
  if (jetzt) { const [i, j] = P(jetzt.pos); x.beginPath(); x.arc(i, j, 11, 0, 7); x.fillStyle = rot; x.fill(); x.lineWidth = 3; x.strokeStyle = ink; x.stroke(); }
  x.fillStyle = ink; x.font = "600 14px system-ui"; x.fillText(WOHIN[dim] + (jetzt ? `, Tag ${jetzt.tag}${jetzt.nacht ? ", Nacht" : ""}` : ""), 14, 22);
  x.font = "13px system-ui"; x.fillText(`${karte[dim].filter(o => besucht.has(dim + o)).length} von ${karte[dim].length} Orten besucht`, 14, h - 12);
}
function schritt() {
  const s = jetzt = rufe("schritt"), l = weg.at(-1);
  if (!l || l.dim !== s.dim || String(l.pos) !== String(s.pos)) { if (s.tot) weg = []; weg.push({ dim: s.dim, pos: s.pos }); if (weg.length > 60) weg.shift(); }
  besucht.add(s.dim + s.pos); if (s.ziel) { halt(); $("start").disabled = true; }
}
function zeigeWelt() {
  const s = jetzt, [v, x] = s.tat.split(":");
  $("tat").textContent = s.ziel ? `Drache besiegt nach ${s.n} Schritten!` : s.tot ? "Gestorben. Er fängt vorn an, behält aber sein Wissen." : (MACHT[v]?.(x) || s.tat) + (s.ok ? "" : ", klappt nicht");
  $("grund").textContent = "Er tut das " + (WARUM[s.art] || s.art) + ".";
  $("leben").style.width = 100 * Math.max(0, s.leben) + "%"; $("hunger").style.width = 100 * s.hunger + "%";
  $("zahlen").textContent = `Schritt ${s.n}, ${s.tode} ${s.tode === 1 ? "Tod" : "Tode"}, ${s.gelernt} Handlungen kennengelernt`;
  $("inv").textContent = Object.entries(s.inv).map(([k, n]) => `${n} ${ding(k)}`).join(", ") || "Nichts"; meilen(s.erreicht); male();
}
function halt() { laeuft = false; clearTimeout(takt); $("start").textContent = "Start"; }
function weiter() {
  if (!laeuft) return; const t = +$("tempo").value, ende = performance.now() + 25;
  try { do schritt(); while (laeuft && !t && performance.now() < ende); } catch (e) { halt(); $("grund").textContent = "Hier ist etwas schiefgegangen. Bitte starte eine neue Welt."; console.error(e); return; }
  zeigeWelt(); if (laeuft) takt = setTimeout(weiter, t ? 1000 / t : 16);
}
$("start").onclick = () => { if (laeuft) return halt(); laeuft = true; $("start").textContent = "Pause"; weiter(); };
$("neu").onclick = neuesLeben;
const groesse = new ResizeObserver(() => male()); groesse.observe($("karte"));

// --- Laden ---
function ansicht() {
  const w = location.hash === "#ueberleben";
  for (const a of document.querySelectorAll("nav a")) a.hash === (w ? "#ueberleben" : "#schreiben") ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  if (!rufe) return; $("schreiben").hidden = w; $("welt").hidden = !w; if (w) { if (!karte) neuesLeben(); male(); } else { halt(); $("verlauf").scrollTop = 1e9; }
}
addEventListener("hashchange", ansicht); ansicht();
async function lade() {
  const GROSS = { "pyodide.asm.wasm": 8647684, "bibliothek.json": 2672784, "kern.json": 110000 }, da = {}, summe = Object.values(GROSS).reduce((a, b) => a + b);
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
  let alt = []; try { alt = JSON.parse(localStorage.getItem(SPEICHER) || "[]"); } catch { sicherbar = false; }
  starteChat(alt); sichere(); $("laden").hidden = true; ansicht();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ text: $("text").value }));
const mit = d => { if (d?.text) $("text").value = d.text; }; hot?.ready ? hot.ready(mit) : mit(hot?.data);
lade().catch(e => { console.error(e); $("ladetext").textContent = "Kortex konnte nicht starten"; $("laden").append(el("p", "Bitte lade die Seite neu. Hilft das nicht, ist dein Browser vielleicht zu alt.", "klein")); });
}
