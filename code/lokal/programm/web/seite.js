// Anzeige für Kortex zu Hause. Verstanden, entschieden und gelernt wird nur in Python (server.py).
{
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const IDEEN = ["Hallo Kortex", "Was hast du heute erlebt?", "Was machst du gerade?", "Ich spiele gern Gitarre"];
const ARTEN = { aussage: "eine Aussage", frage: "eine Frage", freude: "etwas Schönes, ich freue mich", klage: "etwas Blödes, mir geht es nicht gut", gruss: "ein Gruß", abschied: "ein Abschied", dank: "ein Dank oder Lob", ja: "ein Ja", nein: "ein Nein", ausweichen: "ausweichend (egal, weiß nicht)", beleidigung: "eine Beleidigung" };
const BEZUG = { mag: "Ich mag", mag_nicht: "Ich mag nicht", macht: "Ich mache oder spiele", hat: "Ich habe", hat_nicht: "Ich habe nicht", ist: "Ich bin", will: "Ich will", wohnt: "Ich wohne in", alter: "Mein Alter ist", heisst: "Ich heiße", fühlt: "Ich fühle mich" };
const THEMEN = { "": "nichts davon", hobby: "Hobby", sport: "Sport", musik: "Musik", essen: "Essen", spiel: "Spiele", serie: "Serien und Filme", tier: "Tiere", arbeit: "Arbeit und Schule", wohnort: "Wohnort", ziel: "Ziele", urlaub: "Urlaub", morgen: "Morgens und abends" };
let deutung = null, wegTimer = 0;

async function rufe(name, ...werte) {
  const a = await fetch("/" + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(werte) });
  if (!a.ok) throw Error(a.status === 400 ? await a.json() : "Das hat nicht geklappt.");
  return a.json();
}
const melde = t => { $("meldung").textContent = t; };
const versuche = f => async ev => { ev?.preventDefault?.(); try { await f(ev); } catch (e) { const weg = e instanceof TypeError; $("jetzt").textContent = weg ? "Kortex läuft nicht mehr. Starte ihn neu." : e.message; melde(weg ? "Kortex läuft nicht mehr. Starte ihn neu." : e.message); } };

function zeige({ ich, er, gedanken }) {
  const e = el("div", er, "er"), d = el("details"); d.append(el("summary", "Seine Gedanken dazu"), ...gedanken.map(g => el("code", g))); e.append(d);
  $("verlauf").append(el("div", ich, "ich"), e); $("verlauf").scrollTop = 1e9;
}
function anfang() {
  const i = el("div"); i.id = "ideen";
  i.append(...IDEEN.map(t => { const b = el("button", t); b.type = "button"; b.onclick = versuche(() => sende(t)); return b; }));
  $("verlauf").replaceChildren(el("p", "Erzähl ihm von dir oder frag ihn nach seinem Leben in der Übungswelt. Kurze Sätze klappen am besten.", "klein"), i);
}
async function sende(t) {
  if (!t) return;
  $("ideen")?.remove(); zeige(await rufe("schreibe", t)); await stand();
}
async function stand() {
  const s = await rufe("stand"), n = s.fakten.length + s.woerter.length;
  $("jetzt").textContent = s.jetzt ? "In seiner Übungswelt: " + s.jetzt.replace(/^habe /, "hat ").replace(/^bin /, "ist ") : "In seiner Übungswelt ruht er sich jetzt aus.";
  $("kopftitel").textContent = n ? `Was er schon weiß (${n})` : "Was er über dich weiß";
  const liste = xs => { const u = el("ul"); u.append(...xs.map(x => el("li", x))); return u; };
  $("wissen").replaceChildren(...(s.fakten.length ? [liste(s.fakten)] : [el("p", "Noch nichts. Erzähl ihm etwas von dir.", "klein")]),
    ...(s.woerter.length ? [el("p", "Wörter, die du ihm beigebracht hast:", "klein"), liste(s.woerter)] : []), el("p", "Gedächtnis: " + s.datei, "klein"));
  $("zahl").textContent = s.saetze.length ? `Deine Sätze (${s.saetze.length})` : "Deine Sätze";
  $("los").disabled = !s.ueben.geht || !s.saetze.length || s.ueben.laeuft;
  $("stand").textContent = s.ueben.text || (!s.ueben.geht ? "Deine Sätze gelten sofort, wenn du sie genauso wieder schreibst. Damit er auch ähnliche besser versteht, braucht er das Zusatzpaket numpy, siehe Anleitung." :
    s.saetze.length ? "Beim Üben lernt er, auch ähnliche Sätze zu verstehen. Am meisten bringt es ab etwa 20 Sätzen." : "Noch keine.");
  $("saetze").replaceChildren(...s.saetze.map(x => { const z = el("div", null, "satz"), t = el("div"), b = el("button", "Löschen"); b.type = "button"; t.append(el("div", x.text), el("div", x.sinn, "klein"));
    b.onclick = versuche(async () => { await rufe("loesche", x.text); await stand(); }); z.append(t, b); return z; }), );
  $("lesestand").textContent = s.lesen;
  $("textliste").replaceChildren(...s.texte.map(x => { const z = el("div", null, "satz"), t = el("div"), b = el("button", "Löschen"); b.type = "button"; t.append(el("div", x.name), el("div", x.zahl.toLocaleString("de") + " Wörter", "klein"));
    b.onclick = versuche(async () => { await rufe("loesche_text", x.name); await stand(); }); z.append(t, b); return z; }));
}
async function dateitext(d) {                       // ältere Textdateien sind oft nicht UTF-8
  const b = await d.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}
