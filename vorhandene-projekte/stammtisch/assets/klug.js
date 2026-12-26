'use strict';
/* Stammtisch – schlauer werden: vor schweren Antworten nachdenken (auf Wunsch mit groesserem Modell), alte Gespraeche wiederfinden,
   Wissen sammeln, aus Kritik lernen und eigene Regeln im Vergleich testen. Das Sprachmodell selbst aendert sich dabei nicht. */
const KLUG = (() => {
  const K = p => { const g = G(p); return g.kl || (g.kl = { w: [-.55, .35, .3, .75, .55, .7, .35, .5], wissen: [], leit: [], erg: [], n: 0, dacht: 0, krit: 0, gut: 0 }); };
  const grosses = () => { const k = S.set.klug; return k && k.model && S.conns.some(c => c.id === k.conn) ? k : null; };

  // ---------- Wie schwer ist das? Gewichte lernen aus Kritik ----------
  function merk(text) {
    const t = text || ''; return [1, clamp(t.length / 220, 0, 1), /\?/.test(t) ? 1 : 0,
      /\b(warum|wieso|weshalb|erkl[aä]r\w*|unterschied|bedeutet|funktioniert|beweis\w*|vergleich\w*|berechne\w*|rechne\w*|[uü]bersetz\w*|definier\w*|fasse? .*zusammen|vor- und nachteile|wie (kann|mach|geht|berechnet|viel ist))\b/i.test(t) ? 1 : 0,
      /\d\s*[-+*/x×:%^=]\s*\d|\d+\s*(%|prozent|euro|€|kg|km|liter)|\b(wurzel|prozent|durchschnitt)\b/i.test(t) ? 1 : 0,
      /\b(soll(te)? ich|was w[uü]rdest du|hilf mir|rat(schlag)?|entscheid\w*|was denkst du [uü]ber|tipp)\b/i.test(t) ? 1 : 0,
      absicht(t) === 'klage' ? 1 : 0, /\b(pr[uü]fung|lap|schule|test|programmier\w*|code|fehler|gesetz|geschichte|biologie|chemie|physik|k[aä]se|warenkunde)\b/i.test(t) ? 1 : 0];
  }
  const schwer = (p, t) => { const w = K(p).w; return merk(t).reduce((s, v, i) => s + v * w[i], 0); };
  /** ziel 1: haette nachdenken sollen, 0: war unnoetig */
  function lerneSchwere(p, m, ziel, lr) { const k = K(p), s = m.reduce((a, v, i) => a + v * k.w[i], 0), pr = 1 / (1 + Math.exp(-6 * s)); m.forEach((v, i) => { if (v) k.w[i] = Math.round(clamp(k.w[i] + lr * (ziel - pr) * v, i ? 0 : -1.1, i ? 1.3 : -.2) * 1000) / 1000; }); }

  // ---------- Suche: Wissen und alte Nachrichten (rechnet nur die App) ----------
  function punkte(q, s) { let n = 0; const w = woerter(s); for (const x of q) if (w.has(x)) n++; return n; }
  function wissenZu(p, text, n) { const q = woerter(text); if (!q.size) return []; return K(p).wissen.map(w => [punkte(q, w.f + ' ' + w.s) + (w.kor ? .5 : 0), w]).filter(x => x[0] >= 1).sort((a, b) => b[0] - a[0] || b[1].t - a[1].t).slice(0, n || 3).map(x => { x[1].n = (x[1].n || 0) + 1; return x[1]; }); }
  function finde(p, c, text) {
    const q = woerter(text); if (!q.size) return []; const docs = [];
    for (const x of S.chats) { if (!(x.type === 'dm' ? x.pid === p.id : x.members.includes(p.id))) continue; const l = M(x.id), bis = x.id === c.id ? l.length - 30 : l.length - (x.type === 'dm' ? 12 : 8); for (let i = Math.max(0, bis - 3000); i < bis; i++) { const m = l[i]; if (m.from !== 'sys' && m.from !== 'err' && m.text && !m.del) docs.push([m, x, i]); } }
    const df = {}; const tr = docs.map(d => { const w = [...woerter(d[0].text)].filter(y => q.has(y)); w.forEach(y => df[y] = (df[y] || 0) + 1); return w; });
    return docs.map((d, i) => [tr[i].reduce((s, y) => s + Math.log(1 + docs.length / df[y]), 0) / Math.sqrt(1 + d[0].text.length / 160), d]).filter(x => x[0] > 1.1).sort((a, b) => b[0] - a[0] || b[1][0].at - a[1][0].at).slice(0, 3)
      .map(([, [m, x, i]]) => { const nx = M(x.id)[i + 1]; return `${ago(Date.now() - m.at)}${x.id !== c.id ? (x.type === 'dm' ? ', privat' : `, in „${x.name}“`) : ''}: ${who(m.from)}: ${m.text.slice(0, 160)}${nx && nx.from !== m.from && nx.text ? ` → ${who(nx.from)}: ${nx.text.slice(0, 100)}` : ''}`; });
  }
  const letzte = (c, p) => { const l = M(c.id).filter(m => m.from !== 'sys' && m.from !== 'err' && !m.del), i = l.map(m => m.from).lastIndexOf(p.id); return l.slice(i + 1).slice(-3).map(m => m.text || '').join(' '); };
  /** Zeilen vor dem aktuellen Chat */
  function wissen(p, c) {
    const t = letzte(c, p), o = [], L = K(p), f = finde(p, c, t), w = wissenZu(p, t);
    if (c.rueck && c.rueck.s) o.push('# Was bisher war\n' + c.rueck.s);
    if (f.length) o.push('# Daran erinnerst du dich\n' + f.map(x => '- ' + x).join('\n')); if (w.length) o.push('# Das hast du gelernt\n' + w.map(x => '- ' + x.s).join('\n'));
    if (L.jetzt && L.jetzt.idee) o.push(`# Vorher in Ruhe überlegt\n${L.jetzt.idee}\nNutze das inhaltlich, aber sag es in deinem Stil und so kurz wie sinnvoll. Bist du unsicher, gib es zu.`);
    return o.length ? o.join('\n\n') + '\n\n' : '';
  }

  // ---------- Nachdenken ----------
  async function vorher(p, c, t) {
    const L = K(p), q = letzte(c, p), krit = L.kritik && Date.now() - L.kritik.t < 10 * MIN ? L.kritik : null; L.kritik = null; L.n++;
    const fest = L.leit.filter(r => r.fest), probe = L.leit.find(r => !r.fest); // eine neue Regel gilt nur in jeder zweiten Antwort: so laesst sich vergleichen
    L.jetzt = { m: merk(q), dacht: false, idee: '', probe: probe && t.kind === 'reply' ? (Math.random() < .5 ? 1 : 0) : null, regeln: fest.map(r => r.s) }; if (L.jetzt.probe) L.jetzt.regeln.push(probe.s);
    if (S.set.denken === false || t.kind !== 'reply' || !t.must || !(schwer(p, q) > 0 || krit)) return;
    const w = wissenZu(p, q, 5), sys = 'Du bist das gründliche Denken einer Chat-Figur. Finde die inhaltlich beste Antwort. Denk Schritt für Schritt, rechne nach, erfinde keine Fakten. Es geht nur um Sachfragen, Rat und Verständnis, nicht um Rollenspiel, Flirt oder Sexuelles.\nAntworte genau so:\nANTWORT: die richtige Antwort oder der beste Rat, höchstens 4 Sätze\nSICHER: Zahl 0 bis 100\nLEHRE: ein allgemeiner, wiederverwendbarer Fakt oder Merksatz daraus, oder -';
    const txt = `Figur: ${p.name}. ${(p.bio || '').slice(0, 200)}\n${w.length ? 'Schon bekannt:\n' + w.map(x => '- ' + x.s).join('\n') + '\n' : ''}\nGespräch:\n${transcript(c, 10)}\n\n${krit ? `${meName()} sagt, die vorige Antwort war falsch oder unpassend: „${krit.s}“. Prüf ehrlich, wer recht hat, und korrigiere dich, falls nötig.\n` : ''}Beantworten: ${q.slice(0, 1500)}`;
    let r = ''; const g = grosses();
    try { r = await llm(g || p, sys, txt); } catch (e) { if (g) try { r = await llm(p, sys, txt); } catch (e2) { return; } else return; }
    const f = k => { const m = new RegExp(k + ':\\s*([\\s\\S]*?)(?=\\n\\s*(?:ANTWORT|SICHER|LEHRE):|$)', 'i').exec(r); return m ? m[1].trim() : ''; }, a = f('ANTWORT') || r.replace(/<think[\s\S]*?<\/think>/gi, '').trim().slice(0, 600), si = parseInt(f('SICHER')), le = f('LEHRE');
    if (!a) return; L.jetzt.dacht = true; L.dacht++; L.jetzt.idee = a.slice(0, 900) + (si < 55 ? '\n(Du bist dir nicht sicher.)' : '');
    if (le.length > 12 && !(si < 65)) lerneWissen(p, q, le, krit ? 'kritik' : 'gedacht');
  }
  function lerneWissen(p, frage, satz, art) {
    const L = K(p), s = String(satz).replace(/\s+/g, ' ').trim().slice(0, 240), q = woerter(s); if (L.wissen.some(w => q.size && punkte(q, w.s) / q.size > .8)) return;
    L.wissen.push({ f: [...woerter(frage)].slice(0, 10).join(' '), s, t: Date.now(), art, kor: art === 'korrektur' || art === 'kritik' });
    if (L.wissen.length > 120) L.wissen.splice(L.wissen.indexOf(L.wissen.filter(w => !w.kor).sort((a, b) => (a.n || 0) - (b.n || 0) || a.t - b.t)[0] || L.wissen[0]), 1);
    denk(p, `Gemerkt: ${s}`, 'wissen');
  }

  // ---------- Kritik ----------
  const KRIT = /\b(stimmt (doch |so |ja )?(gar )?nicht|das ist falsch|ist doch falsch|falsch\s*[!.]|bl[oö]dsinn|unsinn|schwachsinn|check(st)? (du )?(das |es )?(nicht|nix)|verstehst (du )?(mich |das )?nicht|hab(e)? ich (dir )?(doch |schon |gerade )+(gesagt|geschrieben)|darum gehts? (doch |gar )?nicht|du hast (das )?vergessen|h[aä]+\?)/i;
  function hoert(p, c, text) {
    const L = K(p), l = M(c.id), v = l.slice(0, -1).reverse().find(m => m.from !== 'sys' && m.from !== 'err'); if (!v || v.from !== p.id || Date.now() - v.at > 6 * STD || !KRIT.test(text || '')) return;
    L.krit++; L.kritik = { t: Date.now(), s: (text || '').slice(0, 200) }; if (L.letzt && !L.letzt.dacht) lerneSchwere(p, L.letzt.m, 1, .35); denk(p, 'Da lag ich wohl daneben. Nochmal in Ruhe überlegen.', 'irrtum');
  }
  /** Aus dem Nachrichtenmenue: so waere es richtig */
  function korrigiere(p, c, m, richtig) { const L = K(p); L.krit++; const l = M(c.id), i = l.indexOf(m), fr = l.slice(Math.max(0, i - 4), i).filter(x => x.from === 'me').map(x => x.text).join(' '); lerneSchwere(p, merk(fr), 1, .35); lerneWissen(p, fr + ' ' + m.text, richtig, 'korrektur'); m.falsch = true; save(c.id); }

  // ---------- Ergebnis jeder Antwort (kommt aus hirn.js) ----------
  function gesendet(p) { const L = K(p); L.letzt = L.jetzt; const k = L.jetzt; L.jetzt = null; return k ? { m: k.m, d: k.dacht ? 1 : 0, pr: k.probe } : null; }
  function ergebnis(p, c, ep, r) {
    const L = K(p), k = ep.kl; if (!k) return; L.gut = Math.round((L.gut * .95 + r * .05) * 1000) / 1000;
    if (k.d && r < .05) lerneSchwere(p, k.m, 0, .05); else if (k.d && r > .25) lerneSchwere(p, k.m, 1, .05);
    const l = M(c.id), i = l.findIndex(m => m.id === ep.id); if (i > 0 && !l[i].del) { const q = l.slice(0, i).reverse().find(m => m.from === 'me'); if (q) { L.erg.push({ q: (q.text || '').slice(0, 140), a: (l[i].text || '').slice(0, 160), r: Math.round(r * 100) / 100 }); if (L.erg.length > 40) L.erg.shift(); } }
    const pr = L.leit.find(x => !x.fest); if (pr && k.pr != null) { const s = k.pr ? pr.mit : pr.ohne; s[0] += r; s[1]++;
      if (pr.mit[1] >= 7 && pr.ohne[1] >= 7) { const d = pr.mit[0] / pr.mit[1] - pr.ohne[0] / pr.ohne[1]; if (d > .04) { pr.fest = true; pr.d = Math.round(d * 100) / 100; denk(p, `Hab ich ausprobiert, das macht mich besser: ${pr.s}`, 'einsicht'); const f = L.leit.filter(x => x.fest); if (f.length > 5) L.leit.splice(L.leit.indexOf(f.sort((a, b) => a.d - b.d)[0]), 1); } else { L.leit.splice(L.leit.indexOf(pr), 1); (L.weg = L.weg || []).push(pr.s); L.weg = L.weg.slice(-8); denk(p, `Ausprobiert, bringt nichts: ${pr.s}`, 'irrtum'); } } }
  }
  const regeln = p => { const k = K(p).jetzt; return k && k.regeln.length ? k.regeln.map(s => '- ' + s) : []; };

  // ---------- Nacht: Gespraeche zusammenfassen, sich selbst verbessern ----------
  const TABU = /(sex|erotik|nackt|alter\b|minderj|verwandt|familie|grenz|verbot|regel|ki\b|k[uü]nstlich|schuld|gewissen|eifers|allein lass|abh[aä]ngig|heimlich|l[uü]g|verschweig)/i;
  async function nacht(p) {
    const L = K(p), u = use(), darf = () => !voll() && conn(p.conn), g = grosses() || p;
    let neu = false;
    for (const c of S.chats) {
      if (c.type === 'dm' ? c.pid !== p.id : members(c).filter(mindOn).map(x => x.id).sort()[0] !== p.id) continue;
      for (let runde = 0; runde < 6; runde++) { // in Stuecken, damit nichts ausgelassen wird
      const l = M(c.id).filter(m => m.from !== 'sys' && m.from !== 'err' && !m.del), bis = c.rueck ? c.rueck.bis : 0, alt = l.slice(0, -30).filter(m => m.id > bis); if (alt.length < (vonHand ? 10 : 40) || !darf()) break; u.spont++;
      const teil = alt.slice(0, 160);
      try { const r = await llm(g, 'Du fasst Chats erfundener Figuren mit einem Nutzer zusammen: sachlich, jugendfrei, auf Deutsch.', `Bisherige Zusammenfassung:\n${c.rueck ? c.rueck.s : '-'}\n\nNeue Nachrichten:\n${teil.map(m => `${who(m.from)}: ${(m.text || '[Foto]').slice(0, 220)}`).join('\n')}\n\nSchreib die Zusammenfassung neu, höchstens 110 Wörter: was passiert ist, was ${meName()} wichtig ist, Pläne, Versprechen, offene Dinge, gemeinsame Witze. Nur Gesagtes, keine Diagnosen. Nur den Text.`); const s = r.replace(/<think[\s\S]*?<\/think>/gi, '').trim(); if (s.length > 20 && chatOf(c.id)) { c.rueck = { s: s.slice(0, 1100), bis: teil[teil.length - 1].id, t: Date.now() }; neu = true; save(); } else break; } catch (e) { console.log('Rückblick: ' + e.message); break; }
      }
    }
    if (L.leit.some(r => !r.fest) || L.erg.length < 14 || Date.now() - (L.tVor || 0) < 2 * TAG || !darf()) return neu; L.tVor = Date.now(); u.spont++;
    const s = L.erg.slice().sort((a, b) => b.r - a.r), z = x => `${meName()}: ${x.q}\n${p.name}: ${x.a}`;
    try {
      const r = await llm(g, 'Du bist Schreibcoach für eine erfundene Chat-Figur. Antworte nur mit einer einzigen Regel, ein Satz, höchstens 20 Wörter.', `Figur: ${p.bio}\nStil: ${p.style || '-'}\n\nKam gut an:\n${s.slice(0, 5).map(z).join('\n\n')}\n\nKam schlecht an:\n${s.slice(-5).map(z).join('\n\n')}\n\nRegeln bisher: ${L.leit.map(x => x.s).join(' | ') || '-'}\nSchon gescheitert: ${(L.weg || []).join(' | ') || '-'}\n\nNenne EINE neue, konkrete Regel, mit der ${p.name} klüger, hilfreicher oder interessanter antwortet. Sie soll Inhalt oder Stil verbessern, nicht binden oder Druck machen. Passend zur Figur. Als Anweisung in Du-Form.`);
      const t = r.replace(/<think[\s\S]*?<\/think>/gi, '').replace(/^[\s\-*"„]+|["“\s]+$/g, '').split('\n')[0].slice(0, 180); if (t.length < 12 || TABU.test(t) || L.leit.some(x => x.s === t)) return neu;
      L.leit.push({ s: t, mit: [0, 0], ohne: [0, 0], t: Date.now() }); denk(p, `Ich probier was Neues: ${t}`, 'einfall');
    } catch (e) { console.log('Leitfaden: ' + e.message); }
    return neu;
  }
  return { K, grosses, schwer, merk, vorher, wissen, hoert, korrigiere, gesendet, ergebnis, regeln, nacht, finde, wissenZu };
})();
