// Kartenansicht von oben. Sie zeigt nur, was der Kern berechnet, und reicht deine Eingaben an ihn weiter.
import { PLACES, HOMES, W, H, hourOf, fmtTime, clamp, dist, dayNo } from '../core/world.js';
import { describeHobbies, activity } from '../core/hobbies.js';
import { createState, advance, interact, playerSay, PLAYER_INTENTS, PLAYER_INTENT_LABELS, movePlayer, nearestNpc, opinionOf, ACTIONS, NEED_LABELS, PLAYER } from '../core/sim.js';
import { peekRelation, stageOf, describe } from '../core/relations.js';
import { causeChain } from '../core/events.js';
import { TOPICS, moodWord, influenceText } from '../core/influence.js';
import { describePlan, planById } from '../core/plans.js';
import { feelingWord, describeGoal, describeDay } from '../core/inner.js';
import { biography } from '../core/story.js';
import { rufWord, itemLabel, chronikText } from '../core/village.js';
import { describeMoney } from '../core/economy.js';
import { describeMacht } from '../core/macht.js';
import { describeGlaube, villageGlaube } from '../core/glaube.js';
import { describeRecht, ruleLines } from '../core/verstoss.js';
import { describeGeheimnis, playerKnows } from '../core/geheimnis.js';
import { strongest, lessonText, strengthDots } from '../core/learning.js';
import { describeKultur, dorfgutLines } from '../core/kultur.js';
import { describeJahr, dorfJahrLinien, jahreszeitName } from '../core/jahr.js';
import { describeWissen, dorfWissenLinien } from '../core/wissen.js';
import { describeDorffrage, dorfLines } from '../core/dorffrage.js';
import { describeTraum } from '../core/traum.js';
import { serialize, deserialize } from '../core/save.js';
import { belegText } from '../core/sprache/index.js';
import { PHASE_LABEL, phase, isKind, residents, kinderVon, elternVon, geschwister } from '../core/leben.js';
import { paarOf, partnerOf } from '../core/paar.js';
import { loveWord } from '../core/liebe.js';
import { createVoice } from '../llm/voice.js';
import { proxyProvider, openRouterProvider, freeModels } from '../llm/providers.js';
import { describeGesundheit } from '../core/gesundheit.js';
import { describeRausch } from '../core/rausch.js';
import { describeBeruf } from '../core/beruf.js';
import { describeTier } from '../core/tier.js';
import { becomeResident, leaveResident, describeDu, duRuf } from '../core/du.js';
import { duEat, duSleep, duWork, duTakeJob, duHobby, duGive, duBuy, duApologize, essenFehlt, schlafenFehlt, arbeitFehlt, hobbyFehlt, schenkenFehlt, kaufenFehlt, entschuldigenFehlt, HOBBY_LIST, JOB_LIST } from '../core/du-tun.js';
import { duBorrow, duRepay, leihenFehlt, zurueckFehlt } from '../core/du-geld.js';
import { duBreakRule, nehmenFehlt } from '../core/du-recht.js';
import { duCandidate, duCampaign, duDorffrage, wahlFehlt, werbenFehlt, dorffrageFehlt, DORFFRAGEN } from '../core/du-amt.js';
import { erinnerungsAnsicht } from '../core/erinnern.js';
import { describeSelbst } from '../core/selbstbild.js';
import { describeZwiespalt } from '../core/zwiespalt.js';
import { initGehirn, describeGehirn, spracheZeilen, dorfWoerter, protokollZeilen, dorfProtokoll, PROTOKOLL_HINWEIS, zuletztGelernt } from '../core/gehirn/index.js';
import { zeichneGehirn } from './gehirn-bild.js';
import { describeForm, describeMarotten, describeVermutung, describeLaune, wetterWort } from '../core/menschlich2.js';
import { describeM3, initMenschlich3 } from '../core/menschlich3.js';
import { describeWelt, initWeltteile } from '../core/weltteile.js';
import { erfindenAn, nimmErfindung, describeErfindungen } from '../core/erfinden.js';
import { erfindeMitModell, erfindenBudget } from '../llm/erfinden.js';
import { entdeckenAn, describeEntdecken, describeKoennen } from '../core/entdecken/index.js';
import { benenneMitModell, naechstesUnbenannt } from '../llm/entdecken.js';

const SAVE_KEY = 'freeTheNpcs.spielstand';
const $ = (id) => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Spielstand ----------
function loadStored() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    return text ? deserialize(text) : null;
  } catch {
    return null; // Kein oder unlesbarer Stand: mit einem neuen Dorf beginnen.
  }
}
function store() {
  try { localStorage.setItem(SAVE_KEY, serialize(state)); return true; } catch { return false; }
}
const newSeed = () => (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;

// Standards der Ansicht (der Kern bleibt ohne Angabe ruhig): Dorfleben 'lebhaft', erfinden 'an', entdecken 'an'; ältere Spielstände ohne Angabe bekommen sie
const mitDorfleben = (s) => { (s.settings ??= {}).dorfleben ??= 'lebhaft'; s.settings.erfinden ??= 'an'; s.settings.entdecken ??= 'an'; s.settings.eigensinn ??= 'an'; return s; };
let state = mitDorfleben(loadStored() || createState(newSeed()));
let bioOpen = false, protOpen = false, selected = 3, speed = 1, paused = false, lastLoggedId = 0;
const npcById = (id) => state.npcs.find((n) => n.id === id) || state.npcs[0];
const colorOf = (name) => (state.npcs.find((n) => n.name === name) || {}).col || 'var(--fg)';

function note(text) {
  $('saveNote').textContent = text;
  clearTimeout(note.timer);
  note.timer = setTimeout(() => { $('saveNote').textContent = ''; }, 4000);
}
// Einstellung „Sprache“: reich (Sprachkern) oder einfach (alte Satzbausteine); nur Worte ändern sich, nie Zahlen
function syncSprache() { state.settings ??= {}; state.settings.sprache ??= 'reich'; $('sprache').value = state.settings.sprache; }
function useState(next) {
  state = mitDorfleben(next); $('cLebhaft').checked = state.settings.dorfleben === 'lebhaft'; $('cErfinden').checked = state.settings.erfinden === 'an'; $('cEntdecken').checked = state.settings.entdecken === 'an'; $('cRausch').checked = state.settings?.rausch !== false; $('cGehirn').checked = state.settings?.gehirn !== 'aus'; $('cM3').checked = state.settings?.menschlich3 !== 'aus'; $('cDinge').checked = state.settings?.dinge !== 'aus'; $('cKoerper').checked = state.settings?.koerper !== 'aus'; $('cJahr').checked = state.settings?.jahr !== 'aus'; if (!state.npcs.some((n) => n.id === selected)) selected = state.npcs[0].id; lastLoggedId = 0; syncSprache();
  for (const rec of state.talks || []) seen.add(rec);
  $('log').replaceChildren(); chronikKey = ''; dorfKey = ''; duKey = ''; renderLog(); renderChronik(); renderDorf(); renderInspector(); store();
}

$('bExport').onclick = () => {
  const url = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `kleinfeld-${fmtTime(state.t).replace(/[ :]/g, '-')}.json` });
  a.click(); URL.revokeObjectURL(url); note('Spielstand als Datei gesichert.');
};
$('bImport').onclick = () => $('fImport').click();
$('fImport').onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try { useState(deserialize(await file.text())); note('Spielstand geladen.'); }
  catch (err) { note(err.message); }
};
$('bReset').onclick = () => {
  if (!confirm('Das jetzige Dorf mit allen Erinnerungen geht verloren. Wirklich ein neues Dorf beginnen?')) return;
  useState(mitDorfleben(createState(newSeed()))); note('Ein neues Dorf beginnt.');
};
setInterval(() => { if (!store()) note('Automatisches Speichern ist in diesem Browser nicht möglich.'); }, 10000);
addEventListener('pagehide', store);

