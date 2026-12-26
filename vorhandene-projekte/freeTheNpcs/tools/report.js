// Schnelllauf ohne Bild: lässt ein Dorf laufen und zeigt, was von selbst entstanden ist.
// Aufruf: node tools/report.js [Tage] [Startzahl] [Tage je Lebensjahr]
import { createState, advance } from '../src/core/sim.js';
import { describeHobbies, leisureShare } from '../src/core/hobbies.js';
import { strongest } from '../src/core/learning.js';
import { TOPICS, moodWord } from '../src/core/influence.js';
import { feelingWord, describeGoal, routineStrength } from '../src/core/inner.js';
import { biography } from '../src/core/story.js';
import { stageOf, peekRelation, STAGE_LABELS } from '../src/core/relations.js';
import { rufWord, itemLabel, chronikText } from '../src/core/village.js';
import { describeMoney } from '../src/core/economy.js';
import { convictionWord } from '../src/core/glaube.js';
import { ruleKind } from '../src/core/recht.js';
import { KIND_LABEL } from '../src/core/geheimnis.js';
import { PHASE_LABEL, phase } from '../src/core/leben.js';
import { describeGesundheit, kranke } from '../src/core/gesundheit.js';
import { describeBeruf } from '../src/core/beruf.js';
import { describeTier } from '../src/core/tier.js';
import { itemLine } from '../src/core/kultur.js';
import { FRAGEN } from '../src/core/dorf-fragen.js';
import { dorfLines } from '../src/core/dorffrage.js';
import { fassungText, abweichung } from '../src/core/erinnern.js';
import { rauschBericht } from '../src/core/rausch.js';
import { describeSelbst } from '../src/core/selbstbild.js';
import { gehirnBericht, sprachBericht, dorfWoerter } from '../src/core/gehirn/index.js';
import { describeForm, describeMarotten, describeVermutung, describeLaune } from '../src/core/menschlich2.js';
import { vermutFehler } from '../src/core/vermuten.js';

const days = Number(process.argv[2]) || 30, seed = Number(process.argv[3]) || 1, jahrTage = Number(process.argv[4]);
const state = createState(seed);
if (jahrTage > 0) state.jahrTage = jahrTage; // ein Dorfjahr dauert so viele Tage (Standard 24)
// Stündlich vorspulen und dabei alle Gesprächszeilen sammeln (für den Block „Gespräche“ unten)
const gesehen = new WeakSet(), zeilen = [], runden = [];
for (let h = 0; h < days * 24; h++) {
  advance(state, 60);
  for (const r of state.talks ?? []) if (!gesehen.has(r)) { gesehen.add(r); runden.push(r); for (const t of r.turns) zeilen.push({ t: r.t, wer: t.speaker, text: t.text }); }
}

