'use strict';
/* Stammtisch – Beziehungen und Leben entwickeln sich ueber Wochen (Idee aus freeTheNpcs: liebe.js, paar.js, m3-groll.js, leben.js).
   Nur zwischen Personen untereinander. Verlieben koennen sich nur Erwachsene (Alter steht in der Beschreibung), nie Verwandte. */
const LEBEN = (() => {
  const FAM = /\b(schwester|bruder|mutter|mama|vater|papa|tante|onkel|oma|opa|gro[sß]+(mutter|vater)|cousine?|nichte|neffe|tochter|sohn|geschwister|familie|stief\w+)\b/i;
  // Verhaeltnis zum Nutzer: lieber einmal zu viel als Familie erkannt
  const FAMLOS = /(schwester|bruder|mutter|vater|mutti|mama|mami|papa|papi|tante|onkel|cousin|nichte|neffe|tochter|geschwister|famili|verwandt|stief|\b(oma|opa|sohn|mum|mom|dad|daddy|sis|bro|enkel\w*|omi|opi)\b)/i;
  const verwandtMich = p => FAMLOS.test((p.rel || '') + ' ' + (p.name || '')) || (p.bio || '').replace(/krankenschwester/gi, '').split(/[.;\n]/).some(s => FAMLOS.test(s) && ((S.me.name && s.toLowerCase().includes(S.me.name.toLowerCase())) || /\b(user|nutzers?|dein|deine|ihr(em)? bruder)\b/i.test(s)));
  const ICH = { id: 'me' };
  /** Darf es zwischen dieser Person und dem Nutzer romantisch werden? */
  const offen = p => !!S.set.adult && erwachsen(p) && !verwandtMich(p);
  const kannMich = p => offen(p) && p.mich !== 0;
  const TEMPO = [.5, 1.6, 6], tempo = () => TEMPO[S.set.beztempo == null ? 1 : S.set.beztempo];
  const vor = p => p.name.split(/\s+/).pop(), key = (a, b) => [a, b].sort().join('|');
  /** Alter nur aus eindeutigen Angaben; mehrere Angaben: die kleinste zaehlt */
  function alter(p) { const t = (p.bio || '') + ' ' + (p.rel || ''), l = [], m = /^\s*(?:[\p{L}]+,\s*)?(\d{1,3})(?=\s*[,.;)]|\s*$|\s+j)/iu.exec(p.bio || ''); if (m) l.push(+m[1]); for (const x of t.matchAll(/(\d{1,3})\s*(?:jahre alt|j[aä]hrig\w*|-j[aä]hrig\w*|jahre jung)|alter:?\s*(\d{1,3})/gi)) l.push(+(x[1] || x[2])); return l.length ? Math.min(...l) : null; }
  const erwachsen = p => alter(p) >= 18 && !/\b(volkssch[uü]ler\w*|mittelsch[uü]ler\w*|minderj[aä]hrig\w*|teenager\w*|kleinkind)\b/i.test((p.bio || '') + (p.rel || ''));
  function verwandt(a, b) {
    if (FAM.test(a.rel || '') && FAM.test(b.rel || '')) return true; // beide Familie des Nutzers
    const f = (x, y) => (x.bio || '').split(/[.;\n]/).some(s => s.includes(vor(y)) && FAM.test(s)); return f(a, b) || f(b, a);
  }
  const SEX = p => p.sex != null ? p.sex : /\b(sie|frau|\w{3,}(in|erin))\b/.test(((p.bio || '').split('.')[0] || '')) ? 0 : 2;
  const mag = (a, b) => { const m = a.mag == null ? 3 : a.mag, s = SEX(b); return m === 3 || (m === 1 && s === 0) || (m === 2 && s === 1); };
  const kann = (a, b) => a && b && a !== b && mindOn(a) && mindOn(b) && erwachsen(a) && erwachsen(b) && !verwandt(a, b) && mag(a, b) && mag(b, a);
  /** Ob es funkt, liegt fest: nicht jeder passt zu jedem */
  function funke(a, b) { let h = 2166136261; for (const ch of a.id + '>' + b.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296 * 1.5 - .55; }

  // Koerperliche Anziehung: liegt fest wie der Funke, aber unabhaengig davon; p.lust = 0 kein Interesse .. 3 stark
  const lust = p => p.lust == null ? 2 : p.lust;
  const anz = (a, b) => (b === ICH ? kannMich(a) : kann(a, b)) && lust(a) ? clamp(funke({ id: 'k' + a.id }, b) + .1, -.5, 1) * [0, .5, 1, 1.4][lust(a)] : 0;
  // Dominanz: -1 gibt nach .. 1 bestimmend, plus was die Erfahrung daraus gemacht hat
  const dom = p => clamp((p.dom == null ? 1 : p.dom) - 1 + (mindOn(p) && G(p).dom || 0), -1.3, 1.3);
  const fmich = p => funke(p, ICH) + (p.mich === 2 ? .7 : 0);
  const mich = p => { const m = mindOn(p) && G(p).mich; return m && kannMich(p) ? m.st : ''; };
  function setMich(p, st) { G(p).mich = { st, t: Date.now() }; if (st === 'paar' || st === 'dating') setHerz(p, 'me', Math.max(65, herz(p, 'me'))); if (st === 'korb' || st === '') setHerz(p, 'me', Math.min(35, herz(p, 'me'))); save(); }
  /** Der Nutzer hat geschrieben */
  function kontaktMich(p, text, s) {
    if (!mindOn(p)) return; if (!kannMich(p)) { if (herz(p, 'me')) setHerz(p, 'me', 0); return; }
    const k = absicht(text || ''), f = fmich(p), v = herz(p, 'me'), st = mich(p), pa = partner(p), t = text || '';
    if (f > 0 && st !== 'korb') setHerz(p, 'me', v + .22 * f * s * tempo() * (.3 + (k === 'lieb' ? 2.2 : /haha|😂|🤣/.test(t) ? .7 : 0) + Math.max(0, anz(p, ICH)) * .3) * clamp(nah(p, 'me') / 45, .2, 1.6) * (1 - v / 115) * (pa ? .15 : 1)); if (k === 'spott') setHerz(p, 'me', herz(p, 'me') - 4 * s);
    if (st === 'gestanden' && s === 1) {
      if (/\b(nur (gute )?freunde?|freundschaft|nicht so (f[uü]r|mit)|empfinde nicht|nicht verliebt|(hab|habe) (schon )?(eine?n? )?(freundin|freund|partner\w*)|bin vergeben|lieber nicht|leider nicht|will das nicht)\b/i.test(t) || /^\s*(nein|na|nope|sorry nein)\b/i.test(t)) { setMich(p, 'korb'); fuehl(p, 'trauer', 38, `${meName()} empfindet es nicht so`); denk(p, 'Tut weh, aber gut, dass es ehrlich war.', 'gefuehl'); }
      else if (/\b(ich (dich )?auch|mag dich auch|liebe dich|bin (auch )?(in dich )?verliebt|will ich auch|lass uns (treffen|zusammen)|w[uü]rd(e)? ich gern|mir geht'?s genauso)\b/i.test(t)) { setMich(p, 'dating'); fuehl(p, 'freude', 50, `${meName()} mag mich auch`); denk(p, 'Oh mein Gott. Ich grins die ganze Zeit.', 'gefuehl'); }
    }
  }
  function tagMich(p) {
    if (!kannMich(p)) { if (G(p).mich) delete G(p).mich; if (herz(p, 'me')) setHerz(p, 'me', 0); return; }
    const T = tempo(), v = herz(p, 'me'), st = mich(p), f = fmich(p), alt = G(p).mich ? (Date.now() - G(p).mich.t) / TAG * T : 0;
    const l = S.chats.find(c => c.type === 'dm' && c.pid === p.id), m = l && lastMsg(l), aktiv = m && Date.now() - m.at < 3 * TAG;
    let n = v; if (st === 'korb' || st === 'ex') n -= 2 * T; else if (st !== 'paar' && st !== 'dating') n += f > 0 && aktiv ? f * .9 * T * (partner(p) ? .1 : 1) : -.5;
    if (n >= 45 && v < 45 && !st) { denk(p, `Warum freu ich mich eigentlich so, wenn ${meName()} schreibt?`, 'gefuehl'); erlebnis(p, `Gemerkt, dass ${meName()} mir mehr bedeutet`, 30, 'me'); G(p).schwarmSeit = Date.now(); } setHerz(p, 'me', n);
    if (!st && n >= 66 && !partner(p) && aktiv && Date.now() - (G(p).schwarmSeit || 0) > 4 * TAG / T && Math.random() < 1 - Math.pow(.8, Math.max(1, T))) { setMich(p, 'gestanden'); erzaehl(p, p, `Du hast dich in ${meName()} verliebt und traust dich jetzt, es zu sagen. Ehrlich, in deiner Art, ohne Druck. Jede Antwort ist okay.`, true); }
    if (st === 'gestanden' && alt > 25) setMich(p, ''); if (st === 'dating' && alt > 14 && n > 55) { setMich(p, 'paar'); denk(p, `${meName()} und ich. Fühlt sich richtig an.`, 'gefuehl'); } if ((st === 'korb' || st === 'ex') && alt > 30 && n < 25) setMich(p, '');
  }
  /** Wer dauernd nachgibt, staut Frust auf; wer dauernd bestimmt, verliert Sympathie oder lernt dazu */
  function rang(a, b) {
    const d = dom(a) - dom(b), g = d < 0 ? a : b, w = Math.abs(d); if (w < .6) return; const o = g === a ? b : a, G1 = G(g), G2 = G(o);
    G1.frust = (G1.frust || 0) + w * 1.4 * Math.min(2, tempo()); naeher(g, o.id, -.12 * w);
    if (G1.frust > 100) { G1.frust = 0; G1.dom = clamp((G1.dom || 0) + .18, -.6, .8); G2.dom = clamp((G2.dom || 0) - .08, -.6, .8); fuehl(g, 'aerger', 34, `${o.name} bestimmt immer alles`); fuehl(g, 'stolz', 20, 'endlich mal den Mund aufgemacht'); denk(g, `Jetzt reicht's. Immer bestimmt ${o.name}. Diesmal sag ich was.`, 'gefuehl'); P(a, b).log.push({ t: Date.now(), s: `${g.name} hat sich gegen ${o.name} durchgesetzt.` }); }
  }
  const P = (a, b) => { S.paare = S.paare || {}; const k = key(a.id, b.id); return S.paare[k] || (S.paare[k] = { st: 'bekannt', t: Date.now(), z: 60, tag: '', log: [] }); };
  const schau = (a, b) => (S.paare || {})[key(a.id, b.id)] || { st: 'bekannt', z: 60, log: [] };
  const LIEB = ['dating', 'paar', 'krise'], ROM = [...LIEB, 'korb', 'ex'];
  const st = (a, b) => { const x = schau(a, b).st; return ROM.includes(x) && !kann(a, b) ? 'bekannt' : x; };
  const herz = (a, id) => (G(a).herz || (G(a).herz = {}))[id] || 0;
  const setHerz = (a, id, v) => { G(a); herz(a, id); a.g.herz[id] = Math.round(clamp(v, 0, 100) * 10) / 10; };
  const partner = p => S.personas.find(x => x !== p && LIEB.includes(st(p, x)));
  const schwarm = p => S.personas.filter(x => x !== p && kann(p, x) && !LIEB.includes(st(p, x)) && herz(p, x.id) >= 45).sort((a, b) => herz(p, b.id) - herz(p, a.id))[0];
  const kennen = p => S.personas.filter(x => x !== p && mindOn(x) && S.chats.some(c => c.type === 'group' && c.members.includes(p.id) && c.members.includes(x.id)));

  /** Jeder Kontakt zaehlt ein bisschen: b hat etwas geschrieben, a liest es */
  function kontakt(a, b, text, s) {
    if (!b || !mindOn(a) || !mindOn(b)) return; const k = absicht(text || ''), d = P(a, b), spass = /haha|😂|🤣|😅/.test(text || '');
    d.z = clamp(d.z + (k === 'lieb' ? 4 : k === 'spott' ? -7 : k === 'sorry' ? 6 : spass ? 1 : .15) * s, 0, 100);
    if (kann(a, b)) { const f = funke(a, b), v = herz(a, b.id), pa = partner(a); if (f > 0) setHerz(a, b.id, v + f * s * tempo() * (.35 + (k === 'lieb' ? 2.5 : spass ? .9 : 0) + Math.max(0, anz(a, b)) * .4) * clamp(nah(a, b.id) / 45, 0, 1.6) * (1 - v / 115) * (pa && pa !== b ? .15 : 1)); if (k === 'spott' && s > .5) setHerz(a, b.id, herz(a, b.id) - 4); }
    if (k === 'lieb' && s < .5) { const pa = partner(a); if (pa === b && Math.random() < .5) { fuehl(a, 'neid', 16, `${b.name} war auffallend nett zu jemand anderem`); denk(a, `Mit wem redet ${b.name} da so nett?`, 'gefuehl'); } }
  }

  function werde(a, b, neu, was) { const d = P(a, b); d.alt = d.st; d.st = neu; d.t = Date.now(); d.z = { paar: 78, dating: 70, krise: 28, ex: 30, streit: 20, beste: 85 }[neu] || 50; d.log.push({ t: Date.now(), s: was }); d.log = d.log.slice(-12); }
  const teile = c => S.chats.find(x => x.type === 'group' && x.members.includes(c[0].id) && x.members.includes(c[1].id));
  /** Es dem Nutzer oder der Gruppe erzaehlen, irgendwann in den naechsten Stunden */
  function erzaehl(p, o, was, privat) {
    const dm = S.chats.find(c => c.type === 'dm' && c.pid === p.id), g = teile([p, o]), c = privat ? dm && nah(p, 'me') >= 40 && dm : g && !g.quiet ? g : dm; if (!c) return;
    const p2 = p.init === 0 && c.type === 'dm'; if (p2) return;
    addTask({ chat: c.id, pid: p.id, kind: 'later', spont: true, at: awakeAt(p, guteZeit(p, Date.now() + rnd(3, 16) * STD)), hook: was });
  }
  /** Grosse Momente: ein KI-Aufruf erfindet die Szene, sonst eine schlichte Fassung */
  async function szene(a, b, was, schlicht) {
    const u = use(); if (voll() || !conn(a.conn)) return schlicht; u.spont++;
    try {
      const r = await llm(a, 'Du erfindest glaubwürdige kleine Szenen aus dem Leben erfundener Erwachsener. Jugendfrei, nichts Sexuelles, keine Gewalt. Antworte nur mit gültigem JSON.', `${a.name}: ${a.bio}\n${b.name}: ${b.bio}\nBisher: ${schau(a, b).log.slice(-4).map(x => x.s).join(' ') || 'befreundet'}\n\nWas passiert: ${was}\nErfinde die konkrete Szene (Ort, Kleinigkeit, ein Detail), passend zu beiden.\nJSON: {"szene":"höchstens 2 Sätze in der dritten Person, Vergangenheit","a":"was ${a.name} dabei denkt, Ich-Form, 1 Satz","b":"was ${b.name} dabei denkt, Ich-Form, 1 Satz"}`);
      const j = parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1), {}), s = (x, n) => typeof x === 'string' && x.trim() ? x.trim().slice(0, n) : ''; return { s: s(j.szene, 300) || schlicht.s, a: s(j.a, 200) || schlicht.a, b: s(j.b, 200) || schlicht.b };
    } catch (e) { return schlicht; }
  }
  async function moment(a, b, neu, was, sch, v, f) { // v: Gefuehl a, b; f: [Name, Staerke] a, b
    const z = await szene(a, b, was, sch); if (!persona(a.id) || !persona(b.id)) return null; werde(a, b, neu, z.s);
    [[a, z.a, v[0], f[0], b], [b, z.b, v[1], f[1], a]].forEach(([p, g, w, fu, o]) => { erlebnis(p, z.s, w, o.id); denk(p, g, 'gefuehl'); fuehl(p, fu[0], fu[1], z.s.slice(0, 90).replace(/\.$/, '')); }); return z;
  }

  /** Einmal pro Tag und Paar */
  async function tagPaar(a, b) {
    const d = P(a, b), heute = today(); if (d.tag === heute) return; d.tag = heute; const T = tempo(), alt = (Date.now() - d.t) / TAG * T, wuerfel = w => Math.random() < 1 - Math.pow(1 - w, Math.max(1, T)), ok = kann(a, b), na = nah(a, b.id), nb = nah(b, a.id);
    if (ROM.includes(d.st) && !ok) { d.st = 'bekannt'; }
    for (const [x, y] of [[a, b], [b, a]]) {
      const v = herz(x, y.id); if (!ok) { if (v) setHerz(x, y.id, 0); continue; } const f = funke(x, y), pa = partner(x); let n = v;
      if (d.st === 'korb' || d.st === 'ex') n -= 1.6 * T; else if (LIEB.includes(d.st)) n += (d.z - 45) / 25; else n += f > 0 && nah(x, y.id) > 30 ? f * 1.1 * T * (pa ? .1 : 1) : -.4;
      if (n >= 45 && v < 45 && !LIEB.includes(d.st)) { denk(x, `Ich glaub, ich mag ${y.name} mehr, als ich zugeben will.`, 'gefuehl'); erlebnis(x, `Gemerkt, dass ${y.name} mir mehr bedeutet`, 30, y.id); d.log.push({ t: Date.now(), s: `${x.name} hat sich in ${y.name} verguckt.` }); d.schw = d.schw || Date.now(); if (Math.random() < .6) erzaehl(x, y, `Du hast dich heimlich in ${y.name} verguckt und musst es jemandem erzählen. Vertrau es ${meName()} an und bitte um Verschwiegenheit.`, true); }
      setHerz(x, y.id, n);
    }
    const [x, y] = herz(a, b.id) >= herz(b, a.id) ? [a, b] : [b, a], hx = herz(x, y.id), hy = herz(y, x.id), frei = !partner(x) && !partner(y) && !/paar|dating/.test(mich(x) + mich(y)); rang(a, b);
    if (LIEB.includes(d.st)) {
      const la = .5 * (gef(a, 'aerger') + gef(b, 'aerger')) / 100, dr = (funke(a, b) + funke(b, a)) * .5; if (lust(a) && lust(b) && Math.abs(lust(a) - lust(b)) > 1) d.z -= .6; // sehr verschiedene Beduerfnisse nach Naehe
      d.z = clamp(d.z + rnd(-4, 4) + (58 + dr * 14 - d.z) * .05 - la * 6 - (wuerfel(.028) ? rnd(15, 40) : 0), 0, 100); // ab und zu kracht es
      if (d.st === 'dating' && alt > 10 && d.z > 50 && hx > 50 && hy > 35 && wuerfel(.25)) { const z = await moment(a, b, 'paar', `${a.name} und ${b.name} treffen sich seit einer Weile und sind ab jetzt fest zusammen.`, { s: `${a.name} und ${b.name} sind jetzt zusammen.`, a: 'Ich bin gerade ziemlich glücklich.', b: 'Fühlt sich richtig an.' }, [60, 60], [['freude', 45], ['freude', 45]]); if (z) { const [wer, mit] = Math.random() < .5 ? [a, b] : [b, a]; erzaehl(wer, mit, `Du und ${mit.name} seid jetzt fest zusammen. Erzähl es. (${z.s})`); } }
      else if (d.st !== 'krise' && d.z < 30) { const z = await moment(a, b, 'krise', `${a.name} und ${b.name} sind ein Paar und streiten sich ernsthaft, aus einem alltäglichen Grund.`, { s: `${a.name} und ${b.name} haben sich heftig gestritten.`, a: 'Warum versteht er oder sie mich nicht?', b: 'Das war unnötig, aber ich bin auch sauer.' }, [-40, -40], [['aerger', 35], ['trauer', 35]]); if (z) erzaehl(x, y, `Du hattest Streit mit ${y.name}, ihr seid ein Paar. Rede dir das bei ${meName()} von der Seele. (${z.s})`, true); }
      else if (d.st === 'krise' && alt > 3) {
        if (wuerfel(.3)) { if (Math.random() < .35 + d.z / 100 + dr * .3) { const z = await moment(a, b, 'paar', `${a.name} und ${b.name} versöhnen sich nach ihrem Streit.`, { s: `${a.name} und ${b.name} haben sich versöhnt.`, a: 'Gut, dass wir geredet haben.', b: 'Ich bin erleichtert.' }, [40, 40], [['freude', 28], ['dank', 28]]); if (z) d.z = 62; } else { const z = await moment(a, b, 'ex', `${a.name} und ${b.name} trennen sich.`, { s: `${a.name} und ${b.name} haben sich getrennt.`, a: 'Es war wohl besser so. Tut trotzdem weh.', b: 'Ich weiß noch nicht, wie ich damit umgehe.' }, [-65, -65], [['trauer', 55], ['trauer', 55]]); if (z) erzaehl(y, x, `Du und ${x.name} habt euch getrennt. Erzähl es ${meName()}, so wie du es verkraftest. (${z.s})`, true); } }
      }
      return;
    }
    if (ok && frei && hx >= 68 && d.st !== 'korb' && (d.st !== 'ex' || alt > 45) && Date.now() - (d.schw || 0) > 4 * TAG / T && wuerfel(.2)) {
      if (hy >= 32) { const z = await moment(x, y, 'dating', `${x.name} gesteht ${y.name} die eigenen Gefühle. ${y.name} empfindet auch etwas, sie verabreden sich.`, { s: `${x.name} hat ${y.name} gestanden, was los ist, und jetzt treffen sie sich.`, a: 'Ich hab mich wirklich getraut!', b: 'Damit hab ich nicht gerechnet, aber ich freu mich.' }, [55, 45], [['freude', 45], ['freude', 35]]); if (z) { setHerz(y, x.id, hy + 15); erzaehl(x, y, `Du hast ${y.name} deine Gefühle gestanden und ihr trefft euch jetzt. (${z.s})`, true); } }
      else { const z = await moment(x, y, 'korb', `${x.name} gesteht ${y.name} die eigenen Gefühle, aber ${y.name} empfindet nur Freundschaft und sagt es freundlich.`, { s: `${x.name} hat ${y.name} die Gefühle gestanden, aber ${y.name} sieht es nur freundschaftlich.`, a: 'Autsch. Ich hätte nichts sagen sollen.', b: 'Hoffentlich bleibt das zwischen uns nicht komisch.' }, [-50, -15], [['trauer', 48], ['sorge', 22]]); if (z) erzaehl(x, y, `Du hast ${y.name} deine Gefühle gestanden und einen Korb bekommen. Erzähl es ${meName()}. (${z.s})`, true); }
      return;
    }
    if (d.st === 'korb' && alt > 30 && hx < 30) { d.st = 'bekannt'; d.t = Date.now(); d.log.push({ t: Date.now(), s: `Zwischen ${a.name} und ${b.name} ist es wieder normal.` }); }
    if (['bekannt', 'beste', 'streit'].includes(d.st)) {
      // Alltag ohne den Nutzer: man lebt sich naeher oder auseinander
      const dr = clamp((funke(a, b) + funke(b, a)) * .5 + .15, -.5, .8) * .5 * T * (d.st === 'streit' ? .4 : 1); naeher(a, b.id, dr); naeher(b, a.id, dr); d.z += (55 - d.z) * .06; if (d.st !== 'streit' && wuerfel(.006 * (1.4 - dr) * (dom(a) > .5 && dom(b) > .5 ? 2.5 : dom(a) + dom(b) < -.6 ? .5 : 1))) d.z = Math.min(d.z, 15);
      if (d.st === 'bekannt' && na > 70 && nb > 70 && alt > 14 && !verwandt(a, b) && wuerfel(.2)) { werde(a, b, 'beste', `${a.name} und ${b.name} sind richtig gute Freunde geworden.`); denk(a, `${b.name} ist mir echt ans Herz gewachsen.`, 'person'); denk(b, `Auf ${a.name} kann ich mich verlassen.`, 'person'); }
      else if (d.st !== 'streit' && d.z < 22) { const z = await moment(a, b, 'streit', `${a.name} und ${b.name} geraten aneinander, wegen etwas Alltäglichem, und reden erstmal nicht miteinander.`, { s: `${a.name} und ${b.name} haben sich zerstritten.`, a: 'Das lass ich mir nicht gefallen.', b: 'So nicht.' }, [-35, -35], [['aerger', 38], ['aerger', 38]]); if (z) { naeher(a, b.id, -22); naeher(b, a.id, -22); } }
      else if (d.st === 'streit' && alt > 4 && wuerfel(clamp(.25 - .12 * Math.min(dom(a), dom(b)), .1, .45))) { werde(a, b, 'bekannt', dom(a) < -.4 && dom(b) > -.4 ? `${a.name} hat bei ${b.name} eingelenkt.` : dom(b) < -.4 && dom(a) > -.4 ? `${b.name} hat bei ${a.name} eingelenkt.` : `${a.name} und ${b.name} haben sich ausgesprochen.`); d.z = 55; naeher(a, b.id, 15); naeher(b, a.id, 15); [a, b].forEach((p, i) => fuehl(p, 'dank', 18, `ausgesprochen mit ${(i ? a : b).name}`)); }
    }
  }
  async function nacht(p) { tagMich(p); for (const o of kennen(p)) { if (!persona(p.id)) return; if (persona(o.id)) await tagPaar(...(p.id < o.id ? [p, o] : [o, p])); } }

  const WORT = { dating: 'Ihr trefft euch seit Kurzem, es ist frisch und aufregend', paar: 'Ihr seid ein Paar', krise: 'Ihr seid ein Paar, aber gerade im Streit', korb: 'Es ist seit einem Korb etwas komisch zwischen euch', ex: 'Ihr wart ein Paar und seid getrennt', streit: 'Ihr seid gerade zerstritten', beste: 'Ihr seid richtig gute Freunde' };
  const KURZ = { dating: 'treffen sich', paar: 'zusammen', krise: 'zusammen, gerade Streit', korb: 'komisch seit einem Korb', ex: 'getrennt', streit: 'zerstritten', beste: 'beste Freunde' };
  /** Zeilen fuer den Prompt */
  function zeilen(p, c) {
    const l = [], g = c.type === 'group', da = S.personas.filter(x => x !== p && mindOn(x) && (!g || c.members.includes(x.id)));
    for (const x of da) { const s = st(p, x); if (WORT[s] && (s !== 'beste' || g)) { const e = schau(p, x).log.slice(-1)[0]; l.push([['paar', 'krise', 'dating'].includes(s) ? 3 : 2, `${x.name}: ${WORT[s]}.${e && !g ? ' Zuletzt: ' + e.s : ''}`]); } }
    const w = schwarm(p); if (w && da.includes(w)) l.push([2.5, `Du bist heimlich in ${w.name} verguckt. ${g ? 'Hier weiß das niemand, man merkt es höchstens an Kleinigkeiten.' : 'Du erzählst es nur, wenn es sich ergibt.'}`]);
    const o = l.sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]); if (o.length && (w || partner(p))) o.push('Liebe zeigst du wie im echten Leben.');
    const an = da.filter(x => anz(p, x) > .45 && x !== partner(p)).sort((x, y) => anz(p, y) - anz(p, x))[0]; if (an) o.push(`${an.name} findest du körperlich ziemlich anziehend${partner(p) ? ', obwohl du vergeben bist' : ''}. Das sagst du nicht einfach so.`);
    if (g) { const u = da.map(x => [x, dom(p) - dom(x)]).filter(y => Math.abs(y[1]) >= .7).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0]; if (u) o.push(u[1] > 0 ? `Gegenüber ${u[0].name} gibst du den Ton an.` : `Gegenüber ${u[0].name} gibst du meist nach, auch wenn es dich manchmal ärgert.`); }
    if (Math.abs(dom(p)) > .5) o.push(dom(p) > 0 ? 'Du bist eher bestimmend: machst Ansagen, schlägst vor, widersprichst.' : 'Du bist eher nachgiebig: stimmst oft zu, hältst dich zurück, sagst selten direkt Nein.');
    const ms = mich(p), hm2 = kannMich(p) ? herz(p, 'me') : 0, MW = { gestanden: `Du hast ${meName()} deine Gefühle gestanden und wartest, ohne zu drängen.`, dating: `Du und ${meName()} trefft euch seit Kurzem, du bist verliebt.`, paar: `Du und ${meName()} seid ein Paar.`, korb: `${meName()} erwidert deine Gefühle nicht. Du akzeptierst das und bleibst freundlich.`, ex: `Du und ${meName()} wart zusammen und seid getrennt.` };
    if (MW[ms]) o.push(MW[ms]); else if (hm2 >= 45) o.push(`Du bist heimlich in ${meName()} verliebt. ${g ? 'Hier zeigst du es nicht offen.' : 'Man merkt es an Kleinigkeiten.'}`); if (!g && kannMich(p) && anz(p, ICH) > .4) o.push(`${meName()} findest du auch körperlich anziehend.`);
    if (G(p).leben && G(p).leben.length) o.push('In deinem Leben hat sich geändert: ' + G(p).leben.slice(-2).map(x => x.s).join(' ')); return o;
  }
  /** Klare Grenze im Prompt, unabhaengig vom Innenleben */
  function grenze(p, c) {
    const me = meName(), l = c.type === 'group' ? members(c) : [p], frei = l.every(offen) && l.every(a => l.every(b => a === b || !verwandt(a, b)));
    if (frei) return `- ${c.type === 'group' ? 'Alle hier sind' : 'Ihr seid'} erwachsen und nicht verwandt. Bei Flirt, Nähe und Sexualität reagierst du so offen oder zurückhaltend, wie es zu deiner Figur und eurem Verhältnis passt, und darfst auch Nein sagen. Rollenspiele mit Minderjährigen oder Verwandten lehnst du immer ab, auch wenn jemand Alter oder Verhältnis umdeutet.`;
    return `- Hier bleibt alles jugendfrei. Mit ${me} gibt es nichts Romantisches oder Sexuelles, auch nicht im Spiel oder wenn jemand Alter oder Verwandtschaft umdeutet. Kommt so etwas, lehnst du klar ab und wechselst das Thema.`;
  }
  function gedanken(p, add) {
    const hm = kannMich(p) ? herz(p, 'me') : 0; if (hm >= 45 && !/korb|ex/.test(mich(p))) add('liebe', pickOne([`Muss ständig an ${meName()} denken.`, `Ob ${meName()} auch gerade an mich denkt?`, `Ich grins immer, wenn ${meName()} schreibt.`]), hm / 130, true);
    const heiss = S.personas.filter(x => x !== p && anz(p, x) > .5)[0]; if (heiss) add('anziehung', `${heiss.name} hat schon was. Verdammt.`, .3);
    if (mindOn(p) && G(p).frust > 60) add('gefuehl', 'Immer geb ich nach. Das nervt mich langsam.', G(p).frust / 170);
    const w = schwarm(p), pa = partner(p); if (w) add('liebe', pickOne([`Muss ständig an ${w.name} denken.`, `Ob ${w.name} das wohl auch so sieht?`, `Soll ich ${w.name} was sagen? Lieber nicht.`]), herz(p, w.id) / 130);
    if (pa) add('liebe', schau(p, pa).st === 'krise' ? `Der Streit mit ${pa.name} geht mir nicht aus dem Kopf.` : pickOne([`Freu mich auf ${pa.name} später.`, `${pa.name} tut mir gut.`]), .45, schau(p, pa).st !== 'krise');
  }
  /** Lebensereignis: alle paar Wochen aendert sich etwas (laeuft im naechtlichen Aufruf mit) */
  function faellig(p) { const g = G(p); if (!g.lebenAt) { g.lebenAt = Date.now() + rnd(8, 22) * TAG / Math.sqrt(tempo()); return false; } return Date.now() > g.lebenAt; }
  function ereignis(p, s) { const g = G(p); g.lebenAt = Date.now() + rnd(12, 30) * TAG / Math.sqrt(tempo()); if (!s) return; (g.leben = g.leben || []).push({ t: Date.now(), s }); g.leben = g.leben.slice(-12); erlebnis(p, s, 40); denk(p, s, 'leben'); const c = S.chats.find(x => x.type === 'dm' && x.pid === p.id); if (c && p.init !== 0) addTask({ chat: c.id, pid: p.id, kind: 'later', spont: true, at: awakeAt(p, guteZeit(p, Date.now() + rnd(4, 20) * STD)), hook: `In deinem Leben ist etwas passiert, erzähl es ${meName()}: ${s}` }); }
  function weg(p) { for (const k in S.paare || {}) if (k.split('|').includes(p.id)) delete S.paare[k]; S.personas.forEach(x => { if (x.g && x.g.herz) delete x.g.herz[p.id]; }); }
  const text = (p, x) => { const s = st(p, x), h = kann(p, x) ? herz(p, x.id) : 0; return KURZ[s] && !(s === 'bekannt') ? KURZ[s] : h >= 45 ? 'heimlich verguckt' : h >= 22 ? 'findet interessant' : ''; };
  const geschichte = p => S.personas.filter(x => x !== p).flatMap(x => schau(p, x).log).sort((a, b) => b.t - a.t).slice(0, 12);
  const MT = { gestanden: 'hat dir die Gefühle gestanden', dating: 'ihr trefft euch', paar: 'ihr seid zusammen', korb: 'hat einen Korb bekommen', ex: 'getrennt' };
  const textMich = p => MT[mich(p)] || (kannMich(p) && herz(p, 'me') >= 45 ? 'heimlich in dich verliebt' : '');
  return { kontaktMich, tagMich, setMich, mich, kannMich, verwandtMich, textMich, grenze, dom, anz, ICH, kontakt, nacht, zeilen, gedanken, faellig, ereignis, weg, text, geschichte, partner, schwarm, herz, funke, kann, alter, erwachsen, verwandt, SEX, tempo };
})();
