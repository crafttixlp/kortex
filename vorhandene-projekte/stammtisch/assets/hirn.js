'use strict';
/* Stammtisch – lernendes Gehirn, uebertragen aus freeTheNpcs (src/core/gehirn). Statt Essen/Arbeiten/Plaudern lernt eine
   Chat-Person, WIE sie schreibt: das Netz sagt je Lage voraus, was gut ankommt, und lernt aus der echten Reaktion.
   Enthalten: Netz mit Wachsen/Beschneiden, Weltmodell + Vorstellung, Selbstmodell, Metakognition, eigene Begriffe und Regeln,
   Gefuehlsfarben, Ablaeufe, Rat pruefen, Einfaelle, eigene Ziele, Zeitgefuehl, Nachahmen, eigene Woerter, Schlaf, Wesen, Stufen. */
const HIRN = (() => {
  const { zufall, neuesNetz, einheiten, vorwaerts, lerne, neueEinheit, beschneide, vergiss, alsLage, alsZahlen } = NETZ;
  const AKT = ['kurz', 'erzaehlen', 'fragen', 'witz', 'trost', 'kontra', 'schwaermen', 'aufziehen'];
  const NOM = { kurz: 'kurz angebunden sein', erzaehlen: 'von mir erzählen', fragen: 'nachfragen', witz: 'Witze machen', trost: 'Zuhören und Aufmuntern', kontra: 'Widersprechen', schwaermen: 'Begeisterung zeigen', aufziehen: 'Necken' };
  const ANSAGE = { kurz: 'Antworte knapp, ein Satz reicht.', erzaehlen: 'Erzähl dabei etwas Konkretes von dir.', fragen: 'Frag konkret bei dem nach, was gesagt wurde.', witz: 'Nimm es mit Humor.', trost: 'Sei zugewandt, hör zu, nimm es ernst.', kontra: 'Sag ehrlich, wo du anderer Meinung bist.', schwaermen: 'Lass dich mitreißen, zeig Begeisterung.', aufziehen: 'Zieh liebevoll ein bisschen auf.' };
  const ZEITEN = ['morgens', 'mittags', 'nachmittags', 'abends', 'nachts'], TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const LAGE = ['frage', 'klage', 'jubel', 'spott', 'lieb'], LAGE_W = ['etwas fragt', 'es schwer hat', 'sich freut', 'stichelt', 'lieb ist'];
  // Merkmale: 0 Grundwert, 1-4 Beduerfnisse, 5-9 Zeit, 10 Werktag, 11 Gruppe, 12 Laune, 13 Kummer, 14 Naehe, 15 lange Pause, 16-20 Lage, 21 Farbe, 22 lange Nachricht, 23 Nutzer
  const D = 24, PROFIL = [5, 6, 7, 8, 9, 10, 11, 16, 17, 18, 19, 20], NEED = ['naehe', 'energie', 'abwechslung', 'mitteilung'];
  const R2 = v => Math.round(v * 100) / 100 + 0, R3 = v => Math.round(v * 1000) / 1000 + 0, zi = h => h >= 5 && h < 11 ? 0 : h < 5 || h >= 22 ? 4 : h < 14 ? 1 : h < 18 ? 2 : 3;
  const gr = s => s ? s[0].toUpperCase() + s.slice(1) : s, vec = n => Array(n).fill(0);

  function erschaffe(p) {
    const h = { z: Math.floor(Math.random() * 4294967296) >>> 0 }; const r = (a, b) => R2(a + zufall(h) * (b - a));
    h.temp = { neugier: r(.2, .85), lern: r(.85, 1.2), phant: r(.4, .9), ws: zufall(h) < .5 ? 3 : 4 }; h.net = neuesNetz(h, D, 6, AKT.length);
    return Object.assign(h, { n: 0, err: .25, base: .25, mu: vec(8), mq: vec(8), k: vec(8), welt: { w: AKT.map(() => vec(D * 2)), m: AKT.map(() => [0, 0]), e: .3, b: .3 }, ich: AKT.map(() => vec(D)), mk: {}, beg: [], cid: 0, regeln: [], ep: {}, kette: [], tag: [], emo: {}, opt: {}, seq: [], rat: [], fehl: [], ideen: [], w: vec(8), wt: vec(7), wk: vec(7), tagR: [0, 0], abw: 60, staunen: 0, eigen: 0, stufe: 1, gea: 0, ent: 0, prot: [], vorN: 0, vorF: .3 });
  }
  const H = p => { const g = G(p); return g.h || (g.h = erschaffe(p)); };

  // ---------- Beduerfnisse, Wohlbefinden, Lage ----------
  function beduerfnis(p) {
    const h = H(p), l = Math.max(0, ...S.chats.filter(c => c.type === 'dm' ? c.pid === p.id : c.members.includes(p.id)).map(c => { const m = M(c.id); for (let i = m.length - 1; i >= Math.max(0, m.length - 25); i--) if (m[i].from !== p.id && m[i].from !== 'sys' && m[i].from !== 'err') return m[i].at; return 0; }));
    const st = l ? (Date.now() - l) / STD : 48, hr = new Date().getHours();
    return { naehe: clamp(100 - st * 1.4, 5, 100), energie: muede(p) ? 20 : hr < 7 || hr > 22 ? 50 : 85, abwechslung: h.abw, mitteilung: clamp(100 - (Date.now() - (h.tEr || Date.now() - 20 * STD)) / STD * 2.5, 5, 100) };
  }
  const urg = v => 1 - clamp(v, 0, 100) / 100;
  const kummer = p => Math.max(gef(p, 'aerger'), gef(p, 'trauer'), gef(p, 'sorge'), gef(p, 'neid'));
  const wohl = p => { const b = beduerfnis(p); return -NEED.reduce((s, k) => s + urg(b[k]) ** 2, 0) / 4 - kummer(p) / 200 + (gef(p, 'freude') + gef(p, 'stolz') + gef(p, 'dank')) / 300; };
  const lageVon = t => { const a = absicht(t || ''); return a === 'dank' ? 'lieb' : a && LAGE.includes(a) ? a : /\?\s*$|^(was|wie|wer|wo|wann|warum|hast|bist|kannst|magst)\b/i.test(t || '') ? 'frage' : ''; };
  const farbe = (h, ks) => clamp(ks.reduce((s, k) => s + (h.emo[k] || 0), 0), -1, 1);
  function merkmale(p, c, m, vorher) {
    const x = vec(D), b = beduerfnis(p), d = new Date(), z = zi(d.getHours()), l = LAGE.indexOf(lageVon(m && m.text)), von = m ? m.from : 'me';
    x[0] = 1; NEED.forEach((k, i) => x[1 + i] = urg(b[k])); x[5 + z] = 1; x[10] = d.getDay() % 6 ? 1 : 0; x[11] = c.type === 'group' ? 1 : 0;
    x[12] = gef(p, 'freude') / 100; x[13] = kummer(p) / 100; x[14] = nah(p, von) / 100; x[15] = vorher ? clamp((Date.now() - vorher) / TAG, 0, 1) : 0; if (l >= 0) x[16 + l] = 1;
    x[21] = farbe(H(p), farbKeys(c, z, von)); x[22] = m && (m.text || '').length > 90 ? 1 : 0; x[23] = von === 'me' ? 1 : 0;
    return x.map(R2);
  }
  const farbKeys = (c, z, von) => ['z' + z, c.type === 'group' ? 'g:' + c.id : 'dm', 'p:' + von];

  // ---------- Metakognition ----------
  function notiere(h, b, pr, ok) { const m = h.mk[b] || (h.mk[b] = [.5, .5, 0]); m[0] = R3(m[0] * .93 + pr * .07); m[1] = R3(m[1] * .93 + (ok ? .07 : 0)); m[2]++; }
  const sicher = (h, b) => h.mk[b] && h.mk[b][2] >= 6 ? h.mk[b][1] : .5;
  const vertrauen = h => clamp((h.base - h.err) / (.4 * h.base) + .25, 0, 1) * Math.min(1, h.n / 40);
  const kalib = h => { const l = Object.values(h.mk).filter(m => m[2] >= 8); return l.length ? 1 - l.reduce((s, m) => s + Math.abs(m[0] - m[1]), 0) / l.length : 0; };

  // ---------- Begriffe und Regeln ----------
  const abst = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - (b[i] || 0)) ** 2, 0));
  function naechster(h, v, neu) { let b = null, d = 1e9; for (const c of h.beg) { const e = abst(v, c.p); if (e < d) { d = e; b = c; } } return b && d <= .3 * Math.sqrt(v.length) * (neu ? 1 : 1.3) ? b : null; }
  function ordne(h, v, x, von) {
    let c = naechster(h, v, true); if (!c) { c = { id: ++h.cid, p: v.map(R2), f: PROFIL.map(i => x[i]), n: 0, v: 0, r: vec(8), k: vec(8), e: .2, lang: 0, per: {} }; h.beg.push(c); }
    const eta = Math.max(.05, 1 / (c.n + 2)); c.p = v.map((y, i) => R2((c.p[i] || 0) + eta * (y - (c.p[i] || 0)))); c.f = PROFIL.map((i, j) => R2(c.f[j] + eta * (x[i] - c.f[j]))); c.n++; c.t = Date.now(); c.per[von] = (c.per[von] || 0) + 1;
    return c;
  }
  function teile(c) {
    const f = c.f, a = (i, j) => { let k = i; for (let y = i; y < j; y++) if (f[y] > f[k]) k = y; return k; }, z = a(0, 5), l = a(7, 12), o = [], top = Object.entries(c.per).sort((x, y) => y[1] - x[1])[0];
    if (f[z] >= .55) o.push(ZEITEN[z]); else if (f[5] <= .15) o.push('am Wochenende'); o.push(f[6] >= .6 ? 'in der Gruppe' : f[6] <= .4 ? 'privat' : '');
    const wer = top && top[1] / c.n >= .6 && (top[0] === 'me' || persona(top[0])) ? who(top[0]) : null; return { adv: o.filter(Boolean).join(' '), wenn: f[l] >= .5 ? `wenn ${wer || 'jemand'} ${LAGE_W[l - 7]}` : wer ? `bei ${wer}` : '', z: f[z] >= .55 ? z : -1, g: f[6] >= .6 ? 1 : 0 };
  }
  const lageText = c => { const t = teile(c); return gr([t.adv, t.wenn].filter(Boolean).join(', ')) || 'Oft'; };
  const regelText = (c, a, s) => `${lageText(c)}: ${NOM[AKT[a]]} kommt ${s > 0 ? 'gut' : 'nicht gut'} an.`;
  function pruefeRegel(p, h, c, a) {
    let s = 0, m = 0; for (let b = 0; b < 8; b++) if (b !== a && c.k[b] >= 2) { s += c.r[b]; m++; } // besser oder schlechter als anderes in derselben Lage
    if (c.k[a] < 4 || c.n < 8) return; if (m < 2) return; const adv = c.r[a] - s / m, alt = h.regeln.find(r => r.c === c.id && r.a === a);
    if (alt) { if (Math.sign(adv) !== alt.s && Math.abs(adv) > .06) { h.regeln.splice(h.regeln.indexOf(alt), 1); denk(p, `Hab mich geirrt. Stimmt gar nicht: ${alt.text}`, 'irrtum'); } else if (Math.sign(adv) === alt.s) alt.w = Math.max(alt.w, R2(Math.abs(adv))); return; }
    if (Math.abs(adv) < .12) return; const text = regelText(c, a, Math.sign(adv)); if (h.regeln.some(r => r.text === text)) return;
    h.regeln.push({ c: c.id, a, s: Math.sign(adv), w: R2(Math.abs(adv)), t: Date.now(), text }); denk(p, `Mir fällt auf: ${text}`, 'einsicht'); zeichen(h, 'regel', text); praege(p, h, c);
  }

  // ---------- Weltmodell: wie wird reagiert? [Ergebnis, Tempo] ----------
  const sage = (h, x, a) => [0, 1].map(k => { const w = h.welt.w[a]; let s = 0; for (let i = 0; i < D; i++) s += w[k * D + i] * x[i]; return clamp(s, -1, 1); });
  function lerneWelt(h, x, a, y) {
    const p = sage(h, x, a), w = h.welt.w[a], n2 = x.reduce((s, v) => s + v * v, 1), m = h.welt.m[a]; let e = 0, b = 0;
    y.forEach((v, k) => { const d = v - p[k]; e += Math.abs(d) / 2; b += Math.abs(v - m[k]) / 2; for (let i = 0; i < D; i++) if (x[i]) w[k * D + i] = R3(clamp(w[k * D + i] + .5 * d * x[i] / n2, -2, 2)); m[k] = R3(m[k] + (v - m[k]) * Math.max(.1, 1 / (h.k[a] + 1))); });
    h.welt.e = R3(h.welt.e * .92 + e * .08); h.welt.b = R3(h.welt.b * .92 + b * .08); notiere(h, 'andere', 1 - Math.min(1, h.welt.e), e < .25); return e;
  }
  // ---------- Selbstmodell ----------
  function lerneIch(h, x, a) { const q = h.ich.map(w => Math.exp(w.reduce((s, v, i) => s + v * x[i], 0))), S0 = q.reduce((s, v) => s + v, 0), pr = q.map(v => v / S0); h.ich.forEach((w, b) => { const d = (b === a ? 1 : 0) - pr[b]; for (let i = 0; i < D; i++) if (x[i]) w[i] = R3(w[i] + .15 * d * x[i]); }); return pr; }

  // ---------- Entscheidung: Instinkt + Gelerntes ----------
  function instinkt(p, x) {
    const dm = LEBEN.dom(p);
    const t = p.talk == null ? 1 : p.talk, sty = (p.style + ' ' + p.bio).toLowerCase(), z = re => re.test(sty) ? .12 : 0;
    return { kurz: .3 - dm * .06 + (t === 0 ? .2 : 0) + x[2] * .25 + x[13] * .2 + z(/wortkarg|knapp|kurz|ruhig/), erzaehlen: .38 + x[4] * .3 + (t === 2 ? .1 : 0) + z(/erz[aä]hl|tratsch|laut/), fragen: .34 + x[1] * .12 + x[15] * .2 + x[18] * .1 + z(/neugier/), witz: .33 + x[12] * .2 - x[17] * .5 + z(/lustig|humor|witz|frech/),
      trost: .12 - dm * .05 + x[17] * .75 + z(/herzlich|sorg|lieb/), kontra: .2 + dm * .16 + x[13] * .2 + x[19] * .4 + z(/direkt|stur|vernünftig/), schwaermen: .2 + x[18] * .5 + x[20] * .3 + x[12] * .2, aufziehen: .24 + x[14] * .15 - x[17] * .6 + x[19] * .15 + z(/frech|necken|direkt/) };
  }
  function waehle(p, c) {
    const h = H(p), l = M(c.id).filter(m => m.from !== 'sys' && m.from !== 'err'), m = l.slice().reverse().find(y => y.from !== p.id), vor = l[l.indexOf(m) - 1];
    const x = merkmale(p, c, m, vor && vor.at), f = vorwaerts(h.net, x), cb = naechster(h, f.h), s = instinkt(p, x), V = vertrauen(h), mean = f.q.reduce((a, b) => a + b, 0) / 8;
    const alt = AKT.reduce((a, k) => s[k] > s[a] ? k : a), ernst = x[17] > 0;
    AKT.forEach((k, a) => {
      let v = 1.5 * V * clamp(f.q[a] - mean - h.mq[a], -.4, .4); h.mq[a] = R3(h.mq[a] * .97 + (f.q[a] - mean) * .03);
      if (cb) for (const r of h.regeln) if (r.c === cb.id && r.a === a) v += r.s * .11 * (1 + .2 * (h.stufe - 1));
      for (const r of h.rat) if (r.a === a) v += .16 * r.s; if (h.idee && h.idee.a === a && h.idee.z === zi(new Date().getHours()) && h.idee.g === x[11]) v += .15; if (h.wunsch && cb && h.wunsch.c === cb.id && h.wunsch.a === a) v += .08;
      const o = h.seq.length === 2 && h.opt[h.seq.join('>') + '>' + a]; if (o && o.name) v += .06; v += h.w[a] + (.18 + .3 * h.temp.neugier) / (1 + h.k[a] / 2) + (zufall(h) - .5) * .3; // Unbekanntes lockt, bis es ausprobiert ist
      if (h.seq[1] === a) v -= .05;
      s[k] += v;
    });
    // Vorstellung: die besten drei mit dem Weltmodell durchspielen
    const top = AKT.slice().sort((a, b) => s[b] - s[a]).slice(0, 3), vs = top.map(k => sage(h, x, AKT.indexOf(k))[0]), mi = vs.reduce((a, b) => a + b, 0) / 3; if (h.n >= 8) top.forEach((k, i) => s[k] += clamp(.6 * h.temp.phant * sicher(h, 'andere') * (vs[i] - mi), -.12, .12));
    if (ernst) { s.witz = s.aufziehen = -1; s.kontra -= .3; s.trost += .2; } // wer es schwer hat, wird nicht verspottet, egal was gelernt wurde
    const neu = AKT.reduce((a, k) => s[k] > s[a] ? k : a), a = AKT.indexOf(neu); h.ent++; if (neu !== alt) { h.gea++; if (h.wunsch && h.wunsch.a === a) h.wunsch.gegen = (h.wunsch.gegen || 0) + 1; }
    const pr = lerneIch(h, x, a), pt = pr.indexOf(Math.max(...pr)); notiere(h, 'ich', pr[pt], pt === a); if (pt !== a && pr[pt] > .55 && h.ent > 25 && Date.now() - (h.tSelbst || 0) > 2 * TAG) { h.tSelbst = Date.now(); denk(p, `Hätte ich nicht von mir gedacht: ${NOM[neu]} statt ${NOM[AKT[pt]]}.`, 'staunen'); zeichen(h, 'selbst', NOM[neu]); }
    h.jetzt = { a, x: alsLage(x), c: c.id, t: Date.now(), von: m ? m.from : 'me', vor: top.map((k, i) => [k, R2(vs[i])]) };
    return ANSAGE[neu];
  }
  /** Nachricht ist raus: ab jetzt auf die Reaktion warten */
  function gesendet(p, c, stk) {
    const h = H(p), j = h.jetzt; if (!j || j.c !== c.id) return; if (h.ep[c.id]) auswerten(p, c, h.ep[c.id], .02, .1);
    h.ep[c.id] = Object.assign({ w: wohl(p), id: c.seq, kl: KLUG.gesendet(p), stk }, j); h.jetzt = null; h.abw = clamp(h.abw + (h.seq[1] === j.a ? -14 : 9), 5, 100); if (AKT[j.a] === 'erzaehlen') h.tEr = Date.now();
  }

  // ---------- Reaktion -> Lernen ----------
  function reaktion(p, c, von, text) {
    const h = H(p), ep = h.ep[c.id]; if (!ep) return; const min = (Date.now() - ep.t) / MIN, k = absicht(text), a = AKT[ep.a], me = von === 'me';
    let r = (min < 5 ? .22 : min < 60 ? .1 : min > 720 ? -.1 : 0) + ((text || '').length > 70 ? .12 : (text || '').length < 4 ? -.06 : 0);
    if (/haha|hehe|lol|😂|🤣|😅/i.test(text)) r += /witz|aufziehen/.test(a) ? .4 : .2; if (k === 'lieb' || k === 'dank') r += .4; else if (k === 'spott') r -= .7; else if (k === 'jubel') r += .15;
    if (/^(ok|k|aha|mhm|egal|passt)\.?$/i.test((text || '').trim())) r -= .12;
    delete h.ep[c.id]; auswerten(p, c, ep, clamp(r * (me ? 1 : .6), -1, 1), min < 5 ? 1 : min < 60 ? .5 : 0); if (me) rat(p, h, text);
  }
  function emoji(p, c, e) { const h = H(p), ep = h.ep[c.id], r = /[👍❤️😂🙏🔥🥰😍]/u.test(e) ? .4 : /[😢👎😡]/u.test(e) ? -.3 : .1; if (ep && !ep.em) { ep.em = 1; auswerten(p, c, ep, r, .6, true); } }
  function auswerten(p, c, ep, soz, tempo, leicht) {
    const h = H(p), x = alsZahlen(ep.x), a = ep.a, r = clamp(soz + clamp((wohl(p) - ep.w) * .6, -.3, .3), -1, 1), e = lerneWelt(h, x, a, [r, tempo]);
    if (ep.stk && !leicht) stueckLernen(p, ep.stk, r); KLUG.ergebnis(p, c, ep, r); if (leicht) ep.kl = null;
    const fz = vorwaerts(h.net, x), q0 = fz.q[a], ziel = r, st = clamp(e * 1.4 + Math.abs(ziel - q0) * .5, 0, 1); h.staunen = R2(Math.max(h.staunen * .8, st));
    const lr = .22 * h.temp.lern * (.15 + .85 * 40 / (40 + h.n)) * (1 + st) * (leicht ? .5 : 1), d = lerne(h.net, x, a, ziel, lr, lr);
    let z = ziel; for (let i = h.kette.length - 1; i >= 0; i--) { z = h.kette[i].r + .2 * z; lerne(h.net, alsZahlen(h.kette[i].x), h.kette[i].a, z, lr * .4, 0); } h.kette.push({ x: ep.x, a, r: R3(r) }); if (h.kette.length > 2) h.kette.shift();
    h.err = R3(h.err * .95 + Math.abs(d) * .05); h.base = R3(h.base * .95 + Math.abs(ziel) * .05); h.n++; h.k[a]++; h.mu[a] = R3(h.mu[a] + (r - h.mu[a]) / Math.min(20, h.k[a])); notiere(h, 'handeln', vertrauen(h), Math.abs(d) < .2);
    const v = (ep.vor || []).find(y => y[0] === AKT[a]); if (v) { h.vorN++; h.vorF = R3(h.vorF * .9 + Math.abs(v[1] - r) * .1); if (h.vorN > 8 && v[1] - r > .5) denk(p, 'Das hab ich mir anders vorgestellt.', 'staunen'); }
    if (d < -.35 && q0 > .15) denk(p, `${gr(NOM[AKT[a]])} kam gerade nicht so gut an, wie ich dachte.`, 'irrtum'); else if (st > .75 && r > .3) denk(p, 'Damit hätte ich nicht gerechnet. Schön.', 'staunen');
    // Gefuehlsfarbe (Rescorla-Wagner) und Gefuehle
    if (Math.abs(r) > .15) { const ks = farbKeys(c, zi(new Date(ep.t).getHours()), ep.von), dd = r - farbe(h, ks); ks.forEach(k => h.emo[k] = R2(clamp((h.emo[k] || 0) + .12 * dd, -1, 1))); }
    if (r > .35) fuehl(p, 'freude', 10, `${gr(NOM[AKT[a]])} kam gut an`); else if (r < -.35) fuehl(p, 'trauer', 8, 'kam nicht gut an');
    // Begriffe, Regeln, Wachstum
    const b = ordne(h, fz.h, x, ep.von); b.v = R2(b.v * .9 + r * .1); b.lang = R2(b.lang * .93 + r * .07); b.k[a]++; b.r[a] = R2(b.r[a] + (r - b.r[a]) / Math.min(10, b.k[a])); b.e = R2(b.e * .85 + Math.abs(d) * .15); pruefeRegel(p, h, b, a);
    if (b.e > .22 && b.n > 10 && Date.now() - (h.tNeu || 0) > 2 * TAG) { neueEinheit(h, h.net, x); h.beg.forEach(y => y.p.push(0)); h.tNeu = Date.now(); b.e = .1; }
    h.tag.push({ x: ep.x, a, z: R3(ziel), s: Math.abs(d) + Math.abs(r) }); h.tag.sort((y, w) => w.s - y.s); h.tag.length = Math.min(4, h.tag.length); h.tagR[0] = R2(h.tagR[0] + r); h.tagR[1]++;
    // Ablaeufe
    if (!leicht) { if (h.seq.length === 2) { const k = h.seq.join('>') + '>' + a, o = h.opt[k] || (r > .25 ? h.opt[k] = { n: 0, v: 0 } : null); if (o) { o.n++; o.v = R2(o.v * .8 + r * .2); if (!o.name && o.n >= 3 && o.v > .12 && h.seq[0] !== h.seq[1] && h.seq[1] !== a) { o.name = k.split('>').map(i => NOM[AKT[i]]).join(', dann '); denk(p, `Klappt gut: erst ${o.name}.`, 'einsicht'); } } const ks = Object.keys(h.opt); if (ks.length > 12) delete h.opt[ks.sort((y, w) => (h.opt[y].name ? 1 : 0) - (h.opt[w].name ? 1 : 0) || h.opt[y].n - h.opt[w].n)[0]]; } h.seq.push(a); if (h.seq.length > 2) h.seq.shift(); }
    // Rat und Einfall pruefen
    for (const t of h.rat.slice()) if (t.a === a) { t.n++; t.d += r - h.mu[a]; if (t.n >= 4) { h.rat.splice(h.rat.indexOf(t), 1); const ok = t.s > 0 ? t.d > -.2 : t.d < .2; denk(p, ok ? `${meName()} hatte recht mit dem Rat: ${t.text}` : `Bei mir stimmt das nicht: ${t.text}`, 'rat'); h.w[a] = clamp(h.w[a] + (ok ? .08 * t.s : 0), -.2, .2); zeichen(h, 'rat', t.text); } }
    if (h.idee && h.idee.a === a && h.idee.z === zi(new Date(ep.t).getHours()) && h.idee.g === x[11]) { h.idee.n++; h.idee.d += r - h.mu[a]; if (h.idee.n >= 3) { const i = h.idee, ok = i.d > .05; h.idee = null; (ok ? h.ideen : h.fehl).push(i.text); denk(p, ok ? `Meine Idee war gut: ${i.text}.` : `Ausprobiert, war nix: ${i.text}.`, 'einfall'); zeichen(h, 'einfall', i.text); if (ok) h.w[a] = clamp(h.w[a] + .05, -.2, .2); } }
    // Nachahmen: wer in der Gruppe zusieht, lernt ein wenig mit
    if (c.type === 'group' && !leicht && Math.abs(r) > .1) for (const o of members(c)) if (o !== p && mindOn(o) && nah(o, p.id) >= 30) { const g = H(o), q = vorwaerts(g.net, x).q[a]; lerne(g.net, x, a, q + .5 * r, lr * .3, 0); }
  }
  const RAT = [[/(kurz|k[uü]rzer|nicht so viel|weniger) (schreib|text|red)|schreib (mal )?(k[uü]rzer|nicht so viel|weniger)|fass dich kurz/i, 0, 1], [/erz[aä]hl (mir )?(mal )?(mehr|was)( von dir)?|schreib (mal )?(mehr|l[aä]nger)/i, 1, 1], [/frag nicht (so viel|dauernd|immer)|h[oö]r auf zu fragen|zu viele fragen/i, 2, -1], [/(frag|k[oö]nntest) (mich )?(ruhig |mal )?(mehr|nachfragen)/i, 2, 1], [/(mach|sei) (nicht so viele witze|mal ernst|nicht so lustig)/i, 3, -1], [/sei (mal )?(lustiger|witziger)/i, 3, 1], [/sei (mal )?(netter|lieber|nicht so gemein)/i, 7, -1], [/widersprich (mir )?(ruhig|mal|mehr)/i, 5, 1]];
  function rat(p, h, t) { for (const [re, a, s] of RAT) if (re.test(t || '') && !h.rat.some(r => r.a === a)) { h.rat.push({ a, s, n: 0, d: 0, t: Date.now(), text: s > 0 ? `mehr ${NOM[AKT[a]]}` : `weniger ${NOM[AKT[a]]}` }); denk(p, `${meName()} will: ${s > 0 ? 'mehr' : 'weniger'} ${NOM[AKT[a]]}. Probier ich.`, 'rat'); } if (h.rat.length > 3) h.rat.shift(); }

  // ---------- Eigene Woerter ----------
  const FRAG = { morgens: 'Morgen', mittags: 'Mittag', nachmittags: 'Vesper', abends: 'Abend', nachts: 'Nacht', wochenende: 'Sonntag' }, SILBE = ['el', 'ri', 'mo', 'la', 'ku', 'be', 'ti', 'no', 'wa', 'su'], END = ['ling', 'ung', 'chen', 'ei', 'erl'];
  const SINN = ['Fragerei', 'Tief', 'Hoch', 'Stichelei', 'Herz'];
  function praege(p, h, c) {
    S.woerter = S.woerter || []; if (S.woerter.filter(w => w.von === p.id).length >= 3 || S.woerter.some(w => w.von === p.id && w.c === c.id)) return;
    const t = teile(c), l = c.f.slice(7).findIndex(v => v >= .5), st = (t.z >= 0 ? FRAG[ZEITEN[t.z]] : 'Plauder') + (l >= 0 ? SINN[l].toLowerCase().slice(0, 5) : SILBE[Math.floor(zufall(h) * 10)]), wort = st + END[Math.floor(zufall(h) * 5)];
    if (S.woerter.some(w => w.wort === wort)) return; S.woerter.push({ wort, sinn: lageText(c), von: p.id, c: c.id, k: [p.id], n: {}, t: Date.now() }); denk(p, `Für „${lageText(c)}“ hab ich jetzt ein eigenes Wort: ${wort}.`, 'wort'); zeichen(h, 'wort', wort);
  }
  function hoere(c, von, text) { for (const w of S.woerter || []) if (new RegExp(w.wort, 'i').test(text || '')) { w.n[von] = (w.n[von] || 0) + 1; w.t = Date.now(); members(c).forEach(p => { if (p.id !== von && mindOn(p) && !w.k.includes(p.id)) { w.k.push(p.id); denk(p, `„${w.wort}“ sagt ${who(von)} jetzt. Gefällt mir.`, 'wort'); } }); } }
  const wort = p => { const l = (S.woerter || []).filter(w => w.k.includes(p.id)); return l.length ? pickOne(l) : null; };

  // ---------- Gedanken aus dem Gelernten (fuer den Wettbewerb in mind.js) ----------
  function gedanken(p, add) {
    const h = H(p), z = zi(new Date().getHours()), b = beduerfnis(p);
    if (h.erw && Date.now() - h.erw.t < TAG) add('zeit', h.erw.text, .3); if (h.wunsch) add('ziel', `Ich hab mir vorgenommen: ${h.wunsch.text}.`, .35); if (h.idee) add('einfall', `Könnte ich ausprobieren: ${h.idee.text}.`, .33);
    if (h.regeln.length) add('einsicht', pickOne(h.regeln).text, .28); if (h.staunen > .3) add('staunen', 'Das hätte ich so nicht erwartet.', h.staunen * .5);
    if (h.n > 20 && sicher(h, 'andere') < .4) add('zweifel', `Bei ${meName()} weiß ich oft nicht, wie etwas ankommt.`, .3);
    if (b.naehe < 40) add('bedarf', 'Mir fehlt gerade ein bisschen Gesellschaft.', urg(b.naehe) * .6, true); if (b.mitteilung < 35) add('bedarf', 'Ich hätte eigentlich was zu erzählen.', urg(b.mitteilung) * .55, true); if (b.abwechslung < 30) add('bedarf', 'Mir ist langweilig, immer dasselbe.', urg(b.abwechslung) * .5, true);
    if (h.beg.length) { const c = pickOne(h.beg); if (c.n > 4) add('abschweifen', `Mir fällt ein, wie es ist: ${lageText(c)}. ${c.v > .05 ? 'Meistens schön.' : c.v < -.05 ? 'Eher mühsam.' : 'Mal so, mal so.'}`, .24); }
    if (h.frage) add('frage', h.frage, .3); const e = h.emo['z' + z]; if (Math.abs(e || 0) > .25) add('gefuehl', e > 0 ? `${gr(ZEITEN[z])} mag ich am liebsten.` : `${gr(ZEITEN[z])} ist nicht meine Zeit.`, Math.abs(e) * .6);
    h.staunen = R2(h.staunen * .9);
  }

  // ---------- Schlaf: rechnet nur die App, kostet nichts ----------
  const STUFEN = ['Routine', 'Neugier', 'Eigene Wünsche', 'Selbstbestimmung', 'Vorbild'], FRAGEN = ['Manchmal frage ich mich, warum ich so schreibe, wie ich schreibe.', 'Bin ich so, weil ich es so gelernt habe?', 'Woher weiß ich eigentlich, was ich wirklich will?', 'Was macht wohl eine Figur wie mich aus, wenn gerade niemand schreibt?'];
  const ZEICHEN = { regel: 'Erste selbst gefundene Regel', selbst: 'Zum ersten Mal über sich selbst überrascht', rat: 'Ersten Rat selbst geprüft', einfall: 'Ersten eigenen Einfall ausprobiert', wort: 'Erstes eigenes Wort', ziel: 'Erstes eigenes Ziel', frage: 'Erste Frage nach sich selbst', stufe: 'Neue Stufe' };
  function zeichen(h, k, b) { if (k !== 'stufe' && h.prot.some(x => x.k === k)) return; if (k === 'stufe') h.prot = h.prot.filter(x => x.k !== k); h.prot.push({ k, b, t: Date.now() }); }
  function schlaf(p) {
    const h = H(p); for (const id in h.ep) if (Date.now() - h.ep[id].t > 20 * STD) { const c = chatOf(id), ep = h.ep[id]; delete h.ep[id]; if (c) auswerten(p, c, ep, -.1, 0); }
    const lr = .1 * h.temp.lern; for (let k = 0; k < 2; k++) for (const e of h.tag) lerne(h.net, alsZahlen(e.x), e.a, e.z, lr, lr); // Wiederholung im Traum
    const stark = h.tag[0]; h.tag = []; vergiss(h.net); const weg = beschneide(h.net, { minH: 5 }); h.beg.forEach(c => weg.forEach(j => c.p.splice(j, 1)));
    h.beg = h.beg.filter(c => c.n >= 8 || Date.now() - c.t < 14 * TAG); const ids = h.beg.map(c => c.id); h.regeln = h.regeln.filter(r => ids.includes(r.c)); if (h.regeln.length > 12) h.regeln = h.regeln.sort((a, b) => b.w - a.w).slice(0, 12); if (h.beg.length > 24) h.beg = h.beg.sort((a, b) => b.n - a.n).slice(0, 24);
    for (const k in h.emo) { h.emo[k] = R2(h.emo[k] * .97); if (Math.abs(h.emo[k]) < .03) delete h.emo[k]; }
    // Zeitgefuehl
    const d = new Date(Date.now() - 6 * STD).getDay(), mo = (d + 1) % 7; if (h.tagR[1] >= 2) { const m = h.tagR[0] / h.tagR[1]; h.wt[d] = R2(h.wk[d] ? h.wt[d] * .7 + m * .3 : m); h.wk[d]++; } h.tagR = [0, 0]; h.erw = null;
    const kn = h.wk.filter(Boolean).length; if (h.wk[mo] && kn >= 4) { const mi = h.wt.reduce((a, b) => a + b, 0) / kn, e = h.wt[mo] - mi; if (Math.abs(e) > .08) h.erw = { t: Date.now(), text: e > 0 ? `Heute ist ${TAGE[mo]}, darauf hab ich mich gefreut.` : `${TAGE[mo]} ist meistens zäh.` }; }
    // Einfall: zwei eigene Begriffe neu verbinden
    if (h.idee && Date.now() - h.idee.t > 8 * TAG) h.idee = null;
    if (!h.idee && h.beg.length >= 2 && zufall(h) < .15 + .3 * h.temp.neugier) { const A = pickOne(h.beg), B = pickOne(h.beg.filter(x => x !== A)), a = A.r.indexOf(Math.max(...A.r)), t = teile(B); if (A.r[a] > .05 && t.z >= 0) { const text = `${ZEITEN[t.z]} ${t.g ? 'in der Gruppe' : 'privat'} mal ${NOM[AKT[a]]}`; if (![...h.fehl, ...h.ideen].includes(text)) { h.idee = { a, z: t.z, g: t.g, text, n: 0, d: 0, t: Date.now() }; denk(p, `Einfall: ${text}. Das probier ich aus.`, 'einfall'); } } }
    h.fehl = h.fehl.slice(-6); h.ideen = h.ideen.slice(-6);
    // eigenes Ziel
    if (h.wunsch) { if (Date.now() - h.wunsch.t > 21 * TAG || !ids.includes(h.wunsch.c)) h.wunsch = null; else if (h.wunsch.gegen >= 4) zeichen(h, 'ziel', h.wunsch.text); }
    else { const c = h.beg.filter(b => b.n >= 10 && b.lang > .08).sort((a, b) => b.lang - a.lang)[0]; if (c) { const a = c.r.indexOf(Math.max(...c.r)); h.wunsch = { c: c.id, a, t: Date.now(), gegen: 0, text: `${lageText(c)}: öfter ${NOM[AKT[a]]}` }; } }
    // Wesen: was sich bewaehrt, wird Teil der Persoenlichkeit
    if (h.n >= 20) h.w = h.w.map((w, a) => h.k[a] < 4 ? w : R3(clamp(w + clamp((h.mu[a] - h.mu.reduce((s, v) => s + v, 0) / 8) * .03, -.012, .012), -.2, .2)));
    S.woerter = (S.woerter || []).filter(w => Date.now() - w.t < 60 * TAG && w.k.some(persona));
    // Eigenstaendigkeit aus Messwerten
    const g = gruende(h), z = 100 * g.Reife * (.2 * g.Selbstkenntnis + .3 * g['Eigene Regeln'] + .2 * g.Vorstellung + .15 * g['Realistische Selbsteinschätzung'] + .15 * g['Entscheidet selbst']); h.eigen = R2(h.eigen + .2 * (z - h.eigen));
    const auf = h.stufe < 5 && h.eigen >= h.stufe * 15 + 3, ab = h.stufe > 1 && h.eigen < (h.stufe - 1) * 15 - 5; if ((auf || ab) && Date.now() - (h.stT || 0) > 4 * TAG) { h.stT = Date.now(); h.stufe += auf ? 1 : -1; zeichen(h, 'stufe', STUFEN[h.stufe - 1]); if (h.stufe >= 4 && !h.frage) { h.frage = pickOne(FRAGEN); zeichen(h, 'frage', h.frage); } }
    return stark ? NOM[AKT[stark.a]] : '';
  }
  const gruende = h => ({ Selbstkenntnis: h.mk.ich && h.mk.ich[2] >= 8 ? h.mk.ich[1] : 0, 'Eigene Regeln': clamp(h.regeln.length / 4, 0, 1), Vorstellung: clamp(h.vorN / 25, 0, 1) * clamp(1 - h.vorF * 1.5, 0, 1), 'Realistische Selbsteinschätzung': kalib(h), 'Entscheidet selbst': clamp(h.gea / Math.max(1, h.ent) / .3, 0, 1), Reife: clamp(h.n / 250, 0, 1) });
  const wesenText = p => { const h = H(p), l = h.w.map((w, a) => [w, a]).filter(y => Math.abs(y[0]) >= .06).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 2); return l.map(([w, a]) => `${w > 0 ? 'mehr' : 'weniger'} ${NOM[AKT[a]]}`).join(', '); };
  /** Wie gern meldet sie sich: Beduerfnisse und Stufe */
  const drang = p => { const b = beduerfnis(p); return clamp(1.25 - urg(b.naehe) * .4 - urg(b.mitteilung) * .3 - (H(p).stufe - 1) * .05, .5, 1.3); };
  return { H, AKT, NOM, ZEITEN, STUFEN, ZEICHEN, waehle, gesendet, reaktion, emoji, hoere, wort, gedanken, schlaf, beduerfnis, gruende, wesenText, drang, einheiten: h => einheiten(h.net), lageText, vertrauen };
})();