// ---------- Eingaben ----------
const keys = {};
addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if (k === 'e') doInteract(1);
  if (k === 'q') doInteract(-1);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
$('bGreet').onclick = () => doInteract(1);
$('bShove').onclick = () => doInteract(-1);
function doInteract(sign) {
  const n = interact(state, sign);
  if (n) { selected = n.id; renderInspector(); }
}
function toWorld(e) {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
}
cv.addEventListener('pointerdown', (e) => {
  const p = toWorld(e);
  const hit = state.npcs.find((n) => dist(n, p) < 18);
  if (hit) { selected = hit.id; renderInspector(); }
  else { state.player.tx = p.x; state.player.ty = p.y; }
});
// ---------- Sprechen und Sprachmodell ----------
const LEVEL_KEY = 'freeTheNpcs.sprachstufe';
const voice = createVoice({ level: 'ohne' });
let llm = null; const setProv = (p) => { llm = p; voice.setProvider(p); }; // derselbe Anbieter dient auch dem Erfinden mit Sprachmodell
const savedLevel = () => { try { return localStorage.getItem(LEVEL_KEY); } catch { return null; } };
const showStats = () => { const s = voice.stats(); $('llmStats').textContent = voice.level === 'ohne' && !s.calls ? '' : `Aufrufe ${s.calls} · Tokens ${s.inputTokens}/${s.outputTokens}`; };
$('level').value = 'ohne';
syncSprache();
$('sprache').onchange = () => { state.settings ??= {}; state.settings.sprache = $('sprache').value; store(); renderInspector(); };
$('level').onchange = () => {
  voice.setLevel($('level').value);
  try { localStorage.setItem(LEVEL_KEY, voice.level); } catch { /* ohne Speicher geht es auch */ }
  showStats();
};
(async () => { // Ist auf dem Server ein Schlüssel eingerichtet?
  let ok = false;
  try { ok = (await (await fetch('/api/llm')).json()).available === true; } catch { /* kein Server */ }
  if (ok) setProv(proxyProvider());
  else if (!connectOpenRouter()) { lockLevels(true); $('llmNote').textContent = 'Kein Sprachmodell eingerichtet.'; return; }
  restoreLevel();
})();
// Kostenlose Modelle über OpenRouter: Schlüssel und Modell liegen nur im Browser.
const OR_KEY = 'freeTheNpcs.openrouterSchluessel', OR_MODEL = 'freeTheNpcs.openrouterModell';
const stored = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
function lockLevels(on) { for (const o of $('level').options) if (o.value !== 'ohne') o.disabled = on; }
function restoreLevel() { const l = savedLevel(); if (['sparsam', 'voll'].includes(l)) { $('level').value = l; voice.setLevel(l); } }
function connectOpenRouter() {
  const key = stored(OR_KEY), model = stored(OR_MODEL);
  if (!key || !model) return false;
  setProv(openRouterProvider({ key, model })); lockLevels(false);
  $('llmNote').textContent = `OpenRouter: ${model}`;
  return true;
}
$('orKey').value = stored(OR_KEY);
$('orSave').onclick = () => {
  const key = $('orKey').value.trim(), model = $('orModel').value;
  if (!key || !model) { $('llmNote').textContent = 'Bitte Schlüssel eintragen und ein Modell wählen.'; return; }
  try { localStorage.setItem(OR_KEY, key); localStorage.setItem(OR_MODEL, model); } catch { /* ohne Speicher gilt es bis zum Neuladen nicht */ }
  if (connectOpenRouter() && voice.level === 'ohne') { $('level').value = 'sparsam'; $('level').onchange(); }
};
$('orClear').onclick = () => {
  try { localStorage.removeItem(OR_KEY); localStorage.removeItem(OR_MODEL); } catch { /* nichts zu löschen */ }
  $('orKey').value = ''; setProv(null); $('level').value = 'ohne'; $('level').onchange(); lockLevels(true);
  $('llmNote').textContent = 'Kein Sprachmodell eingerichtet.';
};
$('orBox').ontoggle = async () => { // Modellliste erst laden, wenn jemand den Bereich öffnet
  if (!$('orBox').open || $('orModel').dataset.loaded) return;
  try {
    const list = await freeModels(), cur = stored(OR_MODEL);
    $('orModel').innerHTML = list.map((m) => `<option value="${esc(m.id)}"${m.id === cur ? ' selected' : ''}>${esc(m.name)}</option>`).join('') || '<option value="">Keine kostenlosen Modelle gefunden</option>';
    $('orModel').dataset.loaded = '1';
  } catch { $('orModel').innerHTML = '<option value="">Liste nicht erreichbar</option>'; }
};
$('sayForm').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('sayText').value.trim();
  if (!text) return;
  if (!nearestNpc(state, 55)) { note('Niemand in der Nähe.'); return; }
  $('sayText').value = '';
  const { intent } = await voice.classify(text, PLAYER_INTENTS);
  const r = playerSay(state, intent, text);
  if (!r) { note('Niemand in der Nähe.'); return; }
  selected = state.npcs.find((n) => n.name === r.npc).id; renderInspector(); showStats();
};