console.log(`Kleinfeld nach ${days} Tagen (Startzahl ${seed})\n`);
const names = state.npcs.map((n) => n.name);
console.log('Beziehungen (Zeile sieht Spalte): Zuneigung/Vertrauen/Vertrautheit');
console.log(''.padEnd(9) + names.map((n) => n.padEnd(13)).join(''));
for (const n of state.npcs) {
  const cells = names.map((o) => {
    if (o === n.name) return '·'.padEnd(13);
    const r = peekRelation(n.rel, o);
    return `${Math.round(r.affection)}/${Math.round(r.trust)}/${Math.round(r.familiarity)}`.padEnd(13);
  });
  console.log(n.name.padEnd(9) + cells.join(''));
}
const counts = {};
for (const n of state.npcs) for (const o of names) if (o !== n.name) { const s = stageOf(peekRelation(n.rel, o)); counts[s] = (counts[s] || 0) + 1; }
console.log('\nStufen: ' + Object.entries(counts).map(([k, v]) => `${STAGE_LABELS[k]} ${v}`).join(', '));
const ns = state.needStats;
if (ns) console.log(`Bedürfnisse: im Mittel ${(ns.sum / ns.count).toFixed(0)}, Hunger-Phasen ${ns.hunger}, Erschöpfungs-Phasen ${ns.energy} (zusammen ${(days / 7 * state.npcs.length).toFixed(0)} Bewohner-Wochen)`);
console.log('Erinnerungen: ' + state.npcs.map((n) => `${n.name} ${n.mem.episodes.length}`).join(', '));
const byType = {};
for (const e of state.events) byType[e.type] = (byType[e.type] || 0) + 1;
console.log('Ereignisse im Protokoll: ' + Object.entries(byType).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('\nLetzte Veränderungen in Beziehungen:');
for (const e of state.events.filter((e) => e.type === 'beziehung').slice(-8)) console.log(`  ${e.text} (Grund: ${e.actor} ${e.reason})`);

const talks = state.talks || [];
console.log(`\nGespräche (die letzten ${Math.min(3, talks.length)} von ${byType.gespraech || 0}):`);
for (const r of talks.slice(-3)) {
  console.log(`  ${r.summary}`);
  for (const t of r.turns) console.log(`    ${t.speaker}: ${t.text}  [${t.intent}]`);
}
const intents = {};
for (const r of talks) for (const t of r.turns) intents[t.intent] = (intents[t.intent] || 0) + 1;
console.log('Absichten in den letzten Gesprächen: ' + Object.entries(intents).map(([k, v]) => `${k} ${v}`).join(', '));
// Sprachkern: verschiedene Zeilen, Wiederholungen je Sprecher binnen drei Tagen, Rückfälle auf alte Bausteine, Bezug aufs Vorige
{
  const st = state.spracheStats ?? {}, zuletzt = new Map();
  let wdh = 0;
  for (const z of zeilen) { const k = `${z.wer}|${z.text}`; if (zuletzt.has(k) && z.t - zuletzt.get(k) <= 3 * 1440) wdh++; zuletzt.set(k, z.t); }
  const pz = (a, b) => (b ? `${((100 * a) / b).toFixed(1)} %` : '–');
  console.log(`Sprache (${state.settings?.sprache ?? 'reich'}): ${zeilen.length} Zeilen, ${new Set(zeilen.map((z) => z.text)).size} verschieden, Wiederholung binnen 3 Tagen ${pz(wdh, zeilen.length)}, Rückfall auf alte Bausteine ${pz(st.fallback ?? 0, st.zeilen ?? 0)}, Bezug aufs Vorige ${pz(st.bezug ?? 0, st.antworten ?? 0)}`);
  const lang = runden.filter((r) => r.turns.length >= 4), bsp = [lang.at(-1), lang[Math.floor(lang.length / 2)]].filter(Boolean);
  for (const r of bsp) {
    console.log(`  Beispiel: ${r.summary}`);
    for (const t of r.turns) console.log(`    ${t.speaker}: ${t.text}${t.inhalt ? `  ‹${t.inhalt.akt}${t.inhalt.thema ? ` · ${t.inhalt.thema}` : ''}${t.inhalt.bezug ? ` · Bezug ${t.inhalt.bezug.art}` : ''}›` : ''}`);
  }
}

// Vorhaben und Besitz
const stats = state.planStats || {};
const total = Object.values(stats).reduce((a, k) => a + Object.values(k).reduce((x, y) => x + y, 0), 0);
console.log(`\nVorhaben insgesamt: ${total}`);
for (const [kind, st] of Object.entries(stats)) console.log(`  ${kind}: ` + Object.entries(st).map(([k, v]) => `${k} ${v}`).join(', '));
for (const p of (state.plans || []).slice(-5)) {
  const last = state.events.find((e) => e.id === p.events.at(-1)?.id);
  console.log(`  ${p.owner} → ${p.target} (${p.kind}, ${p.status})${last ? `: ${last.actor} ${last.reason}` : ''}`);
}

// Lektionen: was die Bewohner aus eigener Erfahrung gelernt haben
console.log(`\nLektionen (Ereignisse "lektion": ${byType.lektion || 0})`);
for (const n of state.npcs) {
  const top = strongest(n, 3).map((l) => `${l.text} (${l.weight.toFixed(2)})`).join(' | ');
  console.log(`  ${n.name.padEnd(8)} ${String(n.lessons.length).padStart(2)} insgesamt: ${top || 'noch nichts'}`);
}
console.log('  Arten im Dorf: ' + [...new Set(state.npcs.flatMap((n) => n.lessons.map((l) => l.kind)))].join(', '));

// Hobbys und Können
const hs = state.hobbyStats || {};
console.log(`\nHobbys (hobby ${hs.hobby || 0}, koennen ${hs.koennen || 0}, lehre ${hs.lehre || 0}; Hobbyanteil an der Freizeit ${Math.round(leisureShare(state) * 100)} %)`);
for (const n of state.npcs) {
  const d = describeHobbies(n, 8);
  console.log(`  ${n.name.padEnd(8)} ${(d.hobby ? d.hobby.label : 'kein Hobby').padEnd(11)} ${d.tried.map((t) => `${t.label} ${t.level} (Lust ${t.liking})`).join(', ')}`);
}

// Einfluss: Haltungen (Start → jetzt), Stimmung, Vorbilder und Überzeugungsversuche
const is = state.influenceStats || {};
console.log(`\nEinfluss (einfluss ${is.einfluss || 0}, vorbild ${is.vorbild || 0}, stimmung ${is.stimmung || 0}; Versuche ${is.attempts || 0}: überzeugt ${is['überzeugt'] || 0}, bewegt ${is.bewegt || 0}, abgeprallt ${is.abgeprallt || 0}, trotz ${is.trotz || 0})`);
console.log('  Haltungen (' + TOPICS.map((t) => t.label).join(' / ') + '), jeweils Start → jetzt');
for (const n of state.npcs) {
  const att = TOPICS.map((t) => `${Math.round(n.attitudes0[t.id])}→${Math.round(n.attitudes[t.id])}`).join(' ');
  console.log(`  ${n.name.padEnd(8)} ${moodWord(n.mood).padEnd(14)} Vorbild ${(n.vorbild ?? '-').padEnd(8)} ${att}`);
}
console.log('  Streuung (größte minus kleinste Haltung) Start → jetzt: ' + TOPICS.map((t) => {
  const sp = (o) => { const v = state.npcs.map((n) => n[o][t.id]); return Math.round(Math.max(...v) - Math.min(...v)); };
  return `${t.label} ${sp('attitudes0')}→${sp('attitudes')}`;
}).join(', '));

// Innenleben: Gefühle, Ziele, Tagesablauf und eine Lebensgeschichte als Beispiel
const gs = state.goalStats || {}, fs = state.feelStats || {};
console.log('\nInnenleben');
for (const n of state.npcs) console.log(`  ${n.name.padEnd(8)} ${feelingWord(n).padEnd(24)} Routine ${String(Math.round(routineStrength(n) * 100)).padStart(3)} %  ${describeGoal(state, n)}`);
console.log('  Ziele (gesetzt/erreicht/aufgegeben): ' + (Object.entries(gs).map(([k, v]) => `${k} ${v.gesetzt}/${v.erreicht}/${v.aufgegeben}`).join(', ') || 'noch keine'));
console.log('  Stunden je vorherrschendem Gefühl: ' + (Object.entries(fs).map(([k, v]) => `${k} ${v}`).join(', ') || 'noch keine'));
console.log(`\nLebensgeschichte von ${state.npcs[0].name}:`);
for (const l of biography(state, state.npcs[0]).lines) console.log('  ' + l);

// Dorfleben: Geld, Ruf, Besitz, Tauschen, Feste und die Chronik
const vs = state.villageStats || {}, money = state.npcs.map((n) => n.money).sort((a, b) => a - b);
console.log(`\nDorfleben (Geld min ${Math.round(money[0])} / Median ${Math.round((money[Math.floor((money.length - 1) / 2)] + money[Math.ceil((money.length - 1) / 2)]) / 2)} / max ${Math.round(money.at(-1))} €)`);
for (const n of state.npcs) console.log(`  ${n.name.padEnd(8)} ${String(Math.round(n.money)).padStart(4)} €  Ruf: ${rufWord(state, n.name)}; Besitz: ${n.items.map((i) => itemLabel(i, n.name)).join(', ') || 'nichts'}`);
console.log(`  Tauschen: ${vs.tausch || 0} getauscht, ${vs.tauschGeschenk || 0} hergeschenkt, ${vs.tauschAbsage || 0} abgelehnt; Dinge selbst gemacht: ${vs.gemacht || 0}`);
console.log(`  Feste: ${vs.fest || 0} gefeiert (Gäste im Mittel ${vs.fest ? (vs.festGaeste / vs.fest).toFixed(1) : '-'}), ${vs.festGescheitert || 0} gescheitert, ${vs.festAbsagen || 0} Gäste nicht gekommen; Ruf-Ereignisse: ${vs.ruf || 0}`);
console.log(`  Chronik: ${(state.chronik || []).length} Einträge, die letzten 15:`);
for (const l of chronikText(state, { limit: 15 })) console.log('    ' + l);

// Wirtschaft: Geld, Handel, Leihen und Schulden
const es = state.econStats || {}, sold = Object.entries(es.ware || {});
console.log('\nWirtschaft');
for (const n of state.npcs) console.log(`  ${n.name.padEnd(8)} ${describeMoney(state, n).join('; ')}`);
console.log(`  Verkäufe: ${es.verkaeufe || 0} (Umsatz ${Math.round(es.umsatz || 0)} €, davon gefeilscht ${es.gefeilscht || 0}, abgelehnt ${es.verkaufAbsagen || 0}); mittlerer Preis: ${sold.map(([k, v]) => `${k} ${(v.sum / v.n).toFixed(1)} € (${v.n}x)`).join(', ') || '-'}`);
console.log(`  Leihen: ${es.leihenGewaehrt || 0} gewährt, ${es.leihenAbgelehnt || 0} abgelehnt, ${es.zurueckgezahlt || 0} zurückgezahlt, ${es.ueberfaellig || 0} überfällig, ${es.erlassen || 0} erlassen, ${es.abgeschrieben || 0} abgeschrieben; Geldgeschenke ${es.geldgeschenke || 0}; Nebenverdienste ${es.gewerbe || 0}`);
console.log(`  Offene Schulden: ${(state.debts || []).map((d) => `${d.to} schuldet ${d.from} ${d.amount} € (fällig Tag ${Math.floor(d.due / 1440) + 1})`).join('; ') || 'keine'}`);

// Macht und Glaube: Dorfstimme, Kasse, Versprechen, Dorfglauben
const ms = state.machtStats || {}, gs2 = state.glaubeStats || {}, mt = state.macht, day = (t) => Math.floor(t / 1440) + 1;
console.log('\nMacht und Glaube');
console.log(`  Dorfstimme: ${mt.stimme ? `${mt.stimme} seit Tag ${day(mt.since)}` : 'niemand'}; Kasse ${Math.round(mt.kasse)} € (Sammlungen ${ms.sammlungen || 0}, Beiträge ${ms.beitraege || 0} €)`);
for (const h of mt.history) console.log(`  Amt: ${h.name} Tag ${day(h.from)}–${day(h.to)} (${h.how}${h.votes ? `, gewählt mit ${h.votes} Stimmen` : ''})`);
if (mt.lastVote) console.log(`  Letzte Wahl: ${mt.lastVote.text}`);
console.log(`  Kandidaturen ${ms.kandidaturen || 0}, Wahlen ${ms.wahlen || 0} (umkämpft ${ms.umkaempft || 0}), gescheitert ${ms.gescheitert || 0}, Amtsenden ${ms.amtsende || 0}, Abwahlen ${ms.abwahlen || 0}, bestätigt ${ms.bestaetigt || 0}`);
console.log(`  Schlichtungen ${ms.schlichtungOk || 0} gelungen / ${ms.schlichtungFehl || 0} fehlgeschlagen; Hilfen ${ms.hilfen || 0}; Feste aus der Kasse ${ms.kasseFest || 0}; Griffe in die Kasse ${ms.griffe || 0}, aufgedeckt ${ms.aufgedeckt || 0}`);
console.log(`  Versprechen: ${ms.gehalten || 0} gehalten, ${ms.gebrochen || 0} gebrochen`);
const bl = (b) => `„${b.saying}“ (${b.name}, gegründet von ${b.founder} an Tag ${day(b.since)}; ${Object.entries(b.followers).map(([k, v]) => `${k} ${convictionWord(v)}`).join(', ') || 'keine Anhänger'})`;
console.log(`  Glauben: ${state.glaube.beliefs.length} lebendig, ${state.glaube.history.length} gestorben; gegründet ${gs2.gegruendet || 0}, Bekehrungen ${gs2.bekehrung || 0}, Abkehr ${gs2.abkehr || 0}, Andachten ${gs2.andacht || 0}, Rituale ${gs2.rituale || 0}, Skeptiker ${gs2.skeptiker || 0}`);
for (const b of state.glaube.beliefs) console.log('  lebt: ' + bl(b) + ``);
for (const b of state.glaube.history) console.log(`  tot seit Tag ${day(b.died)}: „${b.saying}“ (${b.founder})`);
console.log('  Glauben nichts: ' + (state.npcs.filter((n) => !state.glaube.beliefs.some((b) => b.followers[n.name] != null)).map((n) => n.name).join(', ') || 'niemand'));

// Recht und Geheimnisse: Dorfregeln, Verstöße und Folgen; Geheimnisse, Anvertrauen, Verrat und Lügen
const rs = state.rechtStats || {}, gh = state.geheimStats || {}, rt = state.recht;
console.log('\nRecht und Geheimnisse');
for (const r of rt.rules) console.log(`  Regel „${ruleKind(state, r.kind).label}“ (${r.active ? 'gilt' : `aufgehoben an Tag ${day(r.repealedAt)}`}) seit Tag ${day(r.since)}, vorgeschlagen von ${r.by}, Abstimmung ${r.votes}, gerufen von ${r.calledBy}`);
for (const p of rt.proposals.filter((x) => x.status === 'abgelehnt' || x.status === 'verworfen')) console.log(`  Vorschlag „${ruleKind(state, p.kind).label}“ von ${p.by}: ${p.status === 'abgelehnt' ? 'abgelehnt' : 'verlaufen'}${p.aufhebung != null ? ' (Aufhebung)' : ''}`);
console.log(`  Vorschläge ${rs.vorschlaege || 0}, Regeln ${rs.regeln || 0}, abgelehnt ${rs.abgelehnt || 0}, aufgehoben ${rs.aufhebungen || 0}; Verstöße gesehen ${rs.verstoesse || 0}, Ermahnungen ${rs.ermahnungen || 0} (übersehen ${rs.ignoriert || 0}, weitererzählt ${rs.weitererzaehlt || 0}, gemeldet ${rs.gemeldet || 0}); Bußen ${rs.bussen || 0}, Entschuldigungen ${rs.entschuldigungen || 0}, Weigerungen ${rs.weigerungen || 0}, ungleich behandelt ${rs.ungleich || 0}`);
console.log(`  Geheimnisse ${gh.secrets || 0} (${Object.entries(gh.kinds || {}).map(([k, v]) => `${KIND_LABEL[k]} ${v}`).join(', ') || 'keine'}), anvertraut ${gh.anvertraut || 0}, Verrat ${gh.verrat || 0}, bewahrt (20 Tage) ${gh.bewahrt || 0}; Lügen ${gh.luegen || 0}, davon Notlügen ${gh.weisse || 0}, aufgeflogen ${gh.aufgeflogen || 0} (Notlügen ${gh.aufgeflogenWeisse || 0})`);
const sample = state.events.filter((e) => ['vorschlag', 'regel', 'abgelehnt', 'aufhebung', 'verstoss', 'ermahnung', 'busse', 'weigerung', 'ungleich', 'anvertraut', 'verrat', 'luege-aufgeflogen'].includes(e.type)).slice(-5);
for (const e of sample) console.log(`  Tag ${day(e.t)}: ${e.text} (Grund: ${e.actor} ${e.reason})`);

// Lebensläufe: Alter, Paare, Geburten, Todesfälle, Zuzug
const ls = state.lebenStats || {};
console.log(`\nLebensläufe (Dorfjahr ${state.jahrTage} Tage; ${state.npcs.length} Bewohner)`);
for (const n of state.npcs) console.log(`  ${n.name.padEnd(8)} ${String(n.age).padStart(2)} Jahre (${PHASE_LABEL[phase(n)]})${n.eltern?.length ? `, Kind von ${n.eltern.join(' und ')}` : ''}${n.kinder?.length ? `, Kinder: ${n.kinder.join(', ')}` : ''}`);
for (const p of state.paare || []) console.log(`  Paar: ${p.a} und ${p.b} seit Tag ${day(p.since)}`);
for (const v of state.verstorbene || []) console.log(`  Gestorben: ${v.name} mit ${v.age} Jahren an Tag ${day(v.t)}`);
console.log('  Zähler: ' + (Object.entries(ls).map(([k, v]) => `${k} ${v}`).join(', ') || 'noch keine'));
const lebenTypen = ['paar', 'trennung', 'umzug', 'kinderwunsch', 'geburt', 'erwachsen', 'tod', 'erbe', 'trauerfeier', 'zuzug'];
for (const e of state.events.filter((x) => lebenTypen.includes(x.type)).slice(-12)) console.log(`  Tag ${day(e.t)}: ${e.text} (Grund: ${e.actor} ${e.reason})`);

// Gesundheit, Berufe, Tiere
const gst = state.gesundStats || {}, bst = state.berufStats || {}, tst = state.tierStats || {};
console.log('\nGesundheit, Berufe, Tiere');
console.log(`  Gesundheit: Krankheiten ${gst.krank || 0} (angesteckt ${gst.ansteckung || 0}, durch Überarbeitung ${gst.ueberarbeitet || 0}), genesen ${gst.gesund || 0}, Pflegebesuche ${gst.pflege || 0}, völlig erschöpft ${gst.erschoepft || 0}; jetzt krank: ${kranke(state).map((n) => n.name).join(', ') || 'niemand'}`);
for (const n of state.npcs) console.log(`  ${n.name.padEnd(8)} ${describeGesundheit(state, n)[0]}; ${describeBeruf(state, n)[0]}; ${describeTier(state, n)[0]}`);
console.log(`  Berufe: Beförderungen ${bst.befoerderung || 0} (Neid ${bst.neid || 0}), Kündigungen ${bst.kuendigung || 0}, neue Stellen ${bst.stelle || 0}, Gründungen ${bst.gruendung || 0}; Standkunden ${bst.kunden || 0} (Umsatz ${Math.round(bst.umsatz || 0)} €)`);
console.log(`  Tiere: ${(state.tiere || []).length} im Dorf, Aufnahmen ${tst.aufnahme || 0}, Übernahmen ${tst.uebernahme || 0}; Spaziergangsstunden ${tst.gassi || 0}, Begegnungen im Park ${tst.begegnungen || 0}, Fütterungen ${tst.gefuettert || 0}, Stunden vernachlässigt ${tst.vernachlaessigt || 0}`);
const gl = ['krank', 'gesund', 'pflege', 'erschoepft', 'befoerderung', 'neid', 'kuendigung', 'stelle', 'gruendung', 'tier-aufnahme', 'tier-uebernahme', 'tier-vernachlaessigt'];
for (const e of state.events.filter((x) => gl.includes(x.type)).slice(-10)) console.log(`  Tag ${day(e.t)}: ${e.text} (Grund: ${e.actor} ${e.reason})`);

// Rauschmittel
console.log('\nRauschmittel');
for (const l of rauschBericht(state)) console.log('  ' + l);
const rl = ['rausch-herstellung', 'rausch-erstes-mal', 'rausch', 'kater', 'sucht', 'entzug', 'rueckfall', 'rausch-frei', 'sorge'];
for (const e of state.events.filter((x) => rl.includes(x.type)).slice(-10)) console.log(`  Tag ${day(e.t)}: ${e.text} (Grund: ${e.actor} ${e.reason})`);

// Kultur und Dorffragen: erfundene Stücke, Dorfgut, Abstimmungen, Träume
const ks = state.kulturStats || {}, ds = state.dorfStats || {}, ts = state.traumStats || {};
console.log('\nKultur und Dorffragen');
console.log(`  Kultur: ${ks.neu || 0} erfunden (Redewendungen ${ks.spruch || 0}, Witze ${ks.witz || 0}, Lieder ${ks.lied || 0}, Bräuche ${ks.brauch || 0}), ${ks.benutzt || 0}-mal benutzt, ${ks.weiter || 0}-mal übernommen, ${ks.abgelehnt || 0}-mal abgelehnt, ${ks.vergessen || 0} vergessen, Dorfgut ${ks.dorfgut || 0}`);
for (const it of state.kultur.items) console.log(`  ${itemLine(it)}; ${it.known.length} Kenner, ${it.uses}-mal benutzt`);
for (const e of state.events.filter((x) => x.type === 'kultur-neu').slice(0, 3)) console.log(`  Tag ${day(e.t)}: ${e.text} (Grund: ${e.actor} ${e.reason})`);
console.log(`  Dorffragen: ${ds.gefragt || 0} gestellt, ${ds.abgestimmt || 0} abgestimmt (${ds.angenommen || 0} angenommen, ${ds.abgelehnt || 0} abgelehnt), ${ds.geworben || 0} Gespräche über Dorffragen, Dorffeste ${ds.dorffeste || 0}`);
for (const h of state.dorf.history) console.log(`  Tag ${day(h.t)}: „${FRAGEN[h.key].label}“ von ${h.by}: ${h.yes}:${h.no} ${h.passed ? 'angenommen' : 'abgelehnt'}`);
for (const l of dorfLines(state)) console.log('  ' + l);
console.log(`  Träume: ${ts.n || 0} (${state.npcs.length} Bewohner), davon erzählt ${ts.erzaehlt || 0}; stärkstes Gefühl: ${Object.entries(ts.gefuehl || {}).map(([k, v]) => `${k} ${v}`).join(', ') || '-'}`);
for (const n of state.npcs.slice(0, 3)) if (n.traum) console.log(`  Traum von ${n.name}: ${n.traum.text}`);

// Menschlichkeit: fehlbare Erinnerung, innere Widersprüche, Selbstbild
const ems = state.erinnernStats || {}, zws = state.zwiespaltStats || {}, sbs = state.selbstStats || {};
const nEv = (t) => state.events.filter((e) => e.type === t).length;
console.log('\nMenschlichkeit');
const drifted = state.npcs.flatMap((n) => n.mem.episodes.filter((e) => e.fassung && abweichung(e.fassung) >= 1));
console.log(`  Erinnerung: ${ems.drift || 0} Abdrifte, davon ${ems.vermischt || 0} vermischt, ${drifted.length} Erinnerungen jetzt abweichend, ${ems.erzaehlt || 0}-mal erzählt, ${ems.streit || 0} Streitereignisse, ${ems.korrektur || 0} Berichtigungen; Merkfähigkeit: ${state.npcs.map((n) => `${n.name} ${n.gedaechtnis}`).join(', ')}`);
for (const ep of drifted.sort((a, b) => abweichung(b.fassung) - abweichung(a.fassung)).slice(0, 2)) {
  const n = state.npcs.find((x) => x.mem.episodes.includes(ep));
  console.log(`  Beispiel ${n.name}: wirklich war: ${ep.wahr ?? ep.text} | erinnert sich: ${fassungText(ep, state.t, false)}`);
}
console.log(`  Zwiespalt: schwach ${zws.schwach || 0}, mittel ${zws.mittel || 0}, stark ${zws.stark || 0} (Ereignisse ${nEv('zwiespalt')}), Reue ${zws.reue || 0} (Ereignisse ${nEv('reue')}), Schönreden ${zws.schoen || 0}, Rat von Freunden ${zws.rat || 0}`);
console.log(`  Selbstbild: ${sbs.abende || 0} Abende, ${sbs.bestaetigt || 0}-mal bestätigt, ${sbs.widerspruch || 0}-mal widersprochen, ${sbs.verhalten || 0}-mal Verhalten angepasst, ${sbs.wandel || 0} Wandel`);
for (const l of describeSelbst(state.npcs[0])) console.log(`  ${state.npcs[0].name}: ${l}`);

// Lernendes Gehirn: Größe, Einfluss, Vorhersagefehler je Viertel, Einsichten, Eigenständigkeit; dazu Sprechen lernen und eigene Wörter
console.log('\nLernendes Gehirn');
for (const l of gehirnBericht(state)) console.log(l);
console.log('  Sprechen lernen:');
for (const l of sprachBericht(state)) console.log('  ' + l);
const dw = dorfWoerter(state);
console.log(`  Eigene Wörter im Dorf: ${dw.length}`);
for (const l of dw.slice(0, 8)) console.log('    ' + l);
// Menschlichkeit 2: Wetter und Tagesform, Eigenheiten, Absichten erraten, Überraschung
const m2 = state.m2Stats || {}, tg = m2.tage || {}, ax = m2.aussen || {};
console.log('\nMenschlichkeit 2');
console.log(`  Wetter: ${state.wetter.art} seit Tag ${day(state.wetter.seit)}, ${m2.wetterwechsel || 0} Wechsel; Tage: ${Object.entries(tg).map(([k, v]) => `${k} ${v}`).join(', ')}; Stunden draußen je Tag: ${Object.keys(tg).map((k) => `${k} ${((ax[k] || 0) / tg[k]).toFixed(1)}`).join(', ')}`);
console.log(`  Tagesform: ${m2.schlechteTage || 0} schlechte, ${m2.guteTage || 0} gute, ${m2.normaleTage || 0} normale Bewohnertage (Ereignisse ${nEv('tagesform')})`);
for (const n of state.npcs.slice(0, 3)) console.log(`  ${n.name}: ${describeForm(state, n)[0]}`);
const qs = Object.entries(m2.marotte || {}).map(([k, v]) => `${k} ${v}`).join(', ');
console.log(`  Eigenheiten: ${nEv('eigenheit')} bemerkt (liebenswert ${m2.bemerktLieb || 0}, lästig ${m2.bemerktLaestig || 0}); Wirkungen: ${qs || '-'}`);
for (const n of state.npcs.slice(0, 3)) console.log(`  ${n.name}: ${describeMarotten(state, n)[0]}`);
const fe = vermutFehler(state), mk = (f) => { const x = fe.filter(f); return x.length ? (x.reduce((a, b) => a + b.fehler, 0) / x.length).toFixed(2) : '-'; };
console.log(`  Vermutungen: ${fe.length} aktive, mittlerer Fehler ${mk(() => true)} (Menschenkenner ${mk((x) => x.mk >= 0.7)}, Unkundige ${mk((x) => x.mk < 0.4)}); Missverständnisse ${nEv('missverstaendnis')}, geklärt ${nEv('klaerung')}; Hilfe angeboten ${m2.hilfe || 0} (richtig ${m2.hilfeRichtig || 0}); Peinlichkeiten ${nEv('peinlich')}`);
for (const l of describeVermutung(state, state.npcs[0]).slice(0, 3)) console.log(`  ${state.npcs[0].name}: ${l}`);
console.log(`  Launen: ${m2.laune || 0} (${Object.entries(m2.launeArt || {}).map(([k, v]) => `${k} ${v}`).join(', ')}; Anlass ${Object.entries(m2.launeGrund || {}).map(([k, v]) => `${k} ${v}`).join(', ')}), ${m2.ueberrascht || 0}-mal Überraschung bei anderen`);
for (const n of state.npcs.slice(0, 3)) console.log(`  ${n.name}: ${describeLaune(state, n).join(' | ')}`);
