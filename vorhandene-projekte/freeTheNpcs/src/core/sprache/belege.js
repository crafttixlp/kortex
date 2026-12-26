// Belege: Jeder Inhalt einer Äußerung zeigt auf einen echten Eintrag im Zustand. Hier wird geprüft, ob es ihn gibt,
// und für den Inspektor in Worte gefasst, woher ein Satz stammt.
import { m2Aufloesen } from './inhalt-m2.js';
import { m3Aufloesen } from './inhalt-m3.js';
import { jahrBeleg } from './inhalt-jahr.js';
import { wissenBeleg } from './inhalt-wissen.js';
import { lebenBeleg } from './inhalt-leben.js';
import { feinBeleg } from './inhalt-fein.js';
import { v2Beleg } from './inhalt-v2.js';
import { v3Beleg } from './inhalt-v3.js';
import { erwBeleg } from './inhalt-erw.js';
import { tiefBeleg } from './inhalt-tief.js';
import { weltlaufBeleg } from './inhalt-selbst.js';
import { zusBeleg } from './inhalt-zus.js';
import { stimmenBeleg } from './inhalt-stimmen.js';
import { v1Beleg } from './inhalt-v1.js';

const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
const istPerson = (state, name) => name === 'Du' || !!npc(state, name) || (state.verstorbene ?? []).some((v) => v.name === name);

// Gibt den Eintrag zurück, auf den ref zeigt, oder null
export function aufloesen(state, ref) {
  if (!ref) return null;
  const n = ref.npc ? npc(state, ref.npc) : null, m2 = m2Aufloesen(ref, n);
  if (m2 !== undefined) return m2;
  const m3 = m3Aufloesen(ref, n);
  if (m3 !== undefined) return m3;
  switch (ref.typ) {
    case 'episode': return n?.mem.episodes.find((e) => e.id === ref.id) ?? null;
    case 'wissen': return n?.mem.knowledge.find((k) => k.id === ref.id) ?? null;
    case 'gefuehl': return n && (n.feelings?.[ref.f] ?? 0) > 0 ? { f: ref.f, wert: n.feelings[ref.f] } : null;
    case 'beduerfnis': return n?.needs?.[ref.need] != null ? { need: ref.need } : null;
    case 'ziel': return n?.goal ?? null;
    case 'zielDone': return n?.goalsDone?.find((g) => g.t === ref.t) ?? null;
    case 'hobby': return n?.hobbies?.[ref.id] ?? null;
    case 'beruf': return n?.beruf ?? null;
    case 'gesund': return n?.gesund ?? null;
    case 'traum': return n?.traum && n.traum.t === ref.t ? n.traum : null;
    case 'abend': return n?.abend ?? null;
    case 'zwiespalt': return n?.zwiespalt ?? null;
    case 'selbst': return n?.selbst?.saetze.find((s) => s.key === ref.key) ?? null;
    case 'lektion': return n?.lessons?.find((l) => l.id === ref.id) ?? null;
    case 'haltung': return n?.attitudes?.[ref.id] != null ? { id: ref.id, wert: n.attitudes[ref.id] } : null;
    case 'ort': return n ? { action: n.action } : null;
    case 'stimmung': return n ? { mood: n.mood ?? 0 } : null;
    case 'beziehung': return n?.rel?.[ref.other] ?? null;
    case 'spott': return n?.geh?.mockAt?.[ref.other] != null ? { t: n.geh.mockAt[ref.other] } : null;
    case 'schuldig': return n?.recht?.owes?.find((o) => o.to === ref.other) ?? null;
    case 'familie': return n && ((n.kinder ?? []).includes(ref.name) || (n.eltern ?? []).includes(ref.name) || (state.paare ?? []).some((p) => (p.a === n.name && p.b === ref.name) || (p.b === n.name && p.a === ref.name))) ? { name: ref.name } : null;
    case 'person': return istPerson(state, ref.name) ? { name: ref.name } : null;
    case 'kultur': return state.kultur?.items.find((it) => it.id === ref.id) ?? null;
    case 'dorffrage': return state.dorf?.frage?.id === ref.id ? state.dorf.frage : (state.dorf?.history ?? []).find((h) => h.id === ref.id) ?? null;
    case 'schuld': return (state.debts ?? []).find((d) => d.id === ref.id) ?? null;
    case 'tier': return (state.tiere ?? []).find((t) => t.id === ref.id) ?? null;
    case 'regel': return (state.recht?.proposals ?? []).find((p) => p.id === ref.id) ?? null;
    case 'geheimnis': return npc(state, ref.owner)?.secrets?.find((s) => s.id === ref.id) ?? n?.knownSecrets?.find((s) => s.id === ref.id) ?? null;
    case 'glaube': return (state.glaube?.beliefs ?? []).find((b) => b.id === ref.id) ?? null;
    case 'wahl': return state.macht ?? null;
    case 'vorhaben': return n?.plan ?? null;
    case 'plan': return (state.plans ?? []).find((p) => p.id === ref.id) ?? null;
    case 'gehoert': return state.sprache?.gehoert?.[ref.npc]?.find((g) => g.nr === ref.nr) ?? null;
    case 'paar': return state.sprache?.paare?.[ref.key] ?? null;
    case 'zeit': return { t: state.t };
    case 'wetter': return state.wetter ?? null;
    case 'rausch': return n?.rausch ?? null;
    case 'gehirn': return ref.k?.startsWith('wort') ? state.sprache?.neuwoerter?.[ref.id] ?? null : n?.gehirn ?? null;
    case 'form': return n?.form ?? null;
    case 'jahr': return jahrBeleg(state, ref, n);
    case 'wlauf': return wissenBeleg(state, ref);
    case 'leben': return lebenBeleg(state, ref);
    case 'fein': return feinBeleg(state, ref);
    case 'v2': return v2Beleg(state, ref);
    case 'v3': return v3Beleg(state, ref);
    case 'erw': return erwBeleg(state, ref);
    case 'tief': return tiefBeleg(state, ref);
    case 'weltlauf': return weltlaufBeleg(state, ref);
    case 'zus': return zusBeleg(state, ref);
    case 'stimmen': return stimmenBeleg(state, ref);
    case 'v1': return v1Beleg(state, ref);
    default: return null;
  }
}