// Gespräche asynchron umformulieren; die Simulation wartet nie darauf
const seen = new WeakSet(), reworkQueue = [];
let working = false;
async function rework() {
  if (working) return; working = true;
  while (reworkQueue.length) {
    const rec = reworkQueue.shift(), important = Math.abs(rec.mood) >= 15 || rec.who.includes(PLAYER) || rec.turns.some((t) => ['geruecht', 'spott', 'entschuldigung', 'kompliment'].includes(t.intent));
    for (const t of rec.turns) {
      if (t.speaker === PLAYER) continue; // deine eigenen Worte bleiben, wie du sie schreibst
      const sp = state.npcs.find((n) => n.name === t.speaker);
      const said = await voice.reword({ speaker: t.speaker, speakerTrait: sp?.trait ?? '', listener: t.listener, intent: t.intent, intentLabel: PLAYER_INTENT_LABELS[t.intent] ?? t.intent, text: t.text, mood: rec.mood, important });
      if (said === t.text) continue;
      t.said = said;
      if (sp?.bubble?.txt === t.text) sp.bubble.txt = said;
    }
    showStats();
  }
  working = false;
}
function watchTalks() {
  for (const rec of state.talks || []) {
    if (seen.has(rec)) continue;
    seen.add(rec);
    if (voice.level !== 'ohne' && !rec.turns.some((t) => t.said)) { reworkQueue.push(rec); rework(); }
  }
}
for (const rec of state.talks || []) seen.add(rec); // alte Gespräche bleiben unverändert

$('pause').onclick = (e) => {
  paused = !paused; e.target.setAttribute('aria-pressed', paused); e.target.textContent = paused ? 'Weiter' : 'Pause';
};
document.querySelectorAll('[data-speed]').forEach((b) => {
  b.onclick = () => {
    speed = +b.dataset.speed;
    document.querySelectorAll('[data-speed]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  };
});

// ---------- Du als Bewohner ----------
// Das Fenster wird nur neu gebaut, wenn sich etwas ändert (sonst gingen Auswahl und Klicks verloren)
let duKey = '', pickHobby = 'angeln', pickJob = 'buero', pickFrage = 'park';
const NEED_DU = { hunger: 'Sattheit', energy: 'Energie', social: 'Kontakte', fun: 'Spaß' };
$('cRausch').checked = state.settings?.rausch !== false;
$('cLebhaft').checked = state.settings?.dorfleben === 'lebhaft';
$('cLebhaft').onchange = () => { (state.settings ??= {}).dorfleben = $('cLebhaft').checked ? 'lebhaft' : 'ruhig'; note($('cLebhaft').checked ? 'Lebhaftes Dorfleben: an' : 'Lebhaftes Dorfleben: aus (ruhig)'); store(); };
$('cRausch').onchange = () => { (state.settings ??= {}).rausch = $('cRausch').checked; note($('cRausch').checked ? 'Rauschmittel im Dorf: an' : 'Rauschmittel im Dorf: aus'); store(); };
// Lernendes Gehirn an oder aus (state.settings.gehirn); aus: die Nutzen-KI entscheidet allein, Gelerntes bleibt im Spielstand liegen
$('cGehirn').checked = state.settings?.gehirn !== 'aus';
$('cGehirn').onchange = () => {
  (state.settings ??= {}).gehirn = $('cGehirn').checked ? 'lernend' : 'aus'; initGehirn(state);
  note($('cGehirn').checked ? 'Lernendes Gehirn: an' : 'Lernendes Gehirn: aus'); store(); renderInspector();
};
// Menschlicher, Teil 3 an oder aus (state.settings.menschlich3); aus: Groll, Vermissen, Prägung, Krisen und Rollen ruhen, Gelerntes bleibt im Spielstand liegen
$('cM3').checked = state.settings?.menschlich3 !== 'aus';
$('cErfinden').checked = state.settings?.erfinden === 'an';
$('cErfinden').onchange = () => { (state.settings ??= {}).erfinden = $('cErfinden').checked ? 'an' : 'aus'; note($('cErfinden').checked ? 'Bewohner erfinden Neues: an' : 'Bewohner erfinden Neues: aus'); store(); renderInspector(); };
$('cEntdecken').checked = state.settings?.entdecken === 'an';
$('cEntdecken').onchange = () => { (state.settings ??= {}).entdecken = $('cEntdecken').checked ? 'an' : 'aus'; note($('cEntdecken').checked ? 'Bewohner entdecken Neues: an' : 'Bewohner entdecken Neues: aus'); store(); renderInspector(); };
// Entdecken mit Sprachmodell: höchstens alle zwei Minuten bekommt eine Entdeckung einen schöneren Namen (nur Wortlaut)
let entLaeuft = false;
setInterval(async () => {
  if (entLaeuft || paused || !llm || voice.level === 'ohne' || !entdeckenAn(state)) return;
  const kon = naechstesUnbenannt(state); if (!kon) return;
  entLaeuft = true;
  try { const alt = kon.wort, r = await benenneMitModell({ state, kon, provider: llm }); if (r.ok) { note(`„${alt}“ heißt jetzt „${kon.wort}“`); renderInspector(); } } finally { entLaeuft = false; }
}, 120000);
// Erfinden mit Sprachmodell: ist ein Modell eingerichtet und die Sprachstufe nicht „ohne“, denkt sich höchstens dreimal je Dorftag
// der Bewohner mit der größten Langeweile etwas völlig Neues aus. Das Dorf prüft die Idee und nimmt sie auf (nimmErfindung).
const erfBudget = erfindenBudget({ proTag: 3 });
let erfLaeuft = false;
setInterval(async () => {
  const tag = dayNo(state.t);
  if (erfLaeuft || paused || !llm || voice.level === 'ohne' || !erfindenAn(state) || !erfBudget.darf(tag)) return;
  const npc = state.npcs.filter((n) => !isKind(n) && n.action !== 'sleep').sort((a, b) => a.needs.fun - b.needs.fun)[0];
  if (!npc || npc.needs.fun > 45) return;
  erfLaeuft = true; erfBudget.zaehle(tag);
  try { const r = await erfindeMitModell({ state, npc, provider: llm, aufnehmen: nimmErfindung }); if (r.ok) { note(`${npc.name} hat sich etwas Neues ausgedacht: ${r.erf.name}`); renderInspector(); } } finally { erfLaeuft = false; }
}, 20000);
$('cM3').onchange = () => {
  (state.settings ??= {}).menschlich3 = $('cM3').checked ? 'an' : 'aus'; initMenschlich3(state);
  note($('cM3').checked ? 'Menschlicher, Teil 3: an' : 'Menschlicher, Teil 3: aus'); store(); renderInspector();
};
// Dinge in der Welt, Körpergefühl mit Sehen und Hören (state.settings.dinge / koerper); aus: nichts entsteht, Gelerntes bleibt liegen
for (const [id, key, name] of [['cDinge', 'dinge', 'Dinge in der Welt'], ['cKoerper', 'koerper', 'Körpergefühl, Sehen und Hören'], ['cJahr', 'jahr', 'Jahreslauf']]) {
  $(id).checked = state.settings?.[key] !== 'aus';
  $(id).onchange = () => { (state.settings ??= {})[key] = $(id).checked ? 'an' : 'aus'; initWeltteile(state); note(`${name}: ${$(id).checked ? 'an' : 'aus'}`); store(); renderInspector(); };
}
$('bResident').onclick = () => {
  const r = state.du ? leaveResident(state) : becomeResident(state);
  note(r.text); duKey = ''; renderDu(); renderDorf(); renderLog();
};
function duActs() {
  const near = nearestNpc(state, 55), d = state.du, who = near ? ` (${near.name})` : '';
  const sel = (id, list, cur) => `<select data-pick="${id}" aria-label="${id}">${list.map((o) => `<option value="${esc(o.key ?? o.id)}"${(o.key ?? o.id) === cur ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  const act = (id, label, hint, extra = '') => `<span class="act">${extra}<button data-act="${id}"${hint ? ' disabled' : ''}>${esc(label)}</button>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</span>`;
  return [
    act('essen', `Essen (9 €)`, essenFehlt(state)), act('schlafen', 'Schlafen', schlafenFehlt(state)), act('arbeiten', 'Arbeiten (2 Std.)', arbeitFehlt(state)),
    act('job', 'Stelle annehmen', null, sel('job', JOB_LIST, pickJob)), act('hobby', 'Üben (1 Std.)', hobbyFehlt(state, pickHobby), sel('hobby', HOBBY_LIST, pickHobby)),
    act('schenken', `5 € schenken${who}`, schenkenFehlt(state, 5)), act('kaufen', `Etwas kaufen${who}`, kaufenFehlt(state)), act('entschuldigen', `Entschuldigen${who}`, entschuldigenFehlt(state)),
    act('leihen', `20 € leihen${who}`, leihenFehlt(state)), act('zurueck', 'Schulden zurückzahlen', zurueckFehlt(state)),
    act('nehmen', `Heimlich Geld nehmen${who}`, nehmenFehlt(state)),
    act('kandidieren', 'Als Dorfstimme kandidieren', wahlFehlt(state)), act('werben', `Um Stimmen werben${who}`, werbenFehlt(state)),
    ...(d.amt ? [act('frage', 'Dorf fragen', dorffrageFehlt(state, pickFrage), sel('frage', DORFFRAGEN, pickFrage))] : []),
  ].join('');
}
function renderDu() {
  const box = $('du'), btn = $('bResident');
  btn.textContent = state.du ? 'Wieder Besucher sein' : 'Als Bewohner einziehen'; btn.setAttribute('aria-pressed', !!state.du);
  box.hidden = !state.du;
  if (!state.du) { duKey = ''; return; }
  const d = state.du, lines = describeDu(state), acts = duActs(), key = JSON.stringify([Object.values(d.needs).map(Math.round), lines, acts]);
  if (key === duKey) return;
  duKey = key;
  const rf = duRuf(state);
  box.innerHTML = `<div class="lbl">Du</div>
    ${Object.entries(NEED_DU).map(([k, l]) => `<div class="row"><span>${l}</span><span class="bar"><i style="width:${d.needs[k]}%;background:${d.needs[k] < 25 ? 'var(--bad)' : 'var(--good)'}"></i></span><span class="num">${Math.round(d.needs[k])}</span></div>`).join('')}
    ${lines.map((l) => `<div class="trait">${esc(l)}</div>`).join('')}
    <div class="trait" title="Mittel über Freundlichkeit, Verlässlichkeit, Großzügigkeit und Tüchtigkeit">Ruf-Wert: ${rf.score > 0 ? '+' : ''}${rf.score}</div>
    <div class="acts">${acts}</div>`;
}
$('du').addEventListener('change', (e) => {
  const p = e.target.dataset.pick;
  if (p === 'hobby') pickHobby = e.target.value; if (p === 'job') pickJob = e.target.value; if (p === 'frage') pickFrage = e.target.value;
  duKey = ''; renderDu();
});
$('du').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b || b.disabled) return;
  const near = nearestNpc(state, 55), A = {
    essen: () => duEat(state), schlafen: () => duSleep(state), arbeiten: () => duWork(state, 2), job: () => duTakeJob(state, pickJob), hobby: () => duHobby(state, pickHobby, 1),
    schenken: () => duGive(state, 5), kaufen: () => duBuy(state), entschuldigen: () => duApologize(state), leihen: () => duBorrow(state, near?.name, 20), zurueck: () => duRepay(state),
    nehmen: () => duBreakRule(state, 'diebstahl'), kandidieren: () => duCandidate(state), werben: () => duCampaign(state), frage: () => duDorffrage(state, pickFrage),
  };
  const r = A[b.dataset.act]();
  note(r.text); duKey = ''; renderDu(); renderLog(); renderDorf(); renderInspector();
});

