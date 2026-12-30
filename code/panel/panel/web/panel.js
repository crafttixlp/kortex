'use strict'
// Alles aus dem Spiel kommt nur über textContent oder createTextNode auf die Seite, nie als HTML.
const $ = (id) => document.getElementById(id)
const SVG = 'http://www.w3.org/2000/svg'
function el (name, klasse, ...kinder) {
  const e = document.createElement(name)
  if (klasse) e.className = klasse
  e.append(...kinder.filter((k) => k !== null && k !== undefined && k !== ''))
  return e
}
function svg (name, werte = {}, ...kinder) {
  const e = document.createElementNS(SVG, name)
  for (const [k, v] of Object.entries(werte)) e.setAttribute(k, v)
  e.append(...kinder)
  return e
}
let stand = null; let gewaehlt = null; let einzeln = null; let letzteZeile = 0; let uhr = null; let versatz = 0; let karte = []; let post = { an: false, alle: [] }; let gruppe = 1
const jetzt = () => Date.now() / 1000 + versatz

// --- Anmelden ---
let einrichten = false
async function hole (weg) {
  const a = await fetch(weg, { credentials: 'same-origin' })
  if (a.status === 401) { zeigeTor((await a.json()).status); throw new Error('abgemeldet') }
  if (!a.ok) throw new Error('Antwort ' + a.status)
  return a.json()
}
function schicke (weg, daten) {
  return fetch(weg, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(daten) })
}
function zeigeTor (status) {
  clearTimeout(uhr)
  einrichten = status === 'einrichten'
  $('app').hidden = true
  $('tor').hidden = false
  $('codefeld').hidden = $('nochmalfeld').hidden = !einrichten
  $('tortext').textContent = einrichten
    ? 'Leg jetzt dein Passwort fest. Den Code findest du im Dateimanager des Kortex-Servers: .panel/EINRICHTUNGSCODE.txt'
    : 'Melde dich an, um zuzusehen.'
  $('passwort').autocomplete = einrichten ? 'new-password' : 'current-password'
  $('torknopf').textContent = einrichten ? 'Passwort festlegen' : 'Anmelden'
}
$('torform').addEventListener('submit', async (e) => {
  e.preventDefault()
  const passwort = $('passwort').value
  $('torfehler').textContent = ''
  if (einrichten && passwort !== $('nochmal').value) { $('torfehler').textContent = 'Die beiden Passwörter sind verschieden.'; return }
  $('torknopf').disabled = true
  try {
    const a = await schicke(einrichten ? '/api/einrichten' : '/api/anmelden', { passwort, code: $('code').value })
    if (!a.ok) throw new Error((await a.json()).fehler)
    $('passwort').value = $('nochmal').value = $('code').value = ''
    beginne()
  } catch (f) { $('torfehler').textContent = f instanceof TypeError ? 'Keine Verbindung. Versuch es noch einmal.' : f.message }
  $('torknopf').disabled = false
})
$('abmelden').addEventListener('click', async () => { await schicke('/api/abmelden', {}).catch(() => {}); zeigeTor('anmelden') })

// --- Takt ---
let runde = 0
async function takt () {
  clearTimeout(uhr)
  const g = gruppe
  const von = (weg) => hole(`${weg}${weg.includes('?') ? '&' : '?'}g=${g}`).then((d) => { if (g !== gruppe) throw new Error('gewechselt'); return d })
  if (document.hidden) return               // im Hintergrund nicht weiterfragen
  try {
    if (runde++ % 10 === 0) karte = (await von('/api/karte')).bloecke
    stand = await von('/api/stand')
    versatz = stand.zeit - Date.now() / 1000
    if (gewaehlt && (einzeln?.nr !== gewaehlt || runde % 3 === 1)) einzeln = await von('/api/kortex?nr=' + gewaehlt)
    if (runde % 3 === 1) post = await von('/api/post')
    const nr = gewaehlt
    const zeilen = await von(`/api/protokoll?ab=${letzteZeile}${nr ? '&nr=' + nr : ''}`)
    if (nr === gewaehlt) protokoll(zeilen)
    $('app').hidden = false
    $('tor').hidden = true
    $('alt').hidden = !stand.liest_nach
    $('alt').textContent = 'Das Panel liest noch alte Tagebücher. Rangliste und Mögen stimmen erst, wenn das fertig ist.'
    zeige()
  } catch (f) {
    if (f.message === 'abgemeldet' || f.message === 'gewechselt') return     // beim Wechsel läuft schon ein neuer Takt
    $('alt').hidden = false
    $('alt').textContent = 'Keine Verbindung, die Anzeige ist alt.'
  }
  uhr = setTimeout(takt, 2000)
}
function beginne () { runde = 0; takt() }
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('app').hidden) takt() })