const waehle = (s, werte) => s.replaceChildren(...Object.entries(werte).map(([k, v]) => { const o = el("option", v); o.value = k; return o; }));
function faktZeile([b, w] = ["mag", ""]) {
  const z = el("div", null, "zeile"), s = el("select"), i = el("input", null, "wert"), x = el("button", "Weg"); waehle(s, BEZUG); s.value = b; s.setAttribute("aria-label", "Was der Satz über dich sagt");
  i.value = w; i.maxLength = 60; i.placeholder = "Wort aus dem Satz"; i.setAttribute("aria-label", "Wort dazu"); x.type = "button"; x.onclick = () => z.remove(); z.append(s, i, x); $("fakten").append(z); return i;
}
waehle($("art"), ARTEN); waehle($("thema"), THEMEN);
const merke = async (art, thema, fakten) => { await rufe("lehre", deutung.text, art, thema || null, fakten); $("deutung").hidden = $("richtig").hidden = true; $("satz").value = ""; melde("Gemerkt."); $("satz").focus(); await stand(); };
$("pruefe").onsubmit = versuche(async () => {
  const t = $("satz").value.trim(); if (!t) return;
  deutung = await rufe("deute", t); melde(""); $("sinn").textContent = `Er hält ihn für ${ARTEN[deutung.art]}. ${deutung.sinn}`; $("deutung").hidden = false; $("richtig").hidden = true;
});
$("stimmt").onclick = versuche(() => merke(deutung.art, deutung.thema, deutung.fakten.filter(f => f[0] in BEZUG)));
$("falsch").onclick = () => { $("art").value = deutung.art; $("thema").value = deutung.thema ?? ""; $("fakten").replaceChildren(); deutung.fakten.filter(f => f[0] in BEZUG).forEach(faktZeile); $("richtig").hidden = false; };
$("mehr").onclick = () => faktZeile().focus();
$("merke").onclick = versuche(() => merke($("art").value, $("thema").value, [...$("fakten").children].map(z => [z.children[0].value, z.children[1].value])));
$("waehle").onclick = () => $("datei").click();
$("datei").onchange = async () => {
  const ds = [...$("datei").files], schlecht = []; $("datei").value = "";
  for (const d of ds) { $("textmeldung").textContent = `Lädt ${d.name}`; try { await rufe("lies_text", d.name, await dateitext(d)); } catch (e) { schlecht.push(`${d.name}: ${e.message}`); } }
  $("textmeldung").textContent = schlecht.join(" "); versuche(stand)();
};
$("los").onclick = versuche(async () => { await rufe("uebe"); await stand(); });
$("form").onsubmit = versuche(async () => { const t = $("text").value.trim(); $("text").value = ""; await sende(t); });
$("weg").onclick = versuche(async () => {
  clearTimeout(wegTimer);
  if ($("weg").textContent !== "Wirklich löschen?") { $("weg").textContent = "Wirklich löschen?"; wegTimer = setTimeout(() => { $("weg").textContent = "Gespräche löschen"; }, 5000); return; }
  $("weg").textContent = "Gespräche löschen"; await rufe("vergiss"); anfang(); await stand();
});
$("beende").onclick = versuche(async () => { await rufe("beende"); document.querySelector("main").replaceChildren(el("p", "Kortex schläft, alles ist gespeichert. Du kannst dieses Fenster schließen.", "klein")); document.querySelector("nav").remove(); $("beende").remove(); $("jetzt").textContent = ""; clearInterval(takt); });
for (const b of document.querySelectorAll("nav button")) b.onclick = () => { for (const x of document.querySelectorAll("nav button")) { x.setAttribute("aria-pressed", x === b); $(x.dataset.zu).hidden = x !== b; } };
$("kopf").open = matchMedia("(min-width:900px)").matches;
const takt = setInterval(versuche(async () => { if (!document.hidden && !$("saetze").contains(document.activeElement) && !$("textliste").contains(document.activeElement)) await stand(); }), 4000);
versuche(async () => { const v = await rufe("verlauf"); if (v.length) v.forEach(zeige); else anfang(); await stand(); })();
}