// ---------- Protokoll ----------
function renderLog() {
  const el = $('log');
  for (const ev of state.events) {
    if (ev.id <= lastLoggedId) continue;
    lastLoggedId = ev.id;
    const row = document.createElement('div');
    const time = document.createElement('span'); time.textContent = fmtTime(ev.t).slice(3) + ' ';
    const text = document.createElement('span'); text.className = 'who-ev'; text.textContent = ev.text; text.style.color = colorOf(ev.actor);
    const because = document.createElement('span'); because.className = 'because'; because.textContent = ` · ${ev.actor} ${ev.reason}`;
    row.append(time, text, because); el.prepend(row);
    while (el.children.length > 60) el.lastChild.remove();
  }
}

// Dorfchronik: die letzten 30 Einträge, der jüngste oben; nur neu bauen, wenn sich etwas geändert hat
let chronikKey = '';
function renderChronik() {
  const ch = state.chronik || [], key = `${ch.length}:${ch.at(-1)?.text ?? ''}`;
  if (key === chronikKey) return;
  chronikKey = key;
  const lines = chronikText(state, { limit: 30 }).reverse();
  $('chronikList').innerHTML = lines.length ? lines.map((l) => `<li>${esc(l)}</li>`).join('') : '<li>Noch nichts Wichtiges geschehen.</li>';
}