// --- Leben und Hunger wie im Spiel: zehn Zeichen, auch halbe ---
const HERZFORM = 'M1 1h2v1h2V1h2v1h1v2H7v1H6v1H5v1H3V6H2V5H1V4H0V2h1z'
const KEULENFORM = 'M3 0h4v1h1v4H7v1H5v1H4v1H3v1H1V8H0V6h1V5h1V1h1z'
function leiste (wert, form, klasse, name) {
  const voll = wert === null || wert === undefined ? 0 : Math.ceil(Math.round(wert * 200) / 10)       // in halben Zeichen, 0 bis 20
  const s = svg('svg', { class: 'leiste', viewBox: '0 0 90 9', role: 'img', 'aria-label': `${name} ${voll / 2} von 10` })
  for (let i = 0; i < 10; i++) {
    const halb = Math.min(2, Math.max(0, voll - i * 2))
    s.append(svg('path', { class: 'leer', d: form, transform: `translate(${i * 9} 0)` }))
    if (halb === 2) s.append(svg('path', { class: klasse, d: form, transform: `translate(${i * 9} 0)` }))
    if (halb === 1) s.append(svg('svg', { x: i * 9, y: 0, width: 4, height: 9, viewBox: '0 0 4 9' }, svg('path', { class: klasse, d: form })))
  }
  return s
}
const werte = (k) => [leiste(k.ich?.leben, HERZFORM, 'herz', 'Leben'), leiste(k.ich?.hunger, KEULENFORM, 'keule', 'Sättigung')]

// --- Liste ---
const HAENGT = 15       // so oft dieselbe Handlung hintereinander fällt auf
function zustand (k) {
  if (stand.rechner && !k.laeuft) return 'läuft gerade nicht'
  if (!k.im_spiel) return 'nicht im Spiel'
  return null
}
function zeile (k) {
  const weg = zustand(k)
  const b = el('button', 'zeile' + (weg ? ' weg' : ''),
    el('span', 'nummer', String(k.nr)),
    el('span', 'wer', k.name, el('small', '', `${k.holz} Stämme, ${k.tode} ${k.tode === 1 ? 'Tod' : 'Tode'}`)),
    el('span', 'tut', weg || (k.tut ? handlung(k.tut) : 'wartet'),
      !weg && k.gleiche >= HAENGT ? el('span', 'warnung', ` (${k.gleiche}-mal hintereinander)`) : ''),
    el('span', 'werte', ...werte(k)))
  b.addEventListener('click', () => waehle(k.nr))
  return b
}
function waehle (nr) {
  gewaehlt = nr
  einzeln = null
  letzteZeile = 0
  $('protokoll').replaceChildren()
  $('protokolltitel').textContent = nr ? `Protokoll von ${stand.alle.find((k) => k.nr === nr).name}` : 'Protokoll'
  runde = 1
  zeige()
  if (nr) { zentriere(nr); $('einzeln').scrollIntoView({ block: 'nearest' }) }
  takt()
}
// --- Je Server eine Gruppe in ihrer eigenen Welt: immer nur eine zu sehen, denn die Orte haben nichts miteinander zu tun ---
function wechsle (nr) {
  gruppe = nr
  gewaehlt = einzeln = null
  letzteZeile = runde = blick.m = 0
  karte = []; post = { an: false, alle: [] }; mehrPost = false
  briefe.clear()
  $('protokoll').replaceChildren()
  $('protokolltitel').textContent = 'Protokoll'
  takt()
}
function zeigeGruppen () {
  const da = stand.gruppen
  $('gruppen').hidden = da.length < 2
  if ($('gruppen').children.length !== da.length) {
    $('gruppen').replaceChildren(...da.map((g) => { const b = el('button', '', `Server ${g.nr}`, el('small')); b.addEventListener('click', () => wechsle(g.nr)); return b }))
  }
  da.forEach((g, i) => {
    const b = $('gruppen').children[i]
    b.setAttribute('aria-pressed', String(g.nr === gruppe))
    b.lastChild.textContent = `${g.laufen}/${g.alle}`
  })
}
function zeige () {
  zeigeGruppen()
  const da = stand.alle.filter((k) => !zustand(k)).length
  const t = stand.tageszeit
  $('lage').textContent = `${da} von ${stand.alle.length} im Spiel` + (t === null ? '' : `, im Spiel ist ${t < 0.5 ? 'Tag' : t < 0.54 ? 'Abend' : t < 0.96 ? 'Nacht' : 'Morgen'}`)
  $('rechts').hidden = !!gewaehlt
  zeigeRang()
  $('einzeln').hidden = !gewaehlt
  const fokus = [...$('liste').children].indexOf(document.activeElement)
  if (!gewaehlt) { $('liste').replaceChildren(...stand.alle.map(zeile)); if (fokus >= 0) $('liste').children[fokus]?.focus() } else zeigeEinzeln()
  zeigePost()
  const r = stand.rechner
  $('rechner').textContent = r.speicher
    ? `Rechner: Alle Kortexe zusammen brauchen ${stand.cpu.toFixed(1).replace('.', ',')} von ${r.kerne} Kernen. Last insgesamt ${r.last.toFixed(1).replace('.', ',')}. Speicher: ${(r.frei / 1024).toFixed(1).replace('.', ',')} von ${(r.speicher / 1024).toFixed(1).replace('.', ',')} GB frei.`
    : ''
  male()
}