// Kurzbeschreibung für den Inspektor
const DE = { episode: 'Erinnerung', wissen: 'Wissen', gefuehl: 'Gefühl', beduerfnis: 'Bedürfnis', ziel: 'Ziel', zielDone: 'Ziel (abgeschlossen)', hobby: 'Hobby', beruf: 'Beruf', gesund: 'Gesundheit', traum: 'Traum', abend: 'Abendgedanke', zwiespalt: 'Zwiespalt', selbst: 'Selbstbild', lektion: 'Lektion', haltung: 'Haltung', ort: 'Ort', stimmung: 'Laune', beziehung: 'Beziehung', spott: 'Spott', schuldig: 'Wiedergutmachung', familie: 'Familie', person: 'Person', kultur: 'Dorfkultur', dorffrage: 'Dorffrage', schuld: 'Schuld', tier: 'Tier', regel: 'Regelvorschlag', geheimnis: 'Geheimnis', glaube: 'Dorfglaube', wahl: 'Wahl', plan: 'Vorhaben', gehoert: 'Gehörtes', paar: 'Gesprächsgedächtnis', zeit: 'Uhrzeit', wetter: 'Wetter', rausch: 'Rausch', form: 'Tagesform', marotte: 'Eigenheit', vermutung: 'Vermutung', laune: 'Laune', gehirn: 'Gehirn', groll: 'Groll', vermisst: 'Wiedersehen', praegung: 'Prägung', krise: 'Krise', kreis: 'Freundeskreis', aussen: 'Außenseiter', werk: 'eigenes Werk', moment: 'Momentaufnahme', neuigkeit: 'Neuigkeit', meinung: 'Meinung', vorhaben: 'Vorhaben', jahr: 'Jahreslauf', wlauf: 'Wissen und Werke', leben: 'Lebenslauf', fein: 'Feinheiten', stimmen: 'Gehörtes und Zettel', v1: 'Vertiefungen' };
export function belegText(state, ref) {
  const x = aufloesen(state, ref), wer = ref.npc ? `${ref.npc}: ` : '';
  const was = ref.typ === 'episode' || ref.typ === 'neuigkeit' ? `„${x?.text ?? '?'}“` : ref.typ === 'gefuehl' ? ref.f : ref.typ === 'hobby' ? ref.id : ref.typ === 'beziehung' || ref.typ === 'spott' ? ref.other : ref.typ === 'kultur' ? `„${x?.text ?? '?'}“` : ref.typ === 'wissen' ? `${x?.about ?? '?'} ${x?.fact ?? ''}` : ref.typ === 'ziel' ? x?.kind ?? '' : '';
  return `${DE[ref.typ] ?? ref.typ} (${wer}${was}${x ? '' : ', nicht mehr vorhanden'})`.replace(' ()', '').replace('(: ', '(');
}
