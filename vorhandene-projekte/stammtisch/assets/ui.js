'use strict';
/* Stammtisch – Oberflaeche */
const $ = (s, r = document) => r.querySelector(s);
function h(tag, a, ...kids) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t || 'div');
  if (cl.length) e.className = cl.join(' ');
  for (const k in a || {}) { const v = a[k]; if (v == null || (v === false && !k.startsWith('aria'))) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  kids.flat(3).forEach(k => k != null && k !== false && e.append(k));
  return e;
}
const IC = {
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chat: '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/>',
  ppl: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>',
  gear: '<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
  pic: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="m4 18 5.500-5 3.500 3 3-2.500 4.500 4"/>',
  send: '<path d="M3.500 20.500 21.500 12 3.500 3.500v6.600L15 12 3.500 13.900z"/>',
  ok: '<path d="M1.500 6 5 9.500 11.500 2"/>', ok2: '<path d="M1 6l3.500 3.500L11 2M8 9l.6.500L15.500 2"/>',
};
const ic = (n, vb = '0 0 24 24') => { const s = document.createElement('span'); s.style.display = 'contents'; s.innerHTML = `<svg viewBox="${vb}" aria-hidden="true">${IC[n]}</svg>`; return s; };
const ib = (n, label, f) => h('button.ib', { onclick: f, 'aria-label': label }, ic(n));
const initials = n => ([...(n || '?').trim()][0] || '?').toUpperCase();
function av(o, size, dot) {
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * .43)}px;background:${colorOf(o)}`;
  const a = o.img ? h('img.av', { src: o.img, style: st, alt: '' }) : h('div.av', { style: st }, initials(o.name));
  return dot ? h('div.avw', null, a, h('i.dot')) : a;
}
const cav = (c, s) => c.type === 'dm' ? av(persona(c.pid) || { name: '?' }, s, isOn(c.pid)) : av(c, s);
const isOn = pid => (online[pid] || 0) > Date.now();
const btn = (t, f, c) => h('button.btn' + (c ? '.' + c : ''), { onclick: f }, t);

let stack = [{ v: 'home' }], tab = 'chats', sheetEl = null;
const draft = {};
let replyTo = null, shown = 0, limit = 80;

function toast(t) { const o = $('.toast'); if (o) o.remove(); const e = h('div.toast', { role: 'status' }, t); document.body.append(e); setTimeout(() => e.remove(), 3200); }
function sheet(...kids) {
  closeSheet();
  const box = h('div.sheet', { role: 'dialog' }, kids);
  sheetEl = h('div.scr', { onclick: e => { if (e.target === sheetEl) closeSheet(); } }, box);
  document.body.append(sheetEl); return box;
}
function closeSheet() { if (sheetEl) { sheetEl.remove(); sheetEl = null; } }
const opt = (t, f, d) => h('button.o' + (d ? '.d' : ''), { onclick: () => { closeSheet(); f(); } }, t);
const confirmS = (q, yes, f) => sheet(h('h2', null, q), opt(yes, f, true), opt('Abbrechen', () => {}));
function pick(ttl, items, cur, f, search) {
  const list = h('div'), fill = q => list.replaceChildren(...items.filter(i => i[1].toLowerCase().includes(q)).slice(0, 150).map(i => { const o = opt(i[1], () => f(i[0])); if (i[0] === cur) o.style.color = 'var(--ac)'; o.style.overflowWrap = 'anywhere'; return o; }));
  sheet(h('h2', null, ttl), search && h('input.in', { placeholder: 'Suchen', oninput: e => fill(e.target.value.toLowerCase()) }), list); fill('');
}

function theme() {
  const d = S.set.theme === 'auto' ? N.dark() : S.set.theme === 'dark';
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
  const s = getComputedStyle(document.documentElement), bar = s.getPropertyValue('--bar').trim(), bgc = s.getPropertyValue('--bg').trim();
  N.bars(bar, stack[stack.length - 1].v === 'home' ? bar : bgc, !d);
}
function go(v, a) { stack.push(Object.assign({ v }, a)); draw(); }
function back() { if (sheetEl) { closeSheet(); return true; } if (stack.length > 1) { stack.pop(); draw(); return true; } return false; }
function onBack() { return back(); }
function draw() {
  const s = stack[stack.length - 1];
  curChat = s.v === 'chat' ? s.id : null;
  if (s.v !== 'chat') replyTo = null;
  closeSheet();
  $('#app').replaceChildren(...VIEW[s.v](s).filter(Boolean));
  if (s.v === 'chat') enterChat(s.id);
  theme();
}
function openChat(id) {
  if (!chatOf(id)) return;
  if (curChat === id) return;
  stack = [{ v: 'home' }]; tab = 'chats'; limit = 80; go('chat', { id });
}
function onChange(id) {
  if (!N.visible()) return;
  const s = stack[stack.length - 1];
  if (s.v === 'mind' && !sheetEl && id === 'n_' + s.id) { const y = $('.page').scrollTop; draw(); $('.page').scrollTop = y; return; }
  if (s.v === 'home' && tab === 'chats') { const p = $('.page'), y = p && p.scrollTop; $('#app').replaceChildren(...VIEW.home().filter(Boolean)); if (y) $('.page').scrollTop = y; }
  else if (s.v === 'chat' && s.id === id) { const c = chatOf(id); if (!c) return; c.unread = 0; drawMsgs(); drawHead(); }
}
function onShow() { bg = false; inbox(); theme(); if (curChat) enterChat(curChat); else if (stack.length === 1) draw(); if ($('#perm')) draw(); loop(); }
function onPerm() { if (stack.length === 1) draw(); }
setInterval(() => { if (N.visible()) { if (curChat) drawHead(); } }, 5000);

const bar = (t, ...r) => h('div.bar', null, ib('back', 'Zurück', back), h('h1', null, t), r);
const fieldL = (t, hint, ...e) => h('label.f', null, t, hint && h('p.hint', null, hint), e);
function seg(vals, cur, f) {
  const d = h('div.seg');
  const dr = c => d.replaceChildren(...vals.map((v, i) => h('button' + (i === c ? '.on' : ''), { type: 'button', 'aria-pressed': i === c, onclick: e => { e.preventDefault(); f(i); dr(i); } }, v)));
  dr(cur); return d;
}
const sw = (on, f, label) => { const b = h('button.sw' + (on ? '.on' : ''), { type: 'button', role: 'switch', 'aria-checked': on, 'aria-label': label, onclick: () => { on = !on; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); f(on); } }); return b; };
const when = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? hm(t) : n - d < 6 * 864e5 ? d.toLocaleDateString('de-AT', { weekday: 'short' }) : d.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' }); };
const grow = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 2 + 'px'; };
function area(v, ph, f, rows) { const e = h('textarea.in', { value: v || '', placeholder: ph || '', rows: rows || 3, oninput: () => { f(e.value); grow(e); } }); setTimeout(() => e.isConnected && grow(e)); return e; }

function pickImage(size, q, f) {
  const i = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: async () => {
    const file = i.files[0]; i.remove(); if (!file) return;
    try {
      const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), cv = document.createElement('canvas'), x = cv.getContext('2d');
      if (q) { const s = Math.min(b.width, b.height); cv.width = cv.height = size; x.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, size, size); }
      else { const k = Math.min(1, size / Math.max(b.width, b.height)); cv.width = b.width * k; cv.height = b.height * k; x.drawImage(b, 0, 0, cv.width, cv.height); }
      f(cv.toDataURL('image/jpeg', .84));
    } catch (e) { toast('Bild konnte nicht gelesen werden'); }
  } });
  document.body.append(i); i.click();
}
function picker(o, redraw) {
  return h('button.cam', { type: 'button', onclick: () => {
    if (!o.img) return pickImage(384, true, d => { o.img = d; redraw(); });
    sheet(opt('Neues Bild wählen', () => pickImage(384, true, d => { o.img = d; redraw(); })), opt('Bild entfernen', () => { o.img = ''; redraw(); }, true));
  } }, av(o, 104), h('u', null, o.img ? 'Bild ändern' : 'Bild hinzufügen'));
}

function dm(p) { let c = S.chats.find(x => x.type === 'dm' && x.pid === p.id); if (!c) { c = { id: uid(), type: 'dm', pid: p.id, at: Date.now() }; S.chats.push(c); planStart(c); save(); } return c; }

const VIEW = {
  home() {
    const body = { chats: vChats, ppl: vPeople, set: vSettings }[tab]();
    const T = (id, i, t) => h('button.tab' + (tab === id ? '.on' : ''), { onclick: () => { tab = id; draw(); } }, ic(i), t);
    return [h('div.bar.home', null, h('h1', null, { chats: 'Stammtisch', ppl: 'Personen', set: 'Einstellungen' }[tab])), body,
      tab !== 'set' && S.conns.length ? h('button.fab', { 'aria-label': 'Neu', onclick: () => tab === 'ppl' || !S.personas.length ? go('persona', { p: null }) : sheet(opt('Neue Gruppe', () => S.personas.length < 2 ? toast('Für eine Gruppe brauchst du mindestens 2 Personen') : go('group', {})), opt('Neue Person', () => go('persona', { p: null })), S.personas.length ? h('h3.sec', null, 'Chat starten') : null, S.personas.map(p => h('button.row', { style: 'padding:8px 0;min-height:60px', onclick: () => { closeSheet(); openChat(dm(p).id); } }, av(p, 44), p.name))) }, ic('plus')) : null,
      h('div.tabs', null, T('chats', 'chat', 'Chats'), T('ppl', 'ppl', 'Personen'), T('set', 'gear', 'Einstellungen'))];
  },
  chat(s) {
    const c = chatOf(s.id);
    const ta = h('textarea', { rows: 1, placeholder: 'Nachricht', value: draft[c.id] || '', 'aria-label': 'Nachricht', oninput: () => { draft[c.id] = ta.value; lastTyped = Date.now(); ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; mentions(ta, c); } });
    const doSend = () => {
      const t = ta.value.trim(); if (!t) return;
      const o = { text: t }; if (replyTo) o.re = replyTo;
      ta.value = draft[c.id] = ''; ta.style.height = 'auto'; replyTo = null; lastTyped = 0; drawReply(); mentions(ta, c);
      stick = true; userSend(c, o); ta.focus();
    };
    return [h('div.bar', { id: 'head' }), h('div.page', { id: 'scroll' }, h('div.msgs', { id: 'msgs' })),
      h('div.comp', null, h('div', { id: 'wk' }), h('div', { id: 'men' }), h('div', { id: 'rp' }), h('div.cb', null, h('div.ci', null, ta, ib('pic', 'Foto senden', () => pickImage(1024, false, d => {
        const k = 'i_' + uid(); if (N.save(k, d) === false) return toast('Foto konnte nicht gespeichert werden');
        const o = { text: ta.value.trim(), img: k }; ta.value = draft[c.id] = ''; stick = true; userSend(c, o);
      }))), h('button.send', { 'aria-label': 'Senden', onpointerdown: e => e.preventDefault(), onclick: doSend }, ic('send'))))];
  },
  persona(s) {
    const isNew = !s.p; if (!s.d && s.p) { s.d = JSON.parse(JSON.stringify(s.p)); delete s.d.g; } const p = s.d || (s.d = isNew ? { id: uid(), name: '', bio: '', style: '', rel: '', img: '', speed: 1, talk: 1, init: 2, sleep: null, conn: (S.conns[0] || {}).id, model: '', mem: [] } : null);
    const re = () => { const y = $('.page').scrollTop; draw(); $('.page').scrollTop = y; };
    const cn = conn(p.conn);
    const H = [...Array(24).keys()].map(i => [i, String(i).padStart(2, '0') + ':00']);
    const gen = h('button.btn.s', { type: 'button', onclick: async () => {
      gen.disabled = true; gen.textContent = 'Denke mir jemanden aus …';
      try {
        const r = await llm(p, 'Du erfindest glaubwürdige, eigenwillige Figuren für eine Chat-App. Antworte nur mit JSON.', `Vorgaben: ${[p.name && 'Name: ' + p.name, p.bio, p.style, p.rel].filter(Boolean).join('; ') || 'keine, überrasche mich'}\n${S.personas.length ? 'Diese Personen gibt es schon, sei anders: ' + S.personas.map(x => x.name).join(', ') : ''}\nErgänze alles Fehlende und behalte Vorgaben bei. Konkret statt klischeehaft, mit Ecken und Kanten. Erwachsene Person, keine echte Berühmtheit. JSON: {"name":"Vorname","bio":"3-5 Sätze: Alter, Beruf, Wohnort, Hobbys, Charakter, Macken, was gerade los ist","style":"1-2 Sätze: Länge, Groß-/Kleinschreibung, Dialekt, Emojis, Humor","rel":"Beziehung zu ${meName()} in einem Satz"}`);
        const j = JSON.parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1));
        for (const k of ['name', 'bio', 'style', 'rel']) if (typeof j[k] === 'string') p[k] = j[k];
      } catch (e) { toast(e instanceof SyntaxError ? 'Antwort war unlesbar, probier es nochmal' : e.message); }
      if (stack[stack.length - 1] === s) re();
    } }, 'Mit KI ausfüllen');
    return [bar(isNew ? 'Neue Person' : 'Person bearbeiten'), h('div.page', null, h('div.pad', null,
      picker(p, re),
      fieldL('Name', null, h('input.in', { value: p.name, maxLength: 40, oninput: e => p.name = e.target.value })),
      fieldL('Wer ist das?', 'Alter, Beruf, Charakter, Hobbys, Macken', area(p.bio, 'z. B. 24, Kellnerin in Graz, direkt, liebt Horrorfilme', v => p.bio = v, 4)),
      fieldL('Schreibstil', null, area(p.style, 'z. B. alles klein, steirischer Dialekt, trocken, kaum Emojis', v => p.style = v, 2)),
      fieldL('Beziehung zu dir', null, h('input.in', { value: p.rel || '', placeholder: 'z. B. alter Schulfreund', oninput: e => p.rel = e.target.value })),
      gen,
      h('h3.sec', null, 'Verhalten'),
      fieldL('Antwortet', null, seg(['Sofort', 'Normal', 'Gemütlich'], p.speed, v => p.speed = v)),
      fieldL('Nachrichten am Stück', '„Selbst“: entscheidet nach Laune und lernt, was du magst', seg(['Immer eine', 'Selbst', 'Eher viele'], p.stk == null ? 1 : p.stk, v => p.stk = v)),
      fieldL('Schreibt dir von selbst', null, seg(['Nie', 'Selten', 'Täglich', 'Oft'], p.init, v => p.init = v)),
      fieldL('In Gruppen', null, seg(['Ruhig', 'Normal', 'Redselig'], p.talk, v => p.talk = v)),
      h('div.li', { style: 'margin-top:14px' }, h('div', null, 'Schläft nachts', h('p.hint', null, 'Antwortet dann erst nach dem Aufwachen')), sw(!!p.sleep, v => { p.sleep = v ? { from: 0, to: 8 } : null; re(); }, 'Schläft nachts')),
      p.sleep && h('div', { style: 'display:flex;gap:10px' }, ['from', 'to'].map(k => h('button.in', { type: 'button', onclick: () => pick(k === 'from' ? 'Schläft ab' : 'Wach ab', H, p.sleep[k], v => { p.sleep[k] = v; re(); }) }, (k === 'from' ? 'ab ' : 'bis ') + H[p.sleep[k]][1]))),
      h('h3.sec', null, 'Innenleben'),
      h('div.li', null, h('div', null, 'Eigene Gedanken und Gefühle', h('p.hint', null, 'Denkt mit, erinnert sich, bildet Meinungen. Ein KI-Aufruf mehr pro Tag.')), sw(mindOn(p), v => { p.mind = v; }, 'Eigene Gedanken und Gefühle')),
      mindOn(p) && fieldL('Ist', null, seg(['Frau', 'Mann', 'Divers'], LEBEN.SEX(p), v => p.sex = v)),
      mindOn(p) && fieldL('Kann sich verlieben in', LEBEN.erwachsen(p) ? 'Andere Personen in gemeinsamen Gruppen, nie Verwandte' : 'Nur für Erwachsene: Schreib ein Alter ab 18 an den Anfang der Beschreibung', seg(['Niemand', 'Frauen', 'Männer', 'Alle'], p.mag == null ? 3 : p.mag, v => p.mag = v)),
      mindOn(p) && fieldL('Körperliche Nähe ist wichtig', null, seg(['Gar nicht', 'Wenig', 'Normal', 'Sehr'], p.lust == null ? 2 : p.lust, v => p.lust = v)),
      mindOn(p) && fieldL('Kann sich in dich verlieben', !S.set.adult ? 'Bestätige dafür in den Einstellungen, dass du 18 bist' : LEBEN.verwandtMich(p) ? 'Nicht möglich, ihr seid verwandt' : !LEBEN.erwachsen(p) ? 'Braucht ein Alter ab 18 am Anfang der Beschreibung' : null, S.set.adult && !LEBEN.verwandtMich(p) && LEBEN.erwachsen(p) ? seg(['Nie', 'Vielleicht', 'Eher ja'], p.mich == null ? 1 : p.mich, v => p.mich = v) : null),
      fieldL('Im Umgang', null, seg(['Gibt nach', 'Ausgeglichen', 'Bestimmend'], p.dom == null ? 1 : p.dom, v => p.dom = v)),
      !isNew && mindOn(s.p) && btn('Gedanken lesen', () => go('mind', { id: p.id }), 's'),
      h('h3.sec', null, 'KI'),
      S.conns.length > 1 && fieldL('Zugang', null, h('button.in', { type: 'button', onclick: () => pick('Zugang', S.conns.map(x => [x.id, x.name]), p.conn, v => { p.conn = v; p.model = ''; re(); }) }, cn ? cn.name : 'Wählen')),
      fieldL('Modell', null, h('button.in', { type: 'button', onclick: () => cn && pick('Modell', [['', 'Standard (' + cn.model + ')'], ...cn.models.map(m => [m, m])], p.model, v => { p.model = v; re(); }, true) }, p.model || (cn ? 'Standard (' + cn.model + ')' : 'Kein Zugang'))),
      !isNew && h('h3.sec', null, 'Erinnerungen'),
      !isNew && (p.mem.length ? p.mem.map((m, i) => h('div.memo', null, h('span', null, m), ib('x', 'Vergessen', () => { p.mem.splice(i, 1); re(); }))) : h('p.hint', null, 'Noch nichts gemerkt. Wichtiges aus euren Chats sammelt sich hier.')),
      btn(isNew ? 'Person erstellen' : 'Speichern', () => {
        p.name = p.name.trim(); if (!p.name) return toast('Gib der Person einen Namen');
        if (isNew) { S.personas.push(p); save(); openChat(dm(p).id); }
        else { // zwischenzeitlich neu Gemerktes behalten
          const extra = (s.p.mem || []).filter(m => !s.seen.includes(m) && !p.mem.includes(m));
          p.mem = p.mem.concat(extra); Object.assign(s.p, p); const c = S.chats.find(x => x.type === 'dm' && x.pid === p.id); if (c) planStart(c); planNacht(s.p); save(); back(); toast('Gespeichert');
        }
      }),
      !isNew && btn('Person löschen', () => confirmS(p.name + ' samt Chat löschen?', 'Löschen', () => {
        S.chats.filter(c => c.type === 'dm' && c.pid === p.id).forEach(dropChat);
        S.chats.forEach(c => { if (c.members) c.members = c.members.filter(x => x !== p.id); });
        S.tasks = S.tasks.filter(t => t.pid !== p.id); LEBEN.weg(p); S.personas = S.personas.filter(x => x.id !== p.id); save(); stack = [{ v: 'home' }]; draw();
      }), 'd')))];
  },
  mind(s) {
    const p = persona(s.id); gruebeln(p); const g = G(p), H = HIRN.H(p), KL = KLUG.K(p), T = t => new Date(t).toDateString() === today() ? hm(t) : when(t) + ' ' + hm(t);
    const last = g.strom[g.strom.length - 1], fs = gefuehle(p), rel = ['me', ...S.personas.filter(x => x !== p && (g.rel[x.id] != null || LEBEN.text(p, x))).map(x => x.id)];
    const sec = (t, l) => l.length ? [h('h3.sec', null, t), l] : null, x = (l, i) => ib('x', 'Vergessen', () => { l.splice(i, 1); save(); draw(); });
    const meter = v => h('div.mt', null, h('b', { style: `width:${clamp(v, 0, 100)}%` }));
    nah(p, 'me');
    return [bar(p.name + ' denkt'), h('div.page', null, h('div.pad', null,
      h('div.now', null, h('div', { style: 'display:flex;gap:12px;align-items:center' }, av(p, 44), h('div.sub', null, stimmung(p))), h('p', null, last ? last.s : 'Noch keine Gedanken. Schreib ein bisschen, dann geht es los.')),
      h('button.btn.s', { type: 'button', id: 'nj', disabled: busy.has('n_' + p.id), onclick: async e => {
        e.target.disabled = true; e.target.textContent = 'Verarbeitet …';
        try { const r = await nachtJetzt(p); toast({ neu: `${p.name} hat alles verarbeitet`, nichts: 'Seit dem letzten Mal ist nichts Neues passiert', laeuft: 'Läuft schon' }[r]); } catch (x) { toast(x.message); }
        if (stack[stack.length - 1] === s && !sheetEl) draw();
      } }, busy.has('n_' + p.id) ? 'Verarbeitet …' : 'Jetzt verarbeiten'),
      h('p.hint', null, g.voll ? `Zuletzt verarbeitet: ${T(g.voll)}` : 'Passiert sonst von selbst in der Nacht'),
      sec('Gefühle', fs.map(f => h('div.th', null, GEF[f.k][1], f.why && h('div.sub', null, f.why), meter(f.v)))),
      sec('Beziehungen', rel.map(k => h('div.th', null, `${k === 'me' ? 'Du' : who(k)}: ${{ 'steht dir sehr nah': 'sehr nah', 'magst du gern': 'mag gern', 'findest du nett': 'findet nett', 'ist dir eher egal': 'eher egal', 'nervt dich gerade': 'gerade genervt', 'magst du nicht': 'mag nicht' }[nahWort(nah(p, k))]}`, k === 'me' && LEBEN.textMich(p) && h('div.sub', { style: 'color:var(--ac)' }, LEBEN.textMich(p)), k !== 'me' && LEBEN.text(p, persona(k)) && h('div.sub', { style: 'color:var(--ac)' }, LEBEN.text(p, persona(k))), meter((nah(p, k) + 100) / 2)))),
      LEBEN.kannMich(p) && fieldL('Du und ' + p.name, 'Stell um, wenn sich etwas geändert hat', seg(['Nichts', 'Treffen', 'Zusammen', 'Getrennt'], { dating: 1, paar: 2, ex: 3 }[LEBEN.mich(p)] || 0, i => { LEBEN.setMich(p, ['', 'dating', 'paar', 'ex'][i]); draw(); })),
      sec('Ihre Geschichte', LEBEN.geschichte(p).map(e => h('div.th', null, h('i', null, when(e.t)), e.s))),
      sec('Im Leben passiert', (g.leben || []).slice().reverse().map(e => h('div.th', null, h('i', null, when(e.t)), e.s))),
      sec('Meinungen', g.glb.map((b, i) => h('div.memo', null, h('span', null, b.s, meter(b.w)), x(g.glb, i)))),
      sec('Vorhaben', g.vh.map((v, i) => h('div.memo', null, h('span', null, v.s, h('div.sub', null, `noch ${Math.max(1, Math.ceil((v.b - Date.now()) / TAG))} Tage`)), x(g.vh, i)))),
      g.planTag === today() && sec('Plan für heute', g.plan.map(v => h('div.th', null, `${v.um} Uhr: ${v.s}`))),
      sec('Bedürfnisse', Object.entries(HIRN.beduerfnis(p)).map(([k, v]) => h('div.th', null, { naehe: 'Gesellschaft', energie: 'Energie', abwechslung: 'Abwechslung', mitteilung: 'Sich mitteilen' }[k], meter(v)))),
      sec('Selbst herausgefunden', H.regeln.map((r, i) => h('div.memo', null, h('span', null, r.text), x(H.regeln, i)))),
      sec('Probiert gerade aus', [H.idee && 'Einfall: ' + H.idee.text, H.wunsch && 'Eigenes Ziel: ' + H.wunsch.text, ...H.rat.map(r => 'Dein Rat: ' + r.text), ...Object.values(H.opt).filter(o => o.name).map(o => 'Bewährter Ablauf: ' + o.name)].filter(Boolean).map(t => h('div.th', null, t))),
      sec('Was gut ankommt', H.n ? HIRN.AKT.map((k, i) => [k, H.mu[i], H.k[i]]).filter(y => y[2]).sort((a, b) => b[1] - a[1]).map(y => h('div.th', null, HIRN.NOM[y[0]][0].toUpperCase() + HIRN.NOM[y[0]].slice(1), h('div.sub', null, `${y[2]}-mal erlebt`), meter(50 + y[1] * 50))) : []),
      sec('Dazugelernt', KL.wissen.slice(-30).reverse().map(w => h('div.memo', null, h('span', null, w.s, h('div.sub', null, `${{ korrektur: 'von dir korrigiert', kritik: 'aus einem Fehler gelernt' }[w.art] || 'selbst überlegt'}${w.n ? `, ${w.n}-mal genutzt` : ''}`)), x(KL.wissen, KL.wissen.indexOf(w))))),
      sec('Macht sich selbst besser', KL.leit.map((r, i) => h('div.memo', null, h('span', null, r.s, h('div.sub', null, r.fest ? `hat sich bewährt (+${r.d})` : `wird getestet: ${r.mit[1]}-mal mit, ${r.ohne[1]}-mal ohne`)), x(KL.leit, i)))),
      KL.n > 0 && h('p.hint', { style: 'margin-top:10px' }, `${KL.dacht}-mal gründlich nachgedacht, ${KL.krit}-mal korrigiert bei ${KL.n} Antworten`),
      sec('Eigene Wörter', (S.woerter || []).filter(w => w.k.includes(p.id)).map(w => h('div.th', null, `„${w.wort}“`, h('div.sub', null, `${w.sinn}, von ${who(w.von)}, kennen ${w.k.length}`)))),
      sec('Entwicklung', [h('div.th', null, `Stufe ${H.stufe}: ${HIRN.STUFEN[H.stufe - 1]}`, h('div.sub', null, `${H.n} Erlebnisse, ${H.beg.length} eigene Begriffe, ${HIRN.einheiten(H)} Einheiten im Netz${HIRN.wesenText(p) ? '. Geworden: ' + HIRN.wesenText(p) : ''}`), meter(H.eigen)), ...H.prot.map(z => h('div.th', null, HIRN.ZEICHEN[z.k], h('div.sub', null, `${z.b}, ${when(z.t)}`)))]),
      g.traum && sec('Letzter Traum', [h('div.th', null, g.traum)]),
      sec('Gedankenstrom', g.strom.slice(-25).reverse().map(t => h('div.th', null, h('i', null, T(t.t)), t.s))),
      sec('Erlebnisse', g.epi.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 12).map(e => h('div.memo', null, h('span', null, e.s, h('div.sub', null, `${ago(Date.now() - e.t)}, ${e.v > 0 ? 'angenehm' : 'unangenehm'}`)), x(g.epi, g.epi.indexOf(e))))),
      btn('Innenleben zurücksetzen', () => confirmS(`Alle Gedanken und Gefühle von ${p.name} löschen?`, 'Zurücksetzen', () => { delete p.g; LEBEN.weg(p); planNacht(p, true); save(); draw(); }), 'd')))];
  },
  group(s) {
    const old = s.id && chatOf(s.id), c = s.d || (s.d = old ? { name: old.name, desc: old.desc, img: old.img, id: old.id, live: lively(old), quiet: !!old.quiet, members: old.members.slice() } : { id: uid(), name: '', desc: '', img: '', live: 1, quiet: false, members: [] });
    const re = () => { const y = $('.page').scrollTop; draw(); $('.page').scrollTop = y; };
    return [bar(old ? 'Gruppe bearbeiten' : 'Neue Gruppe'), h('div.page', null, h('div.pad', null, picker(c, re),
      fieldL('Gruppenname', null, h('input.in', { value: c.name, maxLength: 50, oninput: e => c.name = e.target.value })),
      fieldL('Worum geht es?', 'Hilft den Personen, beim Thema zu bleiben', area(c.desc, 'z. B. Freundeskreis, plant gerade Silvester', v => c.desc = v, 2)),
      fieldL('Wie viel ist los?', null, seg(['Ruhig', 'Normal', 'Chaos'], c.live, v => c.live = v)),
      h('div.li', { style: 'margin-top:14px' }, h('div', null, 'Schreiben auch ohne dich', h('p.hint', null, 'Sie fangen von selbst Gespräche an')), sw(!c.quiet, v => c.quiet = !v, 'Schreiben auch ohne dich')),
      h('h3.sec', null, 'Mitglieder'),
      S.personas.map(p => h('div.li', null, h('div', { style: 'display:flex;align-items:center;gap:12px' }, av(p, 42), p.name), sw(c.members.includes(p.id), v => { c.members = v ? [...c.members, p.id] : c.members.filter(x => x !== p.id); }, p.name))),
      btn(old ? 'Speichern' : 'Gruppe erstellen', () => {
        c.name = c.name.trim(); if (!c.name) return toast('Gib der Gruppe einen Namen');
        if (c.members.length < 2) return toast('Wähle mindestens 2 Personen');
        let g = old;
        if (g) {
          const add = c.members.filter(x => !g.members.includes(x)), rem = g.members.filter(x => !c.members.includes(x));
          Object.assign(g, c); add.forEach(x => push(g, { from: 'sys', text: `Du hast ${who(x)} hinzugefügt` })); rem.forEach(x => push(g, { from: 'sys', text: `Du hast ${who(x)} entfernt` }));
          S.tasks = S.tasks.filter(t => t.chat !== g.id || g.members.includes(t.pid));
        } else { g = Object.assign({ type: 'group' }, c); S.chats.push(g); push(g, { from: 'sys', text: `Du hast die Gruppe „${g.name}“ erstellt` }); }
        planStart(g); save(); if (old) back(); else openChat(g.id);
      }),
      old && btn('Gruppe löschen', () => confirmS('Gruppe samt Verlauf löschen?', 'Löschen', () => { dropChat(old); stack = [{ v: 'home' }]; draw(); }), 'd')))];
  },
  conn(s) {
    const old = s.c, c = s.d || (s.d = old ? JSON.parse(JSON.stringify(old)) : { id: uid(), type: '', name: '', base: '', models: [], model: '' });
    if (s.key == null) s.key = '';
    const st = h('p.hint', { role: 'alert', style: 'min-height:20px;overflow-wrap:anywhere;color:var(--err)' }, s.err || '');
    const choose = then => pick('Anbieter', Object.entries(PROV).map(([k, v]) => [k, v.n]), c.type, v => { c.type = v; c.models = []; c.model = ''; s.ok = s.manual = false; s.err = ''; draw(); if (then && v !== 'custom') $('#conn').click(); });
    const sel = h('button.in', { type: 'button', onclick: () => choose() }, c.type ? PROV[c.type].n : 'Antippen zum Auswählen');
    const test = h('button.btn', { type: 'button', id: 'conn', onclick: async () => {
      if (test.disabled) return;
      const key = cleanKey(s.key) || (old ? N.getKey(c.id) : '');
      if (!key && c.type !== 'custom') return toast('Füge zuerst deinen API-Key ein');
      if (!c.type) { toast('Von welchem Anbieter ist der Key?'); return choose(true); }
      if (c.type === 'custom' && !/^https?:\/\/[^/]+/.test(cleanBase(c.base))) return toast('Gib die Adresse des Anbieters ein');
      if (c.type === 'custom') c.base = cleanBase(c.base);
      test.disabled = true; test.textContent = 'Prüfe …'; st.textContent = '';
      s.err = ''; s.manual = false;
      try { c.models = await listModels(c, key); if (!c.models.length) throw new Error('Der Anbieter hat keine Modellliste geliefert'); if (!c.models.includes(c.model)) c.model = suggest(c.models); s.ok = true; }
      catch (e) {
        s.err = (/^sk-ant-oat/.test(key) ? 'Das ist ein Abo-Token, kein API-Key. Einen API-Key erstellst du auf platform.claude.com. ' : '') + e.message;
        if (![401, 403].includes(e.code)) s.ok = s.manual = true;
      }
      if (stack[stack.length - 1] === s) draw();
    } }, 'Verbinden');
    return [bar(old ? 'Zugang bearbeiten' : 'API-Key hinzufügen'), h('div.page', null, h('div.pad', null,
      fieldL('API-Key', old ? 'Leer lassen, um den gespeicherten zu behalten' : 'Bleibt verschlüsselt auf deinem Handy und geht nur an den Anbieter', h('input.in', { type: 'password', value: s.key, autocomplete: 'off', placeholder: old ? '••••••••' : 'Hier einfügen', oninput: e => { s.key = e.target.value; s.ok = false; const d = detect(s.key); if (d) { if (d !== c.type) { c.models = []; c.model = ''; } c.type = d; sel.textContent = PROV[d].n; } }, onpaste: () => setTimeout(() => { if (detect(s.key) && !s.ok) test.click(); }, 50) })),
      fieldL('Anbieter', null, sel),
      c.type === 'custom' && fieldL('Adresse (URL)', 'Einfach die API-Adresse aus der Anleitung des Anbieters einfügen. Ollama im WLAN: http://192.168.x.x:11434/v1', h('input.in', { value: c.base, inputMode: 'url', autocapitalize: 'off', oninput: e => c.base = e.target.value })),
      st, (!s.ok || s.manual) && test,
      s.ok && fieldL('Standardmodell', s.manual ? 'Die Modellliste war nicht abrufbar, gib den Namen selbst ein' : 'Größere Modelle wirken echter, kosten aber mehr', s.manual ? h('input.in', { value: c.model, autocapitalize: 'off', oninput: e => c.model = e.target.value.trim() }) : h('button.in', { type: 'button', style: 'overflow-wrap:anywhere', onclick: () => pick('Standardmodell', c.models.map(m => [m, m]), c.model, v => { c.model = v; draw(); }, true) }, c.model)),
      s.ok && btn('Speichern', () => {
        if (!c.model) return toast('Wähle ein Modell');
        if (s.key.trim() && !N.setKey(c.id, cleanKey(s.key))) return toast('Key konnte nicht sicher gespeichert werden');
        c.name = PROV[c.type].n; if (c.type === 'custom') c.name = (c.base = cleanBase(c.base)).replace(/^https?:\/\//, '').split('/')[0];
        if (!c.models.length) c.models = [c.model];
        if (old) Object.assign(old, c); else S.conns.push(c); save(); stack.pop(); if (!old && S.conns.length === 1) tab = 'chats'; draw();
      }),
      old && btn('Zugang entfernen', () => confirmS('Diesen API-Key entfernen?', 'Entfernen', () => { N.setKey(c.id, ''); S.conns = S.conns.filter(x => x.id !== c.id); S.personas.forEach(p => { if (p.conn === c.id) { p.conn = (S.conns[0] || {}).id; p.model = ''; } }); save(); back(); }), 'd')))];
  },
};
const editP = p => go('persona', { p, seen: (p.mem || []).slice() });
function dropChat(c) { M(c.id).forEach(m => m.img && N.del(m.img)); N.del('m_' + c.id); dirty.delete('m_' + c.id); delete msgs[c.id]; S.chats = S.chats.filter(x => x.id !== c.id); S.tasks = S.tasks.filter(t => t.chat !== c.id); N.unnotify(c.id); save(); }

function vChats() {
  const E = (t, p, b, f, x) => h('div.page', null, h('div.empty', null, h('h2', null, t), h('p', null, p), x, h('div', { style: 'max-width:300px;margin:auto' }, btn(b, f))));
  if (!S.conns.length) return E('Setz dich dazu', 'Füge einen API-Key ein, egal von welchem Anbieter. Danach erstellst du die Leute, mit denen du schreibst.', 'API-Key einfügen', () => go('conn', {}));
  if (!S.personas.length) return E('Noch niemand da', 'Erstelle deine erste Person mit Bild, Charakter und eigenem Schreibstil.', 'Person erstellen', () => go('persona', { p: null }), h('input.in', { style: 'max-width:300px;margin:0 auto', placeholder: 'Wie heißt du?', 'aria-label': 'Dein Name', value: S.me.name, oninput: e => { S.me.name = e.target.value.trim(); save(); } }));
  const l = S.chats.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  return h('div.page', { style: 'padding-bottom:90px' },
    !N.notifOk() && h('button.row', { id: 'perm', onclick: () => N.askNotif() }, h('div.m', null, h('div.n', null, 'Benachrichtigungen erlauben'), h('div.sub', null, 'Damit du siehst, wenn dir jemand schreibt'))),
    l.map(c => {
      const m = lastMsg(c), ty = live[c.id];
      const t = ty ? (c.type === 'group' ? who(ty) + ' schreibt …' : 'schreibt …') : !m ? 'Sag hallo' : m.from === 'sys' || m.from === 'err' ? m.text : (m.from === 'me' ? 'Du: ' : c.type === 'group' ? who(m.from) + ': ' : '') + (m.del ? 'Nachricht gelöscht' : (m.img ? '📷 ' : '') + (m.text || 'Foto'));
      return h('button.row', { onclick: () => openChat(c.id), oncontextmenu: e => { e.preventDefault(); N.haptic(); chatMenu(c); } }, cav(c, 54), h('div.m', null, h('div.n.el', null, title(c)), h('div.sub.el' + (ty ? '.on' : ''), null, t)), h('div.r', null, m ? when(m.at) : '', c.unread ? h('div.bdg', null, c.unread) : c.muted ? 'stumm' : null));
    }));
}
function chatMenu(c) {
  const p = persona(c.pid);
  sheet(h('h2', null, title(c)),
    (c.type === 'dm' ? [p] : members(c)).filter(mindOn).map(x => opt(`${x.name}: Gedanken lesen`, () => go('mind', { id: x.id }))),
    opt(c.type === 'dm' ? 'Person bearbeiten' : 'Gruppe bearbeiten', () => c.type === 'dm' ? editP(p) : go('group', { id: c.id })),
    opt(c.muted ? 'Stummschaltung aufheben' : 'Stummschalten', () => { c.muted = !c.muted; save(); draw(); }),
    opt('Verlauf leeren', () => confirmS('Alle Nachrichten in diesem Chat löschen?', 'Leeren', () => { M(c.id).forEach(m => m.img && N.del(m.img)); msgs[c.id] = []; delete c.rueck; c.unread = 0; c.unans = 0; save(c.id); draw(); }), true));
}
function vPeople() {
  if (!S.personas.length) return vChats();
  return h('div.page', { style: 'padding-bottom:90px' }, S.personas.map(p => h('button.row', { onclick: () => editP(p) }, av(p, 54, isOn(p.id)), h('div.m', null, h('div.n.el', null, p.name), h('div.sub.el', null, p.bio || 'Noch keine Beschreibung')))));
}
/** Personen-Datei: kommt dazu, ersetzt nichts */
function addPeople(x) {
  const ids = {}, str = (v, n) => String(v || '').slice(0, n); let n = 0;
  for (const p of x.personas || []) {
    if (!p.name) continue;
    const old = S.personas.find(q => q.src && q.src === p.id); if (old) { ids[p.id] = old.id; continue; }
    const q = { id: uid(), src: p.id, name: str(p.name, 40), bio: str(p.bio, 4000), style: str(p.style, 1000), rel: str(p.rel, 500), img: /^data:image\//.test(p.img) ? p.img : '', speed: p.speed ?? 1, talk: p.talk ?? 1, init: p.init ?? 2, sleep: p.sleep || null, conn: (S.conns[0] || {}).id, model: '', mem: [] };
    for (const k of ['stk', 'sex', 'mag', 'lust', 'mich', 'dom']) if (Number.isInteger(p[k])) q[k] = p[k];
    if (/^#[0-9a-f]{6}$/i.test(p.color)) q.color = p.color;
    ids[p.id] = q.id; S.personas.push(q); dm(q); n++;
  }
  for (const g of x.groups || []) {
    const m = (g.members || []).map(i => ids[i]).filter(Boolean);
    if (m.length < 2 || S.chats.some(c => c.src && c.src === g.id)) continue;
    const c = { id: uid(), src: g.id, type: 'group', name: str(g.name, 50), desc: str(g.desc, 500), img: '', live: g.live ?? 1, quiet: !!g.quiet, members: m };
    S.chats.push(c); push(c, { from: 'sys', text: `Du hast die Gruppe „${c.name}“ erstellt` }); planStart(c);
  }
  save(); tab = 'chats'; stack = [{ v: 'home' }]; draw(); toast(n ? n + ' Personen hinzugefügt' : 'Diese Personen sind schon da');
}
function vSettings() {
  const u = use(), me = S.me;
  return h('div.page', null, h('div.pad', null,
    picker(me, () => { save(); draw(); }),
    fieldL('Dein Name', null, h('input.in', { value: me.name, oninput: e => { me.name = e.target.value.trim(); save(); } })),
    fieldL('Über dich', 'Das wissen alle Personen über dich', area(me.about, 'Alter, Job, Interessen, was sie wissen sollen', v => { me.about = v; save(); }, 3)),
    h('h3.sec', null, 'KI-Zugänge'),
    S.conns.map(c => h('button.li', { onclick: () => go('conn', { c, ok: true }) }, h('div', null, c.name, h('p.hint.el', null, c.model)))),
    btn('API-Key hinzufügen', () => go('conn', {}), 's'),
    S.conns.length ? [h('h3.sec', null, 'Schlauer werden'),
      h('div.li', null, h('div', null, 'Bei schweren Fragen nachdenken', h('p.hint', null, 'Ein zusätzlicher KI-Aufruf, wenn es nötig ist')), sw(S.set.denken !== false, v => { S.set.denken = v; save(); }, 'Bei schweren Fragen nachdenken')),
      fieldL('Kluges Modell dafür', 'Ein größeres Modell für schwere Fragen und das Lernen in der Nacht. Smalltalk macht weiter das normale. Der Gesprächsausschnitt geht dabei an diesen Anbieter.', h('button.in', { type: 'button', style: 'overflow-wrap:anywhere', onclick: () => pick('Kluges Modell', [['', 'Wie die Person selbst'], ...S.conns.flatMap(c => c.models.map(m => [c.id + '|' + m, m + (S.conns.length > 1 ? ' · ' + c.name : '')]))], KLUG.grosses() ? S.set.klug.conn + '|' + S.set.klug.model : '', v => { const i = v.indexOf('|'); S.set.klug = v ? { conn: v.slice(0, i), model: v.slice(i + 1) } : null; save(); draw(); }, true) }, KLUG.grosses() ? S.set.klug.model : 'Wie die Person selbst'))] : null,
    S.personas.some(mindOn) && S.conns.length ? [h('h3.sec', null, 'Nacht'),
      h('p.hint', null, 'Gespräche verarbeiten, zusammenfassen, träumen und dazulernen. Passiert von selbst jede Nacht.'),
      h('button.btn.s', { type: 'button', disabled: alleLaeuft, onclick: async e => {
        const b = e.target, l = S.personas.filter(mindOn); let neu = 0, err = ''; alleLaeuft = true; b.disabled = true;
        for (let i = 0; i < l.length; i++) { b.textContent = `Verarbeitet ${i + 1} von ${l.length}: ${l[i].name}`; try { if (persona(l[i].id) && await nachtJetzt(l[i]) === 'neu') neu++; } catch (x) { err = x.message; break; } }
        alleLaeuft = false; b.disabled = false; b.textContent = 'Alle jetzt verarbeiten'; toast(err || (neu ? `${neu} von ${l.length} Personen haben Neues verarbeitet` : 'Es gibt nichts Neues zu verarbeiten'));
      } }, alleLaeuft ? 'Verarbeitet …' : 'Alle jetzt verarbeiten')] : null,
    h('h3.sec', null, 'Verbrauch'),
    h('p.hint', null, `Heute ${u.calls} KI-Aufrufe, davon ${u.spont} von selbst, rund ${u.tok.toLocaleString('de-AT')} Tokens`),
    fieldL('Höchstens pro Tag von selbst', 'Bremst Kosten. Direkte Antworten an dich zählen nicht dazu.', seg(['0', '30', '100', '300', '1000'], Math.max(0, [0, 30, 100, 300, 1000].indexOf(S.set.cap)), i => { S.set.cap = [0, 30, 100, 300, 1000][i]; save(); })),
    h('h3.sec', null, 'Beziehungen'),
    fieldL('Wie schnell entwickelt sich etwas?', 'Freundschaft, Liebe, Streit und Veränderungen im Leben: Monate, Wochen oder Tage', seg(['Langsam', 'Normal', 'Schnell'], S.set.beztempo == null ? 1 : S.set.beztempo, i => { S.set.beztempo = i; save(); })),
    h('div.li', { style: 'margin-top:14px' }, h('div', null, 'Ich bin 18 oder älter', h('p.hint', null, 'Dann können sich erwachsene Personen auch in dich verlieben, und Erwachsenenthemen werden nicht abgeblockt. Nie bei Verwandten, Minderjährigen oder ohne Altersangabe.')), sw(!!S.set.adult, v => { S.set.adult = v; save(); }, 'Ich bin 18 oder älter')),
    h('h3.sec', null, 'Im Hintergrund'),
    h('div.li', { id: 'perm' }, h('div', null, 'Benachrichtigungen'), N.notifOk() ? 'Erlaubt' : h('button', { style: 'color:var(--ac);font-weight:600;padding:12px 0', onclick: () => N.askNotif() }, 'Erlauben')),
    h('div.li', null, h('div', null, 'Ohne Akku-Einschränkung', h('p.hint', null, 'Nötig, damit Nachrichten auch bei geschlossener App kommen')), N.batteryOk() ? 'Erlaubt' : h('button', { style: 'color:var(--ac);font-weight:600;padding:12px 0', onclick: () => N.askBattery() }, 'Erlauben')),
    fieldL('Design', null, seg(['System', 'Hell', 'Dunkel'], ['auto', 'light', 'dark'].indexOf(S.set.theme), i => { S.set.theme = ['auto', 'light', 'dark'][i]; save(); theme(); })),
    h('h3.sec', null, 'Backup'),
    h('p.hint', null, 'Enthält Personen, Chats und Fotos, aber keine API-Keys.'),
    btn('Backup speichern', () => { const m = {}, i = {}; S.chats.forEach(c => { m[c.id] = M(c.id); m[c.id].forEach(x => { if (x.img) i[x.img] = N.load(x.img); }); }); N.export('stammtisch-backup.json', JSON.stringify({ stammtisch: 1, S, m, i })); }, 's'),
    btn('Backup oder Personen laden', () => { const f = h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: async () => {
      const x = f.files[0] && parse(await f.files[0].text(), null); f.remove(); if (!x) return toast('Datei nicht lesbar'); if (x.stammtischPersonen) return addPeople(x); if (!x.stammtisch || !x.S) return toast('Das ist kein Stammtisch-Backup');
      confirmS('Alles hier durch das Backup ersetzen?', 'Ersetzen', () => {
        S.chats.slice().forEach(dropChat); const keep = S.conns; Object.assign(S, x.S); S.conns = keep.length ? keep : []; 
        S.personas.forEach(p => { if (!S.conns.some(c => c.id === p.conn)) { p.conn = (S.conns[0] || {}).id; p.model = ''; } });
        for (const k in x.i || {}) if (/^i_\w+$/.test(k) && x.i[k]) N.save(k, x.i[k]);
        for (const k in x.m || {}) { msgs[k] = x.m[k]; save(k); } S.tasks = []; S.chats.forEach(planStart); S.personas.forEach(p => planNacht(p)); save(); draw(); toast('Backup geladen');
      });
    } }); document.body.append(f); f.click(); }, 's')));
}

// ---------- Chat ----------
let stick = true, alleLaeuft = false;
function enterChat(id) {
  const c = chatOf(id); c.unread = 0; save(); N.unnotify(id); shown = M(id).length ? M(id)[M(id).length - 1].id : 0;
  drawHead(); stick = true; drawReply(); drawMsgs();
  const s = $('#scroll'); s.onscroll = () => { stick = s.scrollHeight - s.scrollTop - s.clientHeight < 90; if (s.scrollTop < 60 && M(id).length > limit) { const hgt = s.scrollHeight; limit += 80; stick = false; drawMsgs(); s.scrollTop = s.scrollHeight - hgt + 60; } };
  new ResizeObserver(() => { if (stick && s.isConnected) s.scrollTop = s.scrollHeight; }).observe(s);
}
function status(c) {
  const ty = live[c.id];
  if (c.type === 'group') return ty ? who(ty) + ' schreibt …' : members(c).map(p => p.name).join(', ') + ', Du';
  if (ty) return 'schreibt …'; if (isOn(c.pid)) return 'online';
  const p = persona(c.pid), d = p && p.seen && new Date(p.seen); if (!d) return '';
  const day = d.toDateString() === new Date().toDateString() ? 'heute' : new Date(Date.now() - 864e5).toDateString() === d.toDateString() ? 'gestern' : 'am ' + d.toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' });
  return `zuletzt online ${day} um ${hm(+d)}`;
}
function drawHead() {
  const c = chatOf(curChat), e = $('#head'); if (!c || !e) return; drawWach();
  const st = status(c), k = st + title(c) + isOn(c.pid); if (e.dataset.k === k) return; e.dataset.k = k;
  e.replaceChildren(ib('back', 'Zurück', back), h('button', { style: 'display:flex;gap:11px;align-items:center;flex:1;min-width:0', onclick: () => c.type === 'dm' ? editP(persona(c.pid)) : go('group', { id: c.id }) }, cav(c, 42), h('div', { style: 'min-width:0' }, h('div.el', { style: 'font-weight:600;font-size:18px;line-height:1.25' }, title(c)), h('div.sub.el' + (live[c.id] ? '.on' : ''), { style: 'font-size:14px' }, st))), ib('gear', 'Optionen', () => chatMenu(c)));
}
function drawWach() {
  const e = $('#wk'), c = chatOf(curChat); if (!e || !c) return;
  const l = members(c).map(p => [p, schlaefrig(p, c)]).filter(x => x[1]), k = l.map(x => x[0].id + x[1]).join(); if (e.dataset.k === k) return; e.dataset.k = k;
  const n = l.map(x => x[0].name), t = l.length > 1 ? `${n.length > 3 ? n.length + ' Personen' : n.slice(0, -1).join(', ') + ' und ' + n[n.length - 1]} sind müde` : l.length ? `${n[0]} ${l[0][1]}` : '';
  e.replaceChildren(...(l.length ? [h('div.wk', null, h('span', null, t), h('button', { onpointerdown: x => x.preventDefault(), onclick: () => { stick = true; if (c.type === 'dm' || l.length === 1) aufwecken(l[0][0], c); else pick('Wen aufwecken?', [['', 'Alle'], ...l.map(x => [x[0].id, x[0].name])], null, v => { l.filter(x => !v || x[0].id === v).forEach(x => aufwecken(x[0], c)); }); } }, 'Aufwecken'))] : []));
}
function drawReply() {
  const r = $('#rp'), m = replyTo && M(curChat).find(x => x.id === replyTo); if (!r) return;
  r.replaceChildren(...(m ? [h('div.rp', null, quote(m), ib('x', 'Abbrechen', () => { replyTo = null; drawReply(); }))] : []));
}
function mentions(ta, c) {
  const e = $('#men'), m = c.type === 'group' && /(^|\s)@([\p{L}\p{N}]*)$/u.exec(ta.value.slice(0, ta.selectionStart));
  const l = m ? members(c).filter(p => p.name.toLowerCase().startsWith(m[2].toLowerCase())) : [];
  e.replaceChildren(...(l.length ? [h('div.men', null, l.map(p => h('button', { onpointerdown: x => x.preventDefault(), onclick: () => { const a = ta.selectionStart; ta.value = ta.value.slice(0, a - m[2].length) + p.name.split(/\s+/)[0] + ' ' + ta.value.slice(a); draft[c.id] = ta.value; ta.focus(); mentions(ta, c); } }, av(p, 34), p.name)))] : []));
}
const quote = m => h('div.q', null, h('b', null, m.from === 'me' ? 'Du' : who(m.from)), h('span', null, m.del ? 'Nachricht gelöscht' : (m.img ? '📷 ' : '') + (m.text || 'Foto')));
const imgc = {};
const img = k => imgc[k] || (imgc[k] = N.load(k) || '');
function rich(t) { const out = []; let i = 0; for (const m of t.matchAll(/https?:\/\/[^\s<>"]+/g)) { out.push(t.slice(i, m.index), h('a', { href: m[0] }, m[0])); i = m.index + m[0].length; } out.push(t.slice(i)); return out; }
const onlyEmoji = t => /^(\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f){1,9}$/u.test(t || '') && [...t.matchAll(/\p{Extended_Pictographic}/gu)].length <= 3;
function drawMsgs() {
  const c = chatOf(curChat), box = $('#msgs'), sc = $('#scroll'); if (!c || !box) return;
  const all = M(c.id), l = all.slice(-limit), g = c.type === 'group', out = [];
  let day = '', prev = null;
  l.forEach((m, i) => {
    const d = new Date(m.at).toDateString();
    if (d !== day) { day = d; prev = null; out.push(h('div.day', null, d === today() ? 'Heute' : new Date(m.at).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' }))); }
    if (m.from === 'sys') { prev = null; return out.push(h('div.day', null, m.text)); }
    if (m.from === 'err') { prev = null; return out.push(h('div.er', null, m.text, h('br'), h('button', { onclick: () => { msgs[c.id] = all.filter(x => x !== m); save(c.id); addTask({ chat: c.id, pid: m.pid, kind: 'reply', must: true, at: Date.now() + 300 }); drawMsgs(); } }, 'Nochmal versuchen'))); }
    const me = m.from === 'me', p = persona(m.from) || { id: m.from, name: 'Ehemaliges Mitglied' }, nx = l[i + 1], last = !nx || nx.from !== m.from || new Date(nx.at).toDateString() !== d, fst = prev !== m.from; prev = m.from;
    const re = m.re && all.find(x => x.id === m.re), rx = Object.values(m.react || {}), big = !m.img && !re && !m.del && onlyEmoji(m.text);
    const w = h('div.w' + (me ? '.me' : '') + (fst ? '.fst' : '') + (rx.length ? '.rx' : '') + (big ? '.big' : '') + (m.id > shown ? '.new' : ''), null,
      g && !me && (last ? av(p, 30) : h('div.sp')),
      h('div.b', null, g && !me && fst && h('div.nm', { style: `color:${nameCol(p)}` }, p.name), re && quote(re), m.img && !m.del && h('img.ph', { src: img(m.img), alt: 'Foto', onload: () => { if (stick) sc.scrollTop = sc.scrollHeight; } }),
        m.del ? h('span.del', null, 'Nachricht gelöscht') : rich(m.text || ''),
        h('span.meta', null, hm(m.at), me && h('span' + (m.st === 2 ? '.rd' : ''), { style: 'display:flex', role: 'img', 'aria-label': ['gesendet', 'zugestellt', 'gelesen'][m.st || 0] }, ic(m.st ? 'ok2' : 'ok', '0 0 17 11'))),
        rx.length ? h('div.rs', null, [...new Set(rx)].join('') + (rx.length > 1 ? ' ' + rx.length : '')) : null));
    gesture(w, m, c); out.push(w);
  });
  if (live[c.id]) { const p = persona(live[c.id]); out.push(h('div.w.fst', { 'aria-label': 'schreibt' }, g && av(p, 30), h('div.b', { style: 'min-width:0' }, h('div.ty', null, h('i'), h('i'), h('i'))))); }
  box.replaceChildren(...out);
  if (all.length) shown = Math.max(shown, all[all.length - 1].id);
  if (stick) sc.scrollTop = sc.scrollHeight;
}
function nameCol(p) { return `color-mix(in srgb, ${colorOf(p)} ${document.documentElement.dataset.theme === 'dark' ? '55%, #fff' : '85%, #000'})`; }
function gesture(w, m, c) {
  let x, y, dx = 0, t;
  w.oncontextmenu = e => { e.preventDefault(); };
  w.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; dx = 0; clearTimeout(t); t = setTimeout(() => { t = 0; N.haptic(); msgMenu(m, c); }, 430); }, { passive: true });
  w.addEventListener('touchmove', e => { const a = e.touches[0].clientX - x, b = Math.abs(e.touches[0].clientY - y); if (Math.abs(a) > 9 || b > 9) clearTimeout(t); if (a > 14 && b < 40) { dx = Math.min(a, 80); w.style.transform = `translateX(${dx - 14}px)`; } }, { passive: true });
  const end = () => { clearTimeout(t); w.style.transform = ''; if (dx > 58 && !m.del) { N.haptic(); replyTo = m.id; drawReply(); $('.ci textarea').focus(); } dx = 0; };
  w.addEventListener('touchend', end); w.addEventListener('touchcancel', () => { dx = 0; end(); });
}
function msgMenu(m, c) {
  if (m.del) return;
  const mine = (m.react || {}).me;
  sheet(h('div.emo', null, ['👍', '❤️', '😂', '😮', '😢', '🙏'].map(e => h('button' + (mine === e ? '.on' : ''), { onclick: () => { closeSheet(); m.react = Object.assign({}, m.react); if (mine === e) delete m.react.me; else { m.react.me = e; const q = persona(m.from); if (q && mindOn(q)) HIRN.emoji(q, c, e); } save(c.id); drawMsgs(); } }, e))),
    opt('Antworten', () => { replyTo = m.id; drawReply(); $('.ci textarea').focus(); }),
    persona(m.from) && m.text && opt('Stimmt nicht', () => {
      const p = persona(m.from), a = h('textarea.in', { rows: 3, placeholder: 'So ist es richtig: …' });
      sheet(h('h2', null, `Was stimmt da nicht?`), h('p.hint', null, `${p.name} merkt sich die Korrektur dauerhaft.`), a, btn('Merken', () => { const v = a.value.trim(); if (!v) return toast('Schreib kurz, was richtig ist'); KLUG.korrigiere(p, c, m, v); closeSheet(); toast(p.name + ' hat dazugelernt'); })); a.focus();
    }),
    m.text && opt('Kopieren', () => { N.copy(m.text); toast('Kopiert'); }),
    opt(m.from === 'me' ? 'Löschen' : 'Für mich löschen', () => { if (m.from === 'me') { m.del = true; if (m.img) N.del(m.img); delete m.img; m.text = ''; m.react = {}; } else msgs[c.id] = M(c.id).filter(x => x !== m); save(c.id); drawMsgs(); }, true));
}
S.chats.forEach(c => { if (!S.tasks.some(t => t.chat === c.id && t.kind === 'start')) planStart(c); });
S.personas.forEach(p => planNacht(p));
setInterval(() => { S.personas.forEach(gruebeln); save(); }, 10 * MIN);
draw(); loop(); N.ready();