// --- Rangliste ---
let ganzerRang = false
function zeigeRang () {
  const alle = rangliste(stand.alle)
  $('rang').hidden = alle.length < 2
  if (alle.length < 2) return
  $('rangtitel').textContent = alle[0].stufe < 0 ? 'Noch liegt keiner vorne' : `${alle[0].k.name} liegt vorne`
  const fokus = [...$('rangliste').children].findIndex((li) => li.contains(document.activeElement))
  $('rangliste').replaceChildren(...alle.slice(0, ganzerRang ? alle.length : 3).map((r, i) => {
    const b = el('button', '', el('span', 'platz', `${i + 1}.`), el('span', 'wer', r.k.name), el('span', '', r.was), el('span', 'leise', stirbt(r)))
    b.addEventListener('click', () => waehle(r.k.nr))
    return el('li', '', b)
  }))
  if (fokus >= 0) $('rangliste').children[fokus]?.firstChild.focus()
  $('ganzerrang').hidden = alle.length <= 3
  $('ganzerrang').textContent = ganzerRang ? 'Nur die ersten drei' : 'Ganze Rangliste'
  $('ganzerrang').setAttribute('aria-expanded', String(ganzerRang))
}
$('ganzerrang').addEventListener('click', () => { ganzerRang = !ganzerRang; zeigeRang() })