// Dorf: Dorfstimme, Kasse (öffentlich) und lebende Glauben mit Anhängern; nur neu bauen, wenn sich etwas geändert hat
let dorfKey = '';
function renderDorf() {
  const m = state.macht, gl = villageGlaube(state), rules = ruleLines(state), knows = playerKnows(state), key = JSON.stringify([state.npcs.length, (state.paare ?? []).length, (state.verstorbene ?? []).length, m?.stimme, m?.since, Math.round(m?.kasse ?? 0), m?.wahl?.candidates.map((c) => c.name), state.du?.amt?.since, state.du?.wahl?.at, gl, rules, knows, dorfLines(state), dorfgutLines(state), dorfJahrLinien(state), dorfWissenLinien(state)]);
  if (key === dorfKey) return;
  dorfKey = key;
  const amt = state.du?.amt ? `Dorfstimme: Du seit Tag ${dayNo(state.du.amt.since)}` : state.du?.wahl ? `Keine Dorfstimme; du stehst zur Wahl am ${esc(fmtTime(state.du.wahl.at))}` : m?.stimme ? `Dorfstimme: ${esc(m.stimme)} seit Tag ${dayNo(m.since)}` : m?.wahl ? `Keine Dorfstimme; Wahl am ${esc(fmtTime(m.wahl.at))} (${m.wahl.candidates.map((c) => esc(c.name)).join(', ')})` : 'Keine Dorfstimme.';
  const tote = state.verstorbene ?? [];
  $('dorf').innerHTML = `<div class="lbl">Dorf</div><div class="trait">${state.npcs.length} Bewohner, ${(state.paare ?? []).length} ${(state.paare ?? []).length === 1 ? 'Paar' : 'Paare'}<br>${amt}<br>Dorfkasse: ${Math.round(m?.kasse ?? 0)} €</div>
    <details><summary class="lbl">Verstorbene (${tote.length})</summary>${tote.length ? tote.map((v) => `<div class="trait"><b>${esc(v.name)}</b>, ${v.age} Jahre, gestorben Tag ${dayNo(v.t)}${(v.lines ?? []).length ? `<br>${v.lines.map(esc).join('<br>')}` : ''}</div>`).join('') : '<div class="trait">Niemand.</div>'}</details>
    ${gl.length ? gl.map((b) => `<div class="trait">Glaube „${esc(b.saying)}“ – ${b.followers.map(esc).join(', ')}</div>`).join('') : '<div class="trait">Kein Dorfglaube.</div>'}
    <div class="lbl">Dorffrage</div>${dorfLines(state).map((l) => `<div class="trait">${esc(l)}</div>`).join('')}
    ${dorfJahrLinien(state).length ? `<div class="lbl">Jahreslauf</div>${dorfJahrLinien(state).map((l) => `<div class="trait">${esc(l)}</div>`).join('')}` : ''}
    ${dorfWissenLinien(state).length ? `<div class="lbl">Wissen und Werke</div>${dorfWissenLinien(state).map((l) => `<div class="trait">${esc(l)}</div>`).join('')}` : ''}
    <div class="lbl">Dorfgut</div>${dorfgutLines(state).length ? dorfgutLines(state).map((l) => `<div class="trait">${esc(l)}</div>`).join('') : '<div class="trait">Noch kein Dorfgut.</div>'}
    <div class="lbl">Dorfregeln</div>${rules.length ? rules.map((l) => `<div class="trait">${esc(l)}</div>`).join('') : '<div class="trait">Keine Regeln.</div>'}
    <div class="lbl">Was du weißt</div>${knows.length ? knows.map((l) => `<div class="trait">${esc(l)}</div>`).join('') : '<div class="trait">Dir hat noch niemand etwas anvertraut.</div>'}`;
}

