// Lässt das unveränderte Stammtisch-Gehirn in der Übungswelt antworten.  node stammtisch_bruecke.js <assets-Ordner> <saat>
// Zeilen herein: {art:"anlass",text,min} | {art:"reaktion",text,min} | {art:"nacht",min}. Heraus: {stil} oder {}.
const fs = require('fs'), path = require('path'), vm = require('vm'), [, , ordner, saat] = process.argv;
let z = (+saat * 2654435761) >>> 0, uhr = Date.UTC(2026, 0, 5, 9);
Math.random = () => { z = (z + 0x6D2B79F5) >>> 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const Echt = Date; global.Date = class extends Echt { constructor(...a) { a.length ? super(...a) : super(uhr); } static now() { return uhr; } };
const ersatz = `const MIN = 60e3, STD = 60 * MIN; const rnd = (a, b) => a + Math.random() * (b - a); const pickOne = a => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const P = { id: 'p1', name: 'Mia', bio: '30, freundlich', style: '', talk: 1, dom: 1 }, C = { id: 'c1', type: 'dm', pid: 'p1', seq: 0 }, L = [];
const S = { personas: [P], chats: [C], tasks: [], me: { name: 'Alex' }, set: { cap: 0 }, conns: [], use: {} };
const M = () => L, persona = id => S.personas.find(p => p.id === id), chatOf = () => C, members = () => [P], meName = () => 'Alex', who = f => f === 'me' ? 'Alex' : 'Mia', ago = () => 'vorhin';
const save = () => {}, ui = () => {}, uid = () => 'x', busy = new Set(), use = () => ({ spont: 0 }), conn = () => null, lastMsg = () => L[L.length - 1], stueckLernen = () => {}, awakeAt = (p, t) => t;`;
const lies = f => fs.readFileSync(path.join(ordner, f), 'utf8').replace(/^'use strict';/, '');
const code = [ersatz, ...['netz.js', 'mind.js', 'klug.js', 'leben.js', 'hirn.js'].map(lies), `
globalThis.nimm = m => { const da = L[L.length - 1];
  if (m.art === 'nacht') { HIRN.schlaf(P); return {}; }
  L.push({ id: L.length, from: 'me', at: Date.now(), text: m.text }); if (L.length > 60) L.shift();
  if (m.art === 'reaktion') { erlebt(P, 'me', m.text, 1); nutzerSchreibt(P, C, da && da.at); HIRN.reaktion(P, C, 'me', m.text); return {}; }
  erlebt(P, 'me', m.text, 1); const an = HIRN.waehle(P, C); const stil = HIRN.AKT[HIRN.H(P).jetzt.a];
  L.push({ id: L.length, from: 'p1', at: Date.now(), text: an }); HIRN.gesendet(P, C, 0); return { stil }; };`].join('\n');
vm.runInThisContext('(()=>{' + code + '})()');
require('readline').createInterface({ input: process.stdin }).on('line', l => { const m = JSON.parse(l); uhr += (m.min || 0) * 60e3; process.stdout.write(JSON.stringify(nimm(m)) + '\n'); });