// --- ein Kortex ---
function abschnitt (titel, ...inhalt) { return [el('h3', '', titel), ...inhalt] }
function zeigeEinzeln () {
  const k = stand.alle.find((x) => x.nr === gewaehlt)
  if (!k) { gewaehlt = null; return }
  const kasten = $('einzeln')
  const alterFokus = kasten.contains(document.activeElement)
  const scroll = kasten.querySelector('.tode')?.scrollTop || 0
  const zurueck = el('button', '', 'Alle Kortexe')
  zurueck.addEventListener('click', () => waehle(null))
  const p = k.ich?.pos
  const z = k.zuletzt
  const alt = k.zeit ? `vor ${dauer(jetzt() - k.zeit)}` : 'vor dem Start des Panels'
  const gross = el('div', 'gross')
  const [leben, hunger] = werte(k)
  gross.append(el('div', '', leben, `Leben ${Math.round((k.ich?.leben ?? 0) * 100)} %`), el('div', '', hunger, `Sättigung ${Math.round((k.ich?.hunger ?? 0) * 100)} %`))
  const stufen = el('ul', 'stufen', ...STUFENNAMEN.map(([n, wort]) => el('li', n in k.stufen ? 'da' : '', wort)))
  const dinge = Object.entries(k.inventar).sort((a, b) => b[1] - a[1])
  const nahe = {}
  for (const w of k.wesen) nahe[w.art] = (nahe[w.art] || 0) + 1
  const teile = [
    el('div', 'kopf', el('h2', '', k.name), zurueck),
    gross,
    ...abschnitt('Was er tut', el('p', '', (zustand(k) || (k.tut ? handlung(k.tut) : 'wartet')) + (k.seit ? `, seit ${dauer(jetzt() - k.seit)}` : '')),
      k.gleiche >= HAENGT ? el('p', 'warnung', `Dieselbe Handlung ${k.gleiche}-mal hintereinander.`) : '',
      z ? el('p', 'leise', `Davor: ${handlung(z.ziel ? `${z.tut}:${z.ziel}` : z.tut)}, ${z.ok ? 'geklappt' : 'nicht geklappt'}${!z.ok && z.grund ? ` (${grund(z.grund)})` : ''}.`) : ''),
    ...warumTeil(k),
    ...(einzeln?.nr === k.nr ? [...chatTeil(einzeln), ...leuteTeil(einzeln)] : []),
    ...abschnitt('Wo er ist', el('p', '', p ? `${Math.round(p[0])} / ${Math.round(p[1])} / ${Math.round(p[2])} (x, Höhe, z)` : 'unbekannt', el('span', 'leise', `, Stand ${alt}`)),
      Object.keys(nahe).length ? el('p', 'leise', 'In der Nähe: ' + Object.entries(nahe).map(([a, n]) => (n > 1 ? n + ' × ' : '') + ding(a)).join(', ')) : ''),
    ...abschnitt('Selbst geschafft', stufen, el('p', 'leise', `Platz ${rangliste(stand.alle).findIndex((r) => r.k.nr === k.nr) + 1} von ${stand.alle.length}, ${stirbt(rangliste(stand.alle).find((r) => r.k.nr === k.nr))}. ${k.holz} Stämme gesammelt in ${dauer(k.spielzeit)} Spielzeit`)),
    ...abschnitt('Was er dabei hat', dinge.length ? el('ul', 'dinge', ...dinge.map(([n, a]) => el('li', '', el('b', '', String(a)), ding(n)))) : el('p', 'leise', 'Nichts.'))
  ]
  if (einzeln?.nr === k.nr) {
    teile.push(...abschnitt('Verlauf', verlauf(einzeln)))
    const besiegt = Object.entries(einzeln.besiegt).sort((a, b) => b[1] - a[1])
    if (besiegt.length) teile.push(...abschnitt('Besiegt', el('p', '', besiegt.map(([a, n]) => `${n} × ${ding(a)}`).join(', '))))
    teile.push(...abschnitt(`Tode (${k.tode})`, einzeln.todesliste.length
      ? el('ol', 'tode', ...einzeln.todesliste.map((t) => el('li', '', todesgrund(t), el('span', 'leise', `, ${t.zeit ? new Date(t.zeit * 1000).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'nach ' + dauer(t.spielzeit) + ' Spielzeit'}, dabei: ${handlung(t.dabei)}`))))
      : el('p', 'leise', 'Noch keiner.')))
  }
  // Aufgeklapptes bleibt offen, obwohl alle zwei Sekunden neu gezeichnet wird.
  const listen = (tu) => kasten.querySelectorAll('details').forEach((e) => tu(e, e.firstChild.textContent))
  const fokusListe = kasten.contains(document.activeElement) && document.activeElement.tagName === 'SUMMARY' ? document.activeElement.textContent : null
  offeneListen = new Set(); listen((e, n) => { if (e.open) offeneListen.add(n) })
  kasten.replaceChildren(...teile.filter(Boolean))
  listen((e, n) => { e.open = offeneListen.has(n); if (n === fokusListe) e.firstChild.focus({ preventScroll: true }) })
  if (kasten.querySelector('.tode')) kasten.querySelector('.tode').scrollTop = scroll
  if (alterFokus && !fokusListe) zurueck.focus({ preventScroll: true })
}
// Warum er das tut: sein Wunsch, der Plan dorthin und was er davor wollte.
function warumTeil (k) {
  const g = gedanke(k.warum)
  if (!g.will && !g.antrieb) return []
  const davor = einzeln?.nr === k.nr ? einzeln.wuensche.slice(1) : []
  return abschnitt('Warum er das tut',
    el('p', '', g.will ? `Er ${g.will}.` : `${g.antrieb}.`),
    g.will && g.antrieb ? el('p', 'leise', `Grund: ${g.antrieb}.${g.reiz === null ? '' : ` So sehr reizt es ihn: ${Math.round(g.reiz * 100)} von 100.`}`) : '',
    g.plan.length > 1 ? el('ol', 'plan', ...g.plan.map((s, i) => el('li', i ? '' : 'dran', s, i ? '' : el('span', 'leise', ' (jetzt)')))) : '',
    davor.length ? el('details', '', el('summary', '', 'Was er davor wollte'), el('ul', 'zeilen', ...davor.map((w) => {
      const x = gedanke(w.wunsch)
      return el('li', '', gross(x.will || x.antrieb), el('span', 'leise', w.ok + w.nein > 1 ? `, ${w.ok} von ${w.ok + w.nein} Schritten geklappt` : w.ok ? ', geklappt' : w.nein ? ', nicht geklappt' : ''))
    }))) : '')
}
const wannWar = (x, spielzeit) => x.zeit ? `vor ${dauer(Math.max(0, jetzt() - x.zeit))}` : `vor ${dauer(spielzeit - x.spielzeit)} Spielzeit`
function chatTeil (d) {
  if (!d.gehoert.length) return abschnitt('Was er im Chat verstanden hat', el('p', 'leise', 'Ihm hat noch niemand geschrieben.'))
  const saetze = d.gehoert.map((g) => {
    const [was, tut, folgt] = deutung(g)
    return el('li', '', el('p', 'satz', `${g.wer}: „${g.text}“`, el('small', 'leise', g.um ? ` vor ${dauer(Math.max(0, jetzt() - g.um))}` : '')),
      el('p', '', `Verstanden: ${was} `, el('b', folgt === true ? 'ja' : folgt === false ? 'neinwort' : 'leise', tut)),
      g.sicher ? '' : el('p', 'leise', 'Er war nicht sicher, ob er gemeint war.'),
      g.sagt ? el('p', 'leise', `Er sagte danach: „${g.sagt}“`) : '')
  })
  return abschnitt('Was er im Chat verstanden hat', el('ol', 'zeilen', ...saetze.slice(0, 4)),
    saetze.length > 4 ? el('details', '', el('summary', '', 'Ältere Sätze'), el('ol', 'zeilen', ...saetze.slice(4))) : '')
}
// Von ganz links (mag er gar nicht) bis ganz rechts (mag er sehr)
function waage (mag) {
  const x = 100 + mag * 96
  return svg('svg', { class: 'waage', viewBox: '0 0 200 14', role: 'img', 'aria-label': `${Math.round(mag * 100)} auf einer Skala von −100 bis 100` },
    svg('path', { class: 'skala', d: 'M4 7H196M100 2V12' }), svg('path', { class: mag < 0 ? 'mies' : 'lieb', d: `M100 7H${x}` }), svg('circle', { class: mag < 0 ? 'mies' : 'lieb', cx: x, cy: 7, r: 5 }))
}
const punkte = (m) => String(Math.round(m * 100)).replace('-', '−')
let offeneListen = new Set()
function leuteTeil (d) {
  const spielzeit = stand.alle.find((k) => k.nr === d.nr).spielzeit
  const menschen = d.leute.filter((p) => p.mensch); const andere = d.leute.filter((p) => !p.mensch)
  const teile = menschen.flatMap((p) => abschnitt(`Was er von ${p.wer} hält`,
    el('p', '', `${p.wer} ${gefuehl(p.mag)}`, el('span', 'leise', ` (${punkte(p.mag)}, möglich ist −100 bis 100)`)), waage(p.mag),
    p.wandel.length ? el('p', 'klein', 'So hat sich das geändert:') : '',
    p.wandel.length ? el('ul', 'zeilen', ...p.wandel.slice(0, 4).map((w) => el('li', '', el('b', w.auf > w.von ? 'ja' : 'neinwort', `${w.auf > w.von ? '▲' : '▼'} ${punkte(w.von)} auf ${punkte(w.auf)}`), `: ${anlass(w)}`, el('span', 'leise', `, ${wannWar(w, spielzeit)}`)))) : '',
    p.erlebt.length ? el('details', '', el('summary', '', `Was er mit ${p.wer} erlebt hat`), el('ul', 'zeilen', ...p.erlebt.map((x) => el('li', '', erlebt(x, p.wer), el('span', 'leise', `, ${wannWar(x, spielzeit)}`))))) : ''))
  if (andere.length) teile.push(...abschnitt('Was er von den anderen Kortexen hält', el('ul', 'andere', ...andere.map((p) => el('li', '', el('span', '', p.wer), waage(p.mag), el('span', 'leise', punkte(p.mag)))))))
  if (!d.leute.length) teile.push(...abschnitt('Wen er kennt', el('p', 'leise', 'Er hat noch niemanden näher kennengelernt.')))
  return teile
}
let zeigerBei = null
function verlauf (d) {
  const B = 560; const H = 170; const L = 40; const U = 22; const R = 8; const O = 8
  const punkte = d.verlauf.slice(-240)
  if (punkte.length < 2) return el('p', 'leise', 'Noch zu wenig Daten.')
  const von = punkte[0][0]; const bis = punkte.at(-1)[0]
  const x = (t) => L + (t - von) / (bis - von || 1) * (B - L - R)
  const y = (v) => O + (1 - v) * (H - O - U)
  const linie = (i) => punkte.filter((p) => p[i] !== null).map((p, n) => `${n ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[i]).toFixed(1)}`).join('')
  const s = svg('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', 'aria-label': 'Leben und Sättigung über die Spielzeit' })
  for (const v of [0, 0.5, 1]) {
    s.append(svg('line', { class: 'gitter', x1: L, x2: B - R, y1: y(v), y2: y(v) }))
    s.append(svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, `${v * 100} %`))
  }
  s.append(svg('text', { x: L, y: H - 5 }, dauer(von)), svg('text', { x: B - R, y: H - 5, 'text-anchor': 'end' }, dauer(bis)))
  for (const t of d.todesliste) if (t.spielzeit >= von && t.spielzeit <= bis) s.append(svg('line', { class: 'todstrich', x1: x(t.spielzeit), x2: x(t.spielzeit), y1: O, y2: H - U }))
  s.append(svg('path', { class: 'hungerlinie', d: linie(2) }), svg('path', { class: 'lebenlinie', d: linie(1) }))
  const zeiger = svg('line', { class: 'zeiger', y1: O, y2: H - U, visibility: 'hidden' })
  s.append(zeiger)
  const ablesen = el('p', 'leise'); ablesen.id = 'ablesen'
  const lies = () => {
    if (zeigerBei === null) { zeiger.setAttribute('visibility', 'hidden'); ablesen.textContent = 'Über das Bild fahren oder tippen zeigt die Werte.'; return }
    const p = punkte.reduce((a, b) => Math.abs(b[0] - zeigerBei) < Math.abs(a[0] - zeigerBei) ? b : a)
    zeiger.setAttribute('visibility', 'visible'); zeiger.setAttribute('x1', x(p[0])); zeiger.setAttribute('x2', x(p[0]))
    ablesen.textContent = `Nach ${dauer(p[0])}: Leben ${Math.round(p[1] * 100)} %, Sättigung ${Math.round(p[2] * 100)} %, ${p[3]} Stämme, ${p[4]} Tode`
  }
  s.addEventListener('pointermove', (e) => { const r = s.getBoundingClientRect(); zeigerBei = von + ((e.clientX - r.left) / r.width * B - L) / (B - L - R) * (bis - von); lies() })
  s.addEventListener('pointerleave', () => { zeigerBei = null; lies() })
  lies()
  const probe = (k) => svg('svg', { viewBox: '0 0 22 8' }, svg('path', { class: k, d: 'M0 4H22' }))
  return el('div', 'bild', el('div', 'schluessel', el('span', '', probe('lebenlinie'), 'Leben'), el('span', '', probe('hungerlinie'), 'Sättigung'), el('span', '', probe('todstrich'), 'Tod')), s, ablesen)
}

