// Bild des Gehirns im Inspektor (Canvas, ohne Bibliothek): verborgene Einheiten als Punkte (Größe nach Nutzung, neue hervorgehoben),
// ihre stärksten Verbindungen zu den Handlungen, eigene Begriffe als beschriftete Gruppen an den Einheiten, die sie tragen,
// und oben der Inhalt des Arbeitsraums. Liest nur.
import { lies, einheiten } from '../core/gehirn/netz.js';
import { AKT_NOM, AKT } from '../core/gehirn/erleben.js';
import { name, proto } from '../core/gehirn/begriffe.js';

const WS = { person: 'Person', gefuehl: 'Gefühl', bedarf: 'Bedarf', staunen: 'Staunen', tun: 'Tun', gedanke: 'Gedanke', ort: 'Ort' };
const farbe = (k, f) => getComputedStyle(document.documentElement).getPropertyValue(k).trim() || f;
const kurz = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function zeichneGehirn(cv, n) {
  const g = n?.gehirn, ctx = cv?.getContext('2d'); if (!ctx) return;
  const W = cv.width, H = cv.height, fg = farbe('--fg', '#e7e3da'), muted = farbe('--muted', '#9aa0ad'), acc = farbe('--accent', '#f2b45c'), good = farbe('--good', '#7cc489'), bad = farbe('--bad', '#e46f5e'), line = farbe('--line', '#323846');
  ctx.clearRect(0, 0, W, H);
  ctx.font = '10px system-ui, sans-serif'; ctx.textBaseline = 'middle';
  if (!g) { ctx.fillStyle = muted; ctx.fillText('Noch kein Gehirn.', 8, H / 2); return; }
  const net = g.net, J = einheiten(net), yU = 62, yA = H - 14, yC = 38;
  const ux = (j) => 14 + (j + 0.5) * ((W - 28) / Math.max(1, J)), ax = (a) => 14 + (a + 0.5) * ((W - 28) / AKT.length);
  // Arbeitsraum (oben): was gerade Aufmerksamkeit hat
  ctx.fillStyle = muted; ctx.fillText('Arbeitsraum:', 6, 9);
  let x = 70; for (const w of g.ws ?? []) { const t = `${WS[w.a] ?? w.a} ${w.k ?? ''}`.trim(); ctx.fillStyle = acc; ctx.fillText(kurz(t, 18), x, 9); x += ctx.measureText(kurz(t, 18)).width + 10; if (x > W - 30) break; }
  // Verbindungen Einheit → Handlung (nur die stärksten)
  const kanten = [];
  for (let a = 0; a < AKT.length; a++) { const row = lies(net, 'w2', a) ?? []; for (let j = 0; j < J; j++) kanten.push({ a, j, w: row[j] ?? 0 }); }
  kanten.sort((p, q) => Math.abs(q.w) - Math.abs(p.w));
  for (const k of kanten.slice(0, 14)) {
    if (Math.abs(k.w) < 30) break;
    ctx.strokeStyle = k.w > 0 ? good : bad; ctx.globalAlpha = Math.min(0.9, 0.2 + Math.abs(k.w) / 1500); ctx.lineWidth = 1 + Math.min(2, Math.abs(k.w) / 800);
    ctx.beginPath(); ctx.moveTo(ux(k.j), yU); ctx.lineTo(ax(k.a), yA - 8); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
  // Begriffe: Gruppen über den Einheiten, die ihr Prototyp am stärksten anspricht
  for (const c of g.beg ?? []) {
    const p = proto(c); let s = 0, m = 0;
    for (let j = 0; j < J; j++) { const v = Math.abs(p[j] ?? 0); s += v * ux(j); m += v; }
    const cx = m ? s / m : W / 2, nm = name(g, c) ?? `Begriff ${c.id}`;
    ctx.strokeStyle = line; ctx.beginPath(); ctx.ellipse(cx, yC, 20 + Math.min(20, c.n / 15), 9, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = c.v >= 0 ? good : bad; ctx.textAlign = 'center'; ctx.fillText(kurz(nm, 22), cx, yC); ctx.textAlign = 'left';
  }
  // Einheiten: Größe nach Nutzung, neue (die letzten drei Nächte) hervorgehoben
  for (let j = 0; j < J; j++) {
    const r = 2.5 + Math.min(6, (net.nutz[j] ?? 0) / (net.nv === 2 ? 1200 : 12)), neu = (net.neu?.[j] ?? 0) > 0;
    ctx.fillStyle = neu ? acc : fg; ctx.beginPath(); ctx.arc(ux(j), yU, r, 0, Math.PI * 2); ctx.fill();
    if (neu) { ctx.strokeStyle = acc; ctx.beginPath(); ctx.arc(ux(j), yU, r + 3, 0, Math.PI * 2); ctx.stroke(); }
  }
  // Handlungen unten
  ctx.textAlign = 'center'; ctx.fillStyle = muted;
  for (let a = 0; a < AKT.length; a++) ctx.fillText(kurz(AKT_NOM[AKT[a]], 9), ax(a), yA);
  ctx.textAlign = 'left';
}