// ---------- Zeichnen ----------
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function draw() {
  const player = state.player, npcs = state.npcs, sel = npcById(selected);
  ctx.fillStyle = '#3b4a35'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#5b5a4c'; ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(135, 140); ctx.lineTo(470, 295); ctx.lineTo(830, 150);
  ctx.moveTo(470, 295); ctx.lineTo(780, 450); ctx.moveTo(470, 295); ctx.lineTo(160, 470); ctx.moveTo(470, 295); ctx.lineTo(440, 100); ctx.stroke();
  for (const k of ['platz', 'park']) { const p = PLACES[k]; ctx.fillStyle = p.col; roundRect(p.x, p.y, p.w, p.h, 14); ctx.fill(); }
  ctx.fillStyle = '#3e6a3a';
  for (const [x, y] of [[680, 380], [740, 520], [880, 400], [860, 540], [800, 370], [700, 470]]) { ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#6a8aa8'; ctx.beginPath(); ctx.ellipse(800, 470, 46, 26, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#a8977a'; ctx.beginPath(); ctx.arc(470, 295, 16, 0, 7); ctx.fill();
  for (const k of ['baeckerei', 'buero']) {
    const p = PLACES[k];
    ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(p.x + 4, p.y + 5, p.w, p.h, 6); ctx.fill();
    ctx.fillStyle = p.col; roundRect(p.x, p.y, p.w, p.h, 6); ctx.fill();
  }
  ctx.textAlign = 'center';
  HOMES.forEach((hm, i) => {
    if (state.du?.home === i) { // dein Haus
      ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(hm.x + 3, hm.y + 4, hm.w, hm.h, 5); ctx.fill();
      ctx.fillStyle = '#7a6658'; roundRect(hm.x, hm.y, hm.w, hm.h, 5); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(hm.x + hm.w / 2 - 6, hm.y + (hm.y < 100 ? hm.h - 6 : 0), 12, 6);
      ctx.fillStyle = '#e7e3da'; ctx.font = '700 11px "IBM Plex Sans",sans-serif'; ctx.fillText('Dein Haus', hm.x + hm.w / 2, hm.y + hm.h / 2 + 4);
      return;
    }
    const res = residents(state, i), owner = res[0]; if (!owner) return;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; roundRect(hm.x + 3, hm.y + 4, hm.w, hm.h, 5); ctx.fill();
    ctx.fillStyle = '#7a6658'; roundRect(hm.x, hm.y, hm.w, hm.h, 5); ctx.fill();
    ctx.fillStyle = owner.col; ctx.fillRect(hm.x + hm.w / 2 - 6, hm.y + (hm.y < 100 ? hm.h - 6 : 0), 12, 6);
    ctx.fillStyle = '#e7e3da'; ctx.font = '500 11px "IBM Plex Sans",sans-serif';
    ctx.fillText(res.length > 1 ? `${owner.name} +${res.length - 1}` : owner.name, hm.x + hm.w / 2, hm.y + hm.h / 2 + 4);
  });
  ctx.font = '700 14px "Bricolage Grotesque",sans-serif'; ctx.fillStyle = '#f1ece2';
  for (const k in PLACES) { const p = PLACES[k]; ctx.fillText(p.label, p.x + p.w / 2, p.area ? p.y + 20 : p.y + p.h / 2 + 5); }
  const h = hourOf(state.t);
  const dark = h < 5 || h >= 22 ? 0.55 : h < 7 ? (0.55 * (7 - h)) / 2 : h >= 19 ? (0.55 * (h - 19)) / 3 : 0;
  for (const d of state.dinge ?? []) { // Dinge in der Welt: kleine Rauten, die genutzten heller
    if (d.zustand === 'baustelle') { ctx.fillStyle = 'rgba(242,180,92,.35)'; ctx.fillRect(d.x - 12, d.y - 9, 24, 18); ctx.fillStyle = '#f2b45c'; ctx.fillRect(d.x - 12, d.y + 11, 24 * (d.fortschritt ?? 0), 3); ctx.strokeStyle = '#f2b45c'; ctx.lineWidth = 1; ctx.strokeRect(d.x - 12, d.y - 9, 24, 18); continue; } // Baustelle mit Fortschrittsbalken
    const frei = !state.npcs.some((o) => o.nutzt?.id === d.id); ctx.fillStyle = frei ? 'rgba(231,227,218,.55)' : '#f2b45c';
    ctx.beginPath(); ctx.moveTo(d.x, d.y - 5); ctx.lineTo(d.x + 5, d.y); ctx.lineTo(d.x, d.y + 5); ctx.lineTo(d.x - 5, d.y); ctx.fill();
  }
  for (const n of npcs) {
    const home = HOMES[n.home];
    if (n.action === 'sleep' && n.arrived && dist(n, home.door) < 30) {
      ctx.fillStyle = '#e7e3da'; ctx.font = '500 11px "IBM Plex Mono",monospace';
      ctx.fillText('z z', home.x + home.w - 8, home.y + (home.y < 100 ? home.h + 14 : -4));
      continue;
    }
    if (n === sel) {
      ctx.strokeStyle = '#f2b45c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x, n.y, 13, 0, 7); ctx.stroke();
      if (n.target && !['avoid', 'greet'].includes(n.action)) {
        ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(242,180,92,.6)';
        ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(n.target.x, n.target.y); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(n.x, n.y + 8, 8, 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = n.col; ctx.beginPath(); ctx.arc(n.x, n.y, isKind(n) ? 5.5 : 8, 0, 7); ctx.fill(); // Kinder sind kleiner
    const opinion = opinionOf(n);
    if (Math.abs(opinion) > 8) { // Meinung über dich als Ring
      ctx.strokeStyle = opinion > 0 ? '#7cc489' : '#e46f5e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(n.x, n.y, 10.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.abs(opinion)) / 100); ctx.stroke();
    }
    ctx.fillStyle = '#f1ece2'; ctx.font = '500 11px "IBM Plex Sans",sans-serif'; ctx.fillText(n.name, n.x, n.y - 14);
    ctx.fillStyle = 'rgba(241,236,226,.7)'; ctx.font = '400 10px "IBM Plex Mono",monospace';
    ctx.fillText((n.action === 'hobby' && n.doing && activity(n.doing) ? activity(n.doing).label : ACTIONS[n.action].label).toLowerCase(), n.x, n.y + 22);
  }
  for (const t of state.tiere ?? []) { // Tiere: kleine Punkte neben dem Halter (Hund bräunlich, Katze grau)
    ctx.fillStyle = t.art === 'Hund' ? '#c9a46a' : '#b4b2bd'; ctx.beginPath(); ctx.arc(t.pos.x, t.pos.y, 3.5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(player.x, player.y, 9, 0, 7); ctx.fill();
  ctx.strokeStyle = '#171a21'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(player.x, player.y, 4, 0, 7); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '700 11px "IBM Plex Sans",sans-serif'; ctx.fillText('Du', player.x, player.y - 14);
  const near = nearestNpc(state, 55);
  if (near) {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([2, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(near.x, near.y, 16, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  if (dark > 0) { ctx.fillStyle = `rgba(12,16,40,${dark})`; ctx.fillRect(0, 0, W, H); }
  for (const n of npcs) { // Sprechblasen über dem Nachtfilter
    if (!n.bubble) continue;
    ctx.font = '500 12px "IBM Plex Sans",sans-serif';
    const tw = ctx.measureText(n.bubble.txt).width + 14, bx = clamp(n.x - tw / 2, 4, W - tw - 4), by = n.y - 48;
    ctx.fillStyle = '#f6f1e6'; roundRect(bx, by, tw, 22, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(n.x - 5, by + 21); ctx.lineTo(n.x, by + 28); ctx.lineTo(n.x + 5, by + 21); ctx.fill();
    ctx.fillStyle = '#22201b'; ctx.textAlign = 'left'; ctx.fillText(n.bubble.txt, bx + 7, by + 15); ctx.textAlign = 'center';
  }
}

// ---------- Inspektor ----------
function renderInspector() {
  const n = npcById(selected), scores = Object.entries(n.scores).sort((a, b) => b[1] - a[1]);
  const max = Math.max(0.01, ...scores.map((s) => s[1])), op = Math.round(opinionOf(n));
  const opLabel = op > 30 ? '(mag dich)' : op < -25 ? '(meidet dich)' : op < -8 ? '(misstrauisch)' : op > 8 ? '(freundlich)' : '(neutral)';
  const chain = causeChain(state, n.lastActionEvent);
  const others = state.npcs.filter((o) => o !== n).map((o) => ({ o, r: peekRelation(n.rel, o.name) }))
    .sort((a, b) => b.r.familiarity - a.r.familiarity);
  const memories = [...n.mem.episodes].sort((a, b) => b.t - a.t).slice(0, 6);
  const you = peekRelation(n.rel, PLAYER);
  const plans = [n.plan, ...(n.invites || []).map((id) => planById(state, id))].filter(Boolean);
  const day = describeDay(n);
  const lastTalk = [...(state.talks || [])].reverse().find((r) => r.who.includes(n.name));
  $('insp').innerHTML = `
  <div class="lbl">Ausgewählt</div>
  <div class="who"><span class="dot" style="background:${esc(n.col)}"></span>${esc(n.name)}</div>
  <div class="trait">${esc(n.trait)} · ${n.age != null ? `${n.age} Jahre, ${esc(PHASE_LABEL[phase(n)])}` : ''}</div>
  ${familieHtml(n)}
  <div class="thought">„${esc(n.thought)}“</div>
  <div class="trait">Stimmung: ${esc(moodWord(n.mood ?? 0))}</div>
  <div class="trait">Gefühl: ${esc(feelingWord(n))}</div>
  ${describeMacht(state, n).map((l) => `<div class="trait">${esc(l)}</div>`).join('')}
  ${describeRecht(state, n).map((l) => `<div class="trait">${esc(l)}</div>`).join('')}
  <div class="lbl">Bedürfnisse</div>
  ${Object.entries(NEED_LABELS).map(([k, l]) => `<div class="row"><span>${l}</span><span class="bar"><i style="width:${n.needs[k]}%;background:${n.needs[k] < 25 ? 'var(--bad)' : 'var(--good)'}"></i></span><span class="num">${Math.round(n.needs[k])}</span></div>`).join('')}
  <div class="row"><span>Geld</span><span class="bar"><i style="width:${(clamp(n.money, 0, 60) / 60) * 100}%;background:var(--muted)"></i></span><span class="num">${Math.round(n.money)}€</span></div>
  <div class="lbl">Nutzenwerte der Handlungen</div>
  ${scores.map(([k, v]) => `<div class="row ${k === n.action ? 'best' : ''}"><span>${ACTIONS[k].label}</span><span class="bar"><i style="width:${(v / max) * 100}%;background:${k === n.action ? '' : 'var(--muted)'}"></i></span><span class="num">${v.toFixed(2)}</span></div>`).join('')}
  <div class="lbl">Warum? Die Ursachenkette</div>
  <ul class="why">${chain.length ? chain.map((e) => `<li>${esc(fmtTime(e.t))} <b>${esc(e.text)}</b><br>Grund: ${esc(e.actor)} ${esc(e.reason)}</li>`).join('') : '<li>Noch nichts geschehen.</li>'}</ul>
  <div class="lbl">Meinung über dich</div>
  <div class="op" style="color:${op > 8 ? 'var(--good)' : op < -8 ? 'var(--bad)' : 'var(--muted)'}">${op > 0 ? '+' : ''}${op} ${opLabel}</div>
  <div class="trait">${esc(describe(you))} · Vertrauen ${Math.round(you.trust)} · Vertrautheit ${Math.round(you.familiarity)}</div>
  <div class="lbl">Beziehungen im Dorf</div>
  ${others.map(({ o, r }) => `<div class="row rel"><span><span class="dot sm" style="background:${esc(o.col)}"></span>${esc(o.name)}</span><span class="stage ${esc(stageOf(r))}">${esc(describe(r))}${loveWord(state, n, o) ? ` · ${esc(loveWord(state, n, o))}` : ''}</span><span class="num" title="Zuneigung">${r.affection > 0 ? '+' : ''}${Math.round(r.affection)}</span></div>`).join('')}
  <div class="trait">Ruf: ${esc(rufWord(state, n.name))}</div>
  <div class="lbl">Haltungen</div>
  ${attitudeHtml(n)}
  <div class="lbl">Ziel</div>
  <div class="trait">${esc(describeGoal(state, n))}</div>
  <div class="lbl">Glaube</div>
  <div class="trait">${describeGlaube(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Tagesablauf</div>
  <div class="trait">${day.length ? day.map(esc).join('<br>') : 'Noch kein fester Ablauf.'}</div>
  <div class="lbl">Hobbys und Können</div>
  ${hobbyHtml(n)}
  <div class="lbl">Lektionen</div>
  <ul class="mem">${strongest(n, 6).map((l) => `<li>${esc(lessonText(l))} <span title="Überzeugung ${l.weight.toFixed(2)}">${strengthDots(l)}</span></li>`).join('') || '<li>Noch nichts gelernt.</li>'}</ul>
  <div class="lbl">Geheimnisse</div>
  <div class="trait">${describeGeheimnis(state, n).map(esc).join('<br>') || 'Keine Geheimnisse, keine Lügen.'}</div>
  <div class="lbl">Gesundheit</div>
  <div class="trait">${describeGesundheit(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Rausch</div>
  <div class="trait">${describeRausch(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Beruf</div>
  <div class="trait">${describeBeruf(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Tier</div>
  <div class="trait">${describeTier(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Kultur</div>
  <div class="trait">${describeKultur(state, n).map(esc).join('<br>') || 'Kennt noch keine Sprüche, Lieder oder Bräuche.'}</div>
  ${describeJahr(state, n).length ? `<div class="lbl">Vorrat</div>
  <div class="trait">${describeJahr(state, n).map(esc).join('<br>')}</div>` : ''}
  ${describeWissen(state, n).length ? `<div class="lbl">Wissen und Werke</div>
  <div class="trait">${describeWissen(state, n).map(esc).join('<br>')}</div>` : ''}
  <div class="lbl">Dorffrage</div>
  <div class="trait">${describeDorffrage(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Selbstbild</div>
  <div class="trait">${describeSelbst(n).map(esc).join('<br>')}</div>
  <div class="trait">${describeZwiespalt(n).map(esc).join('<br>')}</div>
  <div class="lbl">Tagesform</div>
  <div class="trait">${describeForm(state, n).concat(describeLaune(state, n)).map(esc).join('<br>')}</div>
  <div class="lbl">Eigenheiten</div>
  <div class="trait">${describeMarotten(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Vermutet</div>
  <div class="trait">${describeVermutung(state, n).map(esc).join('<br>')}</div>
  <div class="lbl">Prägung, Groll, Krise, Rolle</div>
  <div class="trait">${describeM3(state, n).map(esc).join('<br>')}</div>
  ${describeWelt(state, n).length ? `<div class="lbl">Körper, Sinne, Dinge</div><div class="trait">${describeWelt(state, n).map(esc).join('<br>')}</div>` : ''}
  ${erfindenAn(state) && describeErfindungen(state, n).length ? `<div class="trait">${describeErfindungen(state, n).map(esc).join('<br>')}</div>` : ''}
  ${entdeckenAn(state) && (describeEntdecken(state, n).length || describeKoennen(state, n).length) ? `<div class="trait"><b>Selbst entdeckt und gelernt</b><br>${[...describeEntdecken(state, n), ...describeKoennen(state, n)].map(esc).join('<br>')}</div>` : ''}
  <div class="lbl">Traum</div>
  <div class="trait">${describeTraum(n).map(esc).join('<br>')}</div>
  <div class="lbl">Gehirn</div>
  <div class="trait">${describeGehirn(state, n).map(esc).join('<br>')}</div>
  <div class="trait">${spracheZeilen(state, n).map(esc).join('<br>')}</div>
  <div class="trait">${dorfWoerter(state).length ? `Wörter im Dorf: ${dorfWoerter(state).slice(0, 4).map(esc).join('<br>')}` : ''}</div>
  <canvas id="gehirnBild" width="300" height="150" style="width:100%;max-width:300px;display:block;margin:6px 0" aria-label="Bild des Gehirns: Einheiten, Begriffe, Arbeitsraum"></canvas>
  <div class="lbl">Was ich zuletzt gelernt habe</div>
  <div class="trait">${zuletztGelernt(state, n).map((l) => `„${esc(l)}“`).join('<br>') || 'Noch nichts.'}</div>
  <details id="prot" ${protOpen ? 'open' : ''}><summary class="lbl">Protokoll des Erwachens</summary>
  <div class="trait">${protokollZeilen(state, n).filter((l) => l !== PROTOKOLL_HINWEIS).map(esc).join('<br>')}</div>
  <div class="trait">Im Dorf: ${dorfProtokoll(state).filter((l) => l !== PROTOKOLL_HINWEIS).map(esc).join('<br>')}</div>
  <div class="trait"><i>${esc(PROTOKOLL_HINWEIS)}</i></div></details>
  <div class="lbl">Vorhaben</div>
  <div class="trait">${plans.length ? plans.map((p) => esc(`${describePlan(p, n)} (${p.status})`)).join('<br>') : 'Kein Vorhaben.'}</div>
  <div class="lbl">Besitz</div>
  <div class="trait">${describeMoney(state, n).map(esc).join('<br>')}</div>
  <div class="trait">${n.items?.length ? n.items.map((i) => esc(itemLabel(i, n.name))).join(', ') : 'Keine Gegenstände.'}</div>
  <div class="lbl">Letztes Gespräch</div>
  ${lastTalk ? `<div class="trait">${esc(fmtTime(lastTalk.t))} · ${esc(lastTalk.summary)}</div><ul class="mem talk">${lastTalk.turns.map((t) => `<li><b style="color:${esc(colorOf(t.speaker))}">${esc(t.speaker)}:</b> ${esc(t.said ?? t.text)}${inhaltHtml(t.inhalt)}</li>`).join('')}</ul>` : '<ul class="mem"><li>Noch kein Gespräch.</li></ul>'}
  <div class="lbl">Gedächtnis</div>
  <ul class="mem">${memories.length ? memories.map((m) => { const a = erinnerungsAnsicht(m, state.t); return `<li>${esc(fmtTime(m.t))} <i>erinnert sich:</i> ${esc(a.erinnert)}${a.wirklich ? `<br><i>wirklich war:</i> ${esc(a.wirklich)}` : ''}</li>`; }).join('') : '<li>Noch keine Erinnerungen.</li>'}</ul>
  <details id="bio" ${bioOpen ? 'open' : ''}><summary class="lbl">Lebensgeschichte</summary><ul class="mem">${biography(state, n).lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
  $('bio').addEventListener('toggle', (e) => { bioOpen = e.target.open; }); // das Fenster wird ständig neu gebaut, die Auswahl bleibt
  $('prot').addEventListener('toggle', (e) => { protOpen = e.target.open; });
  zeichneGehirn($('gehirnBild'), n);
}

// Kleingedruckt unter jeder Zeile: Sprechakt, Thema, Bezug aufs Vorige und worauf sich der Inhalt stützt
function inhaltHtml(m) {
  if (!m) return '';
  const teile = [m.akt, m.thema && m.thema !== 'allgemein' ? m.thema : null, m.bezug ? `Bezug: ${m.bezug.art}` : null, ...(m.belege ?? []).map((b) => belegText(state, b))].filter(Boolean);
  return `<small class="beleg">${esc(teile.join(' · '))}</small>`;
}

function familieHtml(n) {
  const p = paarOf(state, n.name), par = partnerOf(state, n), ki = kinderVon(state, n), el = elternVon(state, n), ge = geschwister(state, n);
  const lines = [p && par ? `Paar mit ${par.name} seit Tag ${dayNo(p.since)}` : null, el.length ? `Eltern: ${el.map((x) => x.name).join(', ')}` : null, ki.length ? `Kinder: ${ki.map((x) => x.name).join(', ')}` : null, ge.length ? `Geschwister: ${ge.map((x) => x.name).join(', ')}` : null].filter(Boolean);
  return lines.length ? `<div class="lbl">Familie</div>${lines.map((l) => `<div class="trait">${esc(l)}</div>`).join('')}` : '';
}

// Zweiseitiger Balken von der Mitte aus: links dagegen (rot), rechts dafür (grün)
function attitudeHtml(n) {
  const rows = TOPICS.map((t) => {
    const v = Math.round(n.attitudes?.[t.id] ?? 0), w = Math.abs(v) / 2;
    const bar = `<i style="position:absolute;top:0;bottom:0;${v < 0 ? `right:50%;width:${w}%;background:var(--bad)` : `left:50%;width:${w}%;background:var(--good)`}"></i>`;
    return `<div class="row"><span>${esc(t.label)}</span><span class="bar" style="position:relative">${bar}</span><span class="num">${v > 0 ? '+' : ''}${v}</span></div>`;
  }).join('');
  const last = (n.influences ?? []).slice(-2).reverse().map((h) => `<div class="trait">${esc(influenceText(h))}</div>`).join('');
  return `${rows}<div class="trait">${n.vorbild ? `Vorbild: ${esc(n.vorbild)}` : 'Kein Vorbild.'}</div>${last}`;
}

function hobbyHtml(n) {
  const d = describeHobbies(n);
  const rows = d.tried.map((t) => `<div class="row"><span>${esc(t.label)} · ${esc(t.level)}</span><span class="bar"><i style="width:${(Math.max(0, t.liking) / 100) * 100}%;background:${t.liking < 0 ? 'var(--bad)' : 'var(--good)'}"></i></span><span class="num" title="Lust">${t.liking}</span></div>`).join('');
  return `<div class="trait">${d.hobby ? esc(`Hobby: ${d.hobby.label} (${d.hobby.level})`) : 'Noch kein Hobby.'}</div>${rows}`;
}

// ---------- Schleife ----------
let last = performance.now(), inspectorTimer = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const vx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const vy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  movePlayer(state, vx, vy, dt);
  if (!paused) advance(state, dt * 8 * speed);
  $('clock').textContent = `${fmtTime(state.t)} · ${wetterWort(state)}${jahreszeitName(state) ? ` · ${jahreszeitName(state)}, Tag ${(state.t / 1440 | 0) % (state.jahrTage ?? 24) + 1}` : ''}`;
  draw(); renderLog(); renderChronik(); renderDorf(); renderDu(); watchTalks();
  if ((inspectorTimer += dt) > 0.25) { inspectorTimer = 0; renderInspector(); }
  requestAnimationFrame(loop);
}
renderLog(); renderChronik(); renderDorf(); renderDu(); renderInspector(); requestAnimationFrame(loop);