// --- Post: jeder Brief wird nur neu gebaut, wenn sich etwas daran ändert, sonst verschwindet, was man gerade tippt ---
const briefe = new Map()
let mehrPost = false
async function antworte (m, was, fehler) {
  fehler.textContent = ''
  try {
    const a = await schicke('/api/antwort', { g: gruppe, nr: m.nr, id: m.id, ...was })
    if (a.status === 401) { zeigeTor((await a.json()).status); return false }
    if (!a.ok) throw new Error((await a.json()).fehler)
    const g = gruppe
    const neu = await hole('/api/post?g=' + g)
    if (g !== gruppe) return true
    post = neu
    zeigePost()
    return true
  } catch (f) {
    if (f.message !== 'abgemeldet') fehler.textContent = f instanceof TypeError ? 'Keine Verbindung. Versuch es noch einmal.' : f.message
    return false
  }
}
function brief (m) {
  const fehler = el('span', 'warnung'); fehler.setAttribute('role', 'alert')
  const knopf = (wort, wert) => {
    const b = el('button', '', wort)
    b.setAttribute('aria-pressed', String(m.wert === wert))
    b.addEventListener('click', () => antworte(m, { wert }, fehler))
    return b
  }
  const feld = el('input'); feld.maxLength = 500; feld.setAttribute('aria-label', `Antwort an ${m.name}`); feld.placeholder = `Antwort an ${m.name}`
  const formular = el('form', '', feld, el('button', '', 'Senden')); formular.hidden = true
  formular.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (feld.value.trim() && await antworte(m, { text: feld.value }, fehler)) { feld.value = ''; formular.hidden = true }
  })
  const auf = el('button', '', 'Antworten')
  auf.addEventListener('click', () => { formular.hidden = !formular.hidden; if (!formular.hidden) feld.focus() })
  const wann = el('small', 'leise')
  const li = el('li', '', el('p', 'wer', m.name, wann), el('p', 'brief', m.text), m.antwort ? el('p', 'deine', `Du: ${m.antwort}`) : '',
    el('div', 'antworten', knopf('Gern mehr davon', 1), knopf('Nicht so wichtig', -1), auf, formular, fehler))
  return { li, wann, stand: `${m.t} ${m.wert} ${m.antwort}`, tippt: () => !formular.hidden && feld.value !== '' }
}
function zeigePost () {
  const alle = post.alle.filter((m) => !gewaehlt || m.nr === gewaehlt)
  $('post').hidden = !post.an
  $('posttitel').textContent = gewaehlt ? `Post von ${stand.alle.find((k) => k.nr === gewaehlt)?.name}` : 'Post'
  const da = alle.slice(0, mehrPost ? 100 : 4)
  const neu = da.map((m) => {
    const wer = `${m.nr} ${m.id}`
    let b = briefe.get(wer)
    if (!b || (b.stand !== `${m.t} ${m.wert} ${m.antwort}` && !b.tippt())) briefe.set(wer, b = brief(m))
    b.wann.textContent = `vor ${dauer(Math.max(0, jetzt() - m.t))}`
    return b.li
  })
  if (!neu.length) neu.push(el('li', 'leise', 'Noch keine Nachricht.'))
  const liste = $('briefe')
  if (neu.length !== liste.children.length || neu.some((li, i) => li !== liste.children[i])) {
    const fokus = document.activeElement
    liste.replaceChildren(...neu)
    if (fokus && liste.contains(fokus)) fokus.focus()
  }
  $('mehrpost').hidden = mehrPost || alle.length <= da.length
}
$('mehrpost').addEventListener('click', () => { mehrPost = true; zeigePost() })

// --- Protokoll ---
function protokoll (zeilen) {
  const ol = $('protokoll')
  for (const [nr, zeit, wer, text] of zeilen) {
    if (nr <= letzteZeile) continue
    letzteZeile = nr
    const li = el('li', /: nein\b/.test(text) ? 'nein' : '')
    if (zeit) li.append(el('time', '', new Date(zeit * 1000).toLocaleTimeString('de-AT')))
    li.append((wer && !gewaehlt && !text.startsWith('[') ? stand.alle.find((k) => k.nr === wer)?.name + ': ' : '') + text.trim())
    ol.append(li)
  }
  while (ol.children.length > 400) ol.firstChild.remove()
  if (zeilen.length && $('mitlaufen').checked) ol.scrollTop = ol.scrollHeight
}

// --- Karte: Norden (−z) oben, 1 Block = blick.m Punkte ---
const flaeche = $('karte'); const c = flaeche.getContext('2d')
const blick = { x: 0, z: 0, m: 0 }
const dunkel = matchMedia('(prefers-color-scheme: dark)')
function blockfarbe (n) {
  if (/_log$/.test(n)) return dunkel.matches ? '#5d8a55' : '#7da873'
  if (n === 'water') return dunkel.matches ? '#3f7ba6' : '#7fb4d8'
  if (n === 'lava') return '#e2711d'
  if (/_ore$/.test(n)) return dunkel.matches ? '#8d9aa0' : '#87949a'
  return dunkel.matches ? '#c79a4b' : '#b07d28'
}
function alleZeigen () {
  const p = (stand?.alle || []).filter((k) => k.ich).map((k) => k.ich.pos)
  if (!p.length) return
  const xs = p.map((q) => q[0]); const zs = p.map((q) => q[2])
  const b = Math.max(...xs) - Math.min(...xs) + 24; const h = Math.max(...zs) - Math.min(...zs) + 24
  const oben = 50                          // Platz für die Knöpfe
  blick.x = (Math.max(...xs) + Math.min(...xs)) / 2; blick.z = (Math.max(...zs) + Math.min(...zs)) / 2
  blick.m = Math.min(12, flaeche.clientWidth / b, (flaeche.clientHeight - oben) / h)
  blick.z -= oben / 2 / blick.m
}
function zentriere (nr) { const k = stand.alle.find((x) => x.nr === nr); if (k?.ich) { blick.x = k.ich.pos[0]; blick.z = k.ich.pos[2]; blick.m = Math.max(blick.m, 5) } }
let marken = []
function male () {
  if (!stand || $('app').hidden) return
  const B = flaeche.clientWidth; const H = flaeche.clientHeight; const d = devicePixelRatio || 1
  if (!B) return
  if (flaeche.width !== Math.round(B * d) || flaeche.height !== Math.round(H * d)) { flaeche.width = Math.round(B * d); flaeche.height = Math.round(H * d) }
  if (!blick.m) alleZeigen()
  const farbe = (n) => getComputedStyle(document.documentElement).getPropertyValue(n)
  const f = { tinte: farbe('--tinte'), flaeche: farbe('--flaeche'), linie: farbe('--linie'), leise: farbe('--leise'), herz: farbe('--herz'), blau: farbe('--blau') }
  const m = blick.m || 4
  const X = (x) => B / 2 + (x - blick.x) * m; const Y = (z) => H / 2 + (z - blick.z) * m
  c.setTransform(d, 0, 0, d, 0, 0)
  c.fillStyle = f.flaeche; c.fillRect(0, 0, B, H)
  const g = Math.max(2, m)
  for (const [n, x, z] of karte) { c.fillStyle = blockfarbe(n); c.fillRect(X(x), Y(z), g, g) }
  const schritt = [10, 20, 50, 100, 200, 500, 1000, 5000].find((s) => s * m > 90) || 10000
  c.strokeStyle = f.linie; c.fillStyle = f.leise; c.lineWidth = 1; c.font = '12px system-ui'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'
  c.globalAlpha = 0.6
  for (let x = Math.ceil((blick.x - B / 2 / m) / schritt) * schritt; X(x) < B; x += schritt) { c.beginPath(); c.moveTo(X(x), 0); c.lineTo(X(x), H); c.stroke() }
  for (let z = Math.ceil((blick.z - H / 2 / m) / schritt) * schritt; Y(z) < H; z += schritt) { c.beginPath(); c.moveTo(0, Y(z)); c.lineTo(B, Y(z)); c.stroke() }
  c.globalAlpha = 1
  c.fillText(`Norden oben, ein Kästchen = ${schritt} Blöcke`, 10, H - 10)
  const alle = stand.alle.filter((k) => k.ich)
  for (const k of alle) {
    if (gewaehlt && k.nr !== gewaehlt) continue
    c.strokeStyle = gewaehlt ? f.blau : f.leise; c.globalAlpha = gewaehlt ? 0.9 : 0.35; c.lineWidth = 2; c.beginPath()
    let ab = true
    for (const p of gewaehlt ? k.spur : k.spur.slice(-6)) { if (!p) { ab = true; continue } c[ab ? 'moveTo' : 'lineTo'](X(p[0]), Y(p[1])); ab = false }
    c.stroke(); c.globalAlpha = 1
  }
  const w = gewaehlt && alle.find((k) => k.nr === gewaehlt)
  if (w) {
    for (const x of w.wesen) {
      if (x.art === 'player') continue
      c.fillStyle = x.feind ? f.herz : f.leise; c.beginPath(); c.arc(X(x.pos[0]), Y(x.pos[2]), 4, 0, 7); c.fill()
      if (m >= 5) c.fillText(ding(x.art), X(x.pos[0]) + 7, Y(x.pos[2]) + 4)
    }
  }
  if (einzeln && einzeln.nr === gewaehlt) {
    c.strokeStyle = f.herz; c.lineWidth = 2
    for (const t of einzeln.todesliste) if (t.pos) { const x = X(t.pos[0]); const y = Y(t.pos[2]); c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke() }
  }
  // Stehen mehrere am selben Fleck, rücken die Marken nebeneinander.
  marken = []
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 13px system-ui'
  for (const k of [...alle].sort((a, b) => (b.nr === gewaehlt) - (a.nr === gewaehlt))) {
    let x = X(k.ich.pos[0]); let y = Y(k.ich.pos[2]); let n = 0
    const x0 = x; const y0 = y
    while (marken.some((q) => Math.hypot(q.x - x, q.y - y) < 23) && n < 40) { n++; const a = n * 2.4; const r = 9 * Math.sqrt(n) + 8; x = x0 + Math.cos(a) * r; y = y0 + Math.sin(a) * r }
    marken.push({ x, y, nr: k.nr })
    if (n) { c.strokeStyle = f.tinte; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.stroke() }
    c.fillStyle = k.nr === gewaehlt ? f.blau : zustand(k) ? f.leise : f.tinte
    c.strokeStyle = f.flaeche; c.lineWidth = 2
    c.beginPath(); c.roundRect(x - 11, y - 11, 22, 22, 5); c.fill(); c.stroke()
    c.fillStyle = f.flaeche; c.fillText(String(k.nr), x, y + 1)
  }
}
$('legende').textContent = 'Zahlen sind die Kortexe. Grün: Stämme, blau: Wasser, orange: Lava, grau: Erze, braun: Truhen und Werkbänke. Nur was sie gesehen haben.'
const zoom = (f) => { blick.m = Math.min(40, Math.max(0.2, blick.m * f)); male() }
$('naeher').addEventListener('click', () => zoom(1.5))
$('weiter').addEventListener('click', () => zoom(1 / 1.5))
$('alles').addEventListener('click', () => { alleZeigen(); male() })
flaeche.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY / 500)) }, { passive: false })
flaeche.addEventListener('keydown', (e) => {
  const s = 40 / blick.m
  const w = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]
  if (w) { e.preventDefault(); blick.x += w[0]; blick.z += w[1]; male() } else if (e.key === '+') zoom(1.5); else if (e.key === '-') zoom(1 / 1.5)
})
const finger = new Map(); let bewegt = 0
flaeche.addEventListener('pointerdown', (e) => { if (!finger.size) bewegt = 0; finger.set(e.pointerId, [e.clientX, e.clientY]); flaeche.setPointerCapture(e.pointerId) })
flaeche.addEventListener('pointermove', (e) => {
  const alt = finger.get(e.pointerId)
  if (!alt) return
  const neu = [e.clientX, e.clientY]
  bewegt += Math.hypot(neu[0] - alt[0], neu[1] - alt[1])
  if (finger.size === 2) {
    const andere = [...finger].find(([id]) => id !== e.pointerId)[1]
    const vorher = Math.hypot(alt[0] - andere[0], alt[1] - andere[1])
    if (vorher > 10) blick.m = Math.min(40, Math.max(0.2, blick.m * Math.hypot(neu[0] - andere[0], neu[1] - andere[1]) / vorher))
  }
  blick.x -= (neu[0] - alt[0]) / blick.m / finger.size; blick.z -= (neu[1] - alt[1]) / blick.m / finger.size
  finger.set(e.pointerId, neu)
  male()
})
flaeche.addEventListener('pointerup', (e) => {
  finger.delete(e.pointerId)
  if (bewegt > 8 || finger.size) return
  const r = flaeche.getBoundingClientRect()
  const da = marken.find((q) => Math.hypot(q.x - e.clientX + r.left, q.y - e.clientY + r.top) < 20)
  if (da) waehle(da.nr)
})
flaeche.addEventListener('pointercancel', (e) => finger.delete(e.pointerId))
addEventListener('resize', male)
dunkel.addEventListener('change', male)
beginne()
