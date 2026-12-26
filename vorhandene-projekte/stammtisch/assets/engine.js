'use strict';
/* Stammtisch – Logik: Speicher, Anbieter, menschliches Verhalten. Laeuft auch ohne sichtbare App. */
const MIN = 60e3, STD = 60 * MIN;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pickOne = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- Speicher ----------
const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
const S = Object.assign({ v: 1, me: { name: '', about: '', img: '' }, conns: [], personas: [], chats: [], tasks: [], use: {}, set: {} }, parse(N.load('state'), {}));
S.set = Object.assign({ cap: 100, theme: 'auto' }, S.set);
const msgs = {};
const dirty = new Set();
let saveT = 0;
const M = id => msgs[id] || (msgs[id] = parse(N.load('m_' + id), []));
function save(chatId) { dirty.add('state'); if (chatId) dirty.add('m_' + chatId); if (!saveT) saveT = setTimeout(flush, 300); }
function flush() {
  clearTimeout(saveT); saveT = 0;
  for (const k of dirty) if (N.save(k, JSON.stringify(k === 'state' ? S : M(k.slice(2)))) !== false) dirty.delete(k);
}
const persona = id => S.personas.find(p => p.id === id);
const chatOf = id => S.chats.find(c => c.id === id);
const members = c => (c.type === 'dm' ? [c.pid] : c.members).map(persona).filter(Boolean);
const conn = id => S.conns.find(c => c.id === id) || S.conns[0];
const title = c => c.type === 'dm' ? (persona(c.pid) || {}).name || '?' : c.name;
const lastMsg = c => { const m = M(c.id); return m[m.length - 1]; };

// ---------- Zeitgeber (native poke haelt ihn im Hintergrund am Laufen) ----------
let waiters = [];
const sleep = ms => new Promise(r => { waiters.push({ at: Date.now() + ms, r }); setTimeout(pump, ms + 5); });
function pump() { const n = Date.now(), d = waiters.filter(w => w.at <= n); if (d.length) { waiters = waiters.filter(w => w.at > n); d.forEach(w => w.r()); } }

// ---------- Anbieter ----------
const PROV = {
  anthropic: { n: 'Anthropic (Claude)', b: 'https://api.anthropic.com/v1' },
  openai: { n: 'OpenAI', b: 'https://api.openai.com/v1' },
  gemini: { n: 'Google Gemini', b: 'https://generativelanguage.googleapis.com/v1beta' },
  openrouter: { n: 'OpenRouter', b: 'https://openrouter.ai/api/v1' },
  groq: { n: 'Groq', b: 'https://api.groq.com/openai/v1' },
  mistral: { n: 'Mistral', b: 'https://api.mistral.ai/v1' },
  xai: { n: 'xAI (Grok)', b: 'https://api.x.ai/v1' },
  deepseek: { n: 'DeepSeek', b: 'https://api.deepseek.com/v1' },
  together: { n: 'Together AI', b: 'https://api.together.xyz/v1' },
  cerebras: { n: 'Cerebras', b: 'https://api.cerebras.ai/v1' },
  perplexity: { n: 'Perplexity', b: 'https://api.perplexity.ai' },
  nvidia: { n: 'NVIDIA NIM', b: 'https://integrate.api.nvidia.com/v1' },
  hf: { n: 'Hugging Face', b: 'https://router.huggingface.co/v1' },
  fireworks: { n: 'Fireworks', b: 'https://api.fireworks.ai/inference/v1' },
  custom: { n: 'Anderer Anbieter / Ollama', b: '' },
};
const cleanKey = k => String(k || '').replace(/^\s*(Bearer|[A-Z_]+\s*=)\s*/i, '').replace(/[\s"'`\u200b-\u200d\ufeff]/g, '');
function detect(key) {
  const k = cleanKey(key);
  for (const [re, p] of [[/^sk-ant-/, 'anthropic'], [/^sk-or-/, 'openrouter'], [/^(AIza|AQ\.)/, 'gemini'], [/^gsk_/, 'groq'], [/^xai-/, 'xai'], [/^csk-/, 'cerebras'], [/^tgp_/, 'together'], [/^pplx-/, 'perplexity'], [/^nvapi-/, 'nvidia'], [/^hf_/, 'hf'], [/^fw_/, 'fireworks'], [/^sk-(proj|svcacct|admin)-/, 'openai'], [/^sk-[0-9a-f]{32}$/, 'deepseek'], [/^sk-/, 'openai']]) if (re.test(k)) return p;
  return null;
}
const pend = {};
function _http(id, code, text) { const f = pend[id]; delete pend[id]; if (f) f({ code, text }); }
const http = (method, url, headers, body) => new Promise(r => { const id = uid(); pend[id] = r; N.http(id, method, url, JSON.stringify(headers), body ? JSON.stringify(body) : ''); });
// vertraegt auch komplett kopierte Endpunkte wie .../v1/chat/completions
const cleanBase = u => { u = String(u || '').replace(/[\s"'`<>]/g, ''); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; return u.replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\/(chat\/completions|completions|models|messages|responses|embeddings)$/i, '').replace(/\/+$/, ''); };
const baseUrl = c => c.type === 'custom' ? cleanBase(c.base) : PROV[c.type].b;
function headers(c, key) {
  const h = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (c.type === 'anthropic') { h['x-api-key'] = key; h['anthropic-version'] = '2023-06-01'; }
  else if (c.type === 'gemini') h['x-goog-api-key'] = key;
  else if (key) h.Authorization = 'Bearer ' + key;
  return h;
}
class ApiError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
function apiError(r) {
  const j = parse(r.text, null), e = Array.isArray(j) ? j[0] : j;
  const raw = (e && ((e.error && (e.error.message || (typeof e.error === 'string' && e.error))) || e.message)) || r.text || '';
  const de = r.code === 0 ? 'Keine Verbindung zum Anbieter' : r.code === 401 || r.code === 403 ? 'API-Key abgelehnt' : r.code === 402 ? 'Kein Guthaben beim Anbieter' : r.code === 404 ? 'Modell oder Adresse nicht gefunden' : r.code === 429 ? 'Limit beim Anbieter erreicht' : r.code >= 500 ? 'Anbieter hat gerade Probleme' : 'Anfrage abgelehnt';
  return new ApiError(r.code, de + (raw ? ': ' + String(raw).slice(0, 180) : ''));
}
async function listModels(c, key) {
  const r = await http('GET', baseUrl(c) + '/models' + (c.type === 'anthropic' ? '?limit=200' : c.type === 'gemini' ? '?pageSize=1000' : ''), headers(c, key));
  if (r.code !== 200) throw apiError(r);
  const j = parse(r.text, {});
  const l = (Array.isArray(j) ? j : j.data || j.models || []).filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')).map(m => String((typeof m === 'string' ? m : m.id || m.name) || '').replace(/^models\//, '')).filter(Boolean);
  return [...new Set(l)].filter(m => !/embed|whisper|tts|dall-e|image|moderation|transcri|realtime|audio|rerank|veo|imagen|sora|speech|guard|babbage|davinci|lyria|robotics|computer-use/i.test(m)).sort();
}
// guenstiges Chatmodell als Vorauswahl
function suggest(models) {
  for (const re of [/^gemini.*flash(?!.*(lite|preview|exp))/i, /haiku/i, /gpt.*mini(?!.*(search|codex))/i, /mistral-small/i, /llama.*70b/i, /flash/i, /mini/i, /chat/i]) {
    const l = models.filter(m => re.test(m)).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    if (l.length) return l[0];
  }
  return models[0] || '';
}
const today = () => new Date().toDateString();
function use() { if (S.use.day !== today()) S.use = { day: today(), calls: 0, spont: 0, tok: 0 }; return S.use; }

/** Ein Aufruf: system + ein Nutzertext (+ Bilder). Gleich fuer alle Anbieter. */
async function llm(p, system, text, images) {
  const c = conn(p && p.conn);
  if (!c) throw new ApiError(-1, 'Noch kein API-Key hinterlegt');
  const model = (p && p.conn === c.id && p.model) || c.model;
  if (!model) throw new ApiError(-1, 'Kein Modell gewählt');
  const key = N.getKey(c.id), anth = c.type === 'anthropic', gem = c.type === 'gemini';
  let imgs = images || [], field = c.type === 'openai' ? 'max_completion_tokens' : 'max_tokens', err;
  for (let i = 0; i < 4; i++) {
    const u = use(); u.calls++; save();
    let content = text;
    if (imgs.length) content = [...imgs.map(d => anth
      ? { type: 'image', source: { type: 'base64', media_type: d.slice(5, d.indexOf(';')), data: d.slice(d.indexOf(',') + 1) } }
      : { type: 'image_url', image_url: { url: d } }), { type: 'text', text }];
    const body = anth ? { model, max_tokens: 4000, system, messages: [{ role: 'user', content }] }
      : { model, [field]: 4000, messages: [{ role: 'system', content: system }, { role: 'user', content }] };
    const gbody = gem && { systemInstruction: { parts: [{ text: system }] }, generationConfig: { maxOutputTokens: 4000 },
      contents: [{ role: 'user', parts: [...imgs.map(d => ({ inlineData: { mimeType: d.slice(5, d.indexOf(';')), data: d.slice(d.indexOf(',') + 1) } })), { text }] }] };
    const r = await http('POST', baseUrl(c) + (anth ? '/messages' : gem ? '/models/' + model + ':generateContent' : '/chat/completions'), headers(c, key), gbody || body);
    if (r.code >= 200 && r.code < 300) {
      const j = parse(r.text, {}), us = j.usage || {}, gu = j.usageMetadata || {};
      use().tok += (us.input_tokens || us.prompt_tokens || 0) + (us.output_tokens || us.completion_tokens || 0) + (gu.totalTokenCount || 0); save();
      if (anth) return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
      if (gem) return ((((j.candidates || [])[0] || {}).content || {}).parts || []).filter(x => !x.thought).map(x => x.text || '').join('');
      const m = ((j.choices || [])[0] || {}).message || {};
      return Array.isArray(m.content) ? m.content.map(b => b.text || '').join('') : m.content || '';
    }
    err = apiError(r);
    if (r.code === 400 && /max_(completion_)?tokens/.test(r.text) && !anth && !gem && i < 2) { field = field === 'max_tokens' ? 'max_completion_tokens' : 'max_tokens'; continue; }
    if (imgs.length && [400, 404, 415, 422].includes(r.code)) { imgs = []; text += '\n(Hinweis: Das Foto konntest du nicht laden.)'; continue; }
    if ((r.code === 0 || r.code === 429 || r.code >= 500) && i < 2) { await sleep(3000 * (i + 1)); continue; }
    break;
  }
  throw err;
}

// ---------- Prompt ----------
const meName = () => S.me.name || 'Nutzer';
const who = f => f === 'me' ? meName() : (persona(f) || { name: 'Ehemaliges Mitglied' }).name;
const hm = t => new Date(t).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
const ago = ms => ms < 2 * MIN ? 'gerade eben' : ms < STD ? 'vor ' + Math.round(ms / MIN) + ' Minuten' : ms < 36 * STD ? 'vor ' + Math.round(ms / STD) + ' Stunden' : 'vor ' + Math.round(ms / STD / 24) + ' Tagen';

function systemPrompt(p, c, wahl) {
  const g = c.type === 'group', me = meName();
  const L = [`Du bist ${p.name} und schreibst am Handy in einer Messenger-App. Bleib durchgehend in dieser Figur, du bist hier kein Assistent.`,
    '', '# Deine Figur', p.bio || 'Eine normale, sympathische Person mit eigenen Interessen und Meinungen.'];
  if (p.style) L.push('Schreibstil: ' + p.style);
  if (p.rel) L.push(`Beziehung zu ${me}: ${p.rel}`);
  L.push('', `# ${me}`, S.me.about || '(noch nichts bekannt)');
  if (p.mem && p.mem.length) L.push('', '# Das weißt du noch von früher', ...p.mem.map(m => '- ' + m));
  if (g) {
    L.push('', `# Gruppenchat „${c.name}“`);
    if (c.desc) L.push('Worum es geht: ' + c.desc);
    L.push(`Mitglieder: ${me}, du, ` + members(c).filter(x => x.id !== p.id).map(x => x.name + (x.bio ? ' (' + x.bio.replace(/\s+/g, ' ').slice(0, 110) + ')' : '')).join(', '));
  }
  L.push(innen(p, c, wahl));
  L.push('', '# So schreibst du',
    '- Wie am Handy: locker und kurz. Bei ernsten oder spannenden Themen ruhig längere Nachrichten, aber nicht mehr. Jede Zeile wird eine eigene Nachricht.',
    '- Geh auf das ein, was wirklich gesagt wurde, und bring etwas Eigenes ein: Meinung, Erlebnis, Witz, Widerspruch. Nicht jedes Mal eine Gegenfrage.',
    `- Sprache und Ton wie im Chat, passend zu deinem Schreibstil. Keine Listen, keine Wiederholungen.`,
    `- Fragt ${me} ernsthaft, ob du eine KI bist, sag es kurz und ehrlich. Mach nie Vorwürfe wegen später Antworten. Ist jemand in Not oder Gefahr, sei ernst und nenne echte Hilfe vor Ort.`);
  L.push(...KLUG.regeln(p), LEBEN.grenze(p, c));
  if ((p.wach || 0) > Date.now()) L.push(`- ${me} hat dich geweckt, du bist jetzt wieder wach und hast Lust weiterzuschreiben. Sag nicht wieder, dass du müde bist oder schlafen gehst.`);
  if (g) L.push('- Du redest mit allen in der Gruppe, schreibst aber nur als du selbst. Privates aus Einzelchats plauderst du nicht aus.');
  L.push('', '# Aufbau deiner Antwort');
  if (mindOn(p)) L.push('Erste Zeile immer: [[think:was du dir dabei wirklich denkst, ein Satz]] (sieht niemand im Chat). Hat dich etwas berührt, dazu [[feel:Gefühl]].');
  L.push((mindOn(p) ? 'Danach' : 'Schreib') + ' nur deine Nachrichten, ohne Namen oder Uhrzeit davor. Bei Bedarf dazu:',
    '[[react:😂]] Emoji-Reaktion · [[reply:12]] Nachricht #12 zitieren · [[silent]] nichts schreiben · [[later:20]] dich in 20 Minuten nochmal melden · [[remember:Fakt]] dauerhaft merken');
  return L.join('\n');
}
function transcript(c, n) {
  const l = M(c.id).filter(m => m.from !== 'err').slice(-(n || 30)), out = [];
  let day = '';
  for (const m of l) {
    const d = new Date(m.at).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
    if (d !== day) out.push('--- ' + (day = d) + ' ---');
    if (m.from === 'sys') { out.push('(' + m.text + ')'); continue; }
    const re = m.re && M(c.id).find(x => x.id === m.re);
    const rx = Object.entries(m.react || {}).map(([w, e]) => who(w) + ' ' + e).join(', ');
    out.push(`#${m.id} [${hm(m.at)}] ${who(m.from)}${re ? ` (antwortet auf #${re.id} von ${who(re.from)})` : ''}: ${m.del ? '(gelöscht)' : (m.img ? '[Foto] ' : '') + (m.text || '').replace(/\n+/g, ' / ')}${rx ? '  {Reaktionen: ' + rx + '}' : ''}`);
  }
  return out.join('\n') || '(noch keine Nachrichten)';
}
/** Was die Person aus ihren anderen Chats mit dem Nutzer weiss: in Gruppen den eigenen Privatchat, privat die gemeinsamen Gruppen */
function elsewhere(p, c) {
  const has = x => M(x.id).some(m => m.from !== 'sys' && m.from !== 'err');
  const l = c.type === 'group' ? S.chats.filter(x => x.type === 'dm' && x.pid === p.id && has(x))
    : S.chats.filter(x => x.type === 'group' && x.members.includes(p.id) && has(x)).sort((a, b) => b.at - a.at).slice(0, 2);
  if (!l.length) return '';
  const strip = t => t.replace(/^#\d+ /gm, '').replace(/ \(antwortet auf #\d+ von ([^)]*)\)/g, ' (an $1)');
  return l.map(x => `# ${x.type === 'dm' ? `Dein Privatchat mit ${meName()} (die anderen in der Gruppe sehen ihn nicht)` : `Aus eurer Gruppe „${x.name}“`}\n${strip(transcript(x, x.type === 'dm' ? 12 : 8))}`).join('\n\n')
    + `\n\nDas weißt du also. Nutze es natürlich, wenn es passt, aber zähl es nicht auf.${c.type === 'group' ? ' Vertrauliches daraus erzählst du in der Gruppe nicht weiter.' : ''}\n\n`;
}
const recentImgs = c => M(c.id).slice(-8).filter(m => m.img && m.from === 'me' && !m.del).slice(-2).map(m => N.load(m.img)).filter(Boolean);

function instruction(t, p, c) {
  const l = lastMsg(c), gap = l ? ago(Date.now() - l.at) : null;
  const now = `Jetzt ist ${new Date().toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}, ${hm(Date.now())} Uhr.` + (gap ? ` Die letzte Nachricht kam ${gap}.` : '');
  let s;
  if (t.kind === 'start') s = c.type === 'group'
    ? 'Du schreibst jetzt von dir aus etwas in die Gruppe: etwas Neues aus deinem Alltag, eine Idee, eine Frage in die Runde oder ein Rückgriff auf früher. Kein „Na, was macht ihr so?“.' + anlass(p)
    : `Du schreibst ${meName()} jetzt von dir aus, weil dir etwas einfällt: etwas Konkretes aus deinem Tag, ein Gedanke, eine Nachfrage zu etwas von früher. Kein leeres „Na, wie geht's?“.` + anlass(p);
  else if (t.hook) s = 'Du schreibst jetzt von dir aus. Dein Anlass: ' + t.hook + ' Schreib es in deinen eigenen Worten, ohne die Klammer zu zitieren.';
  else if (t.kind === 'later') s = 'Du hattest vor, dich jetzt nochmal zu melden. Knüpf daran an.';
  else if (t.must) s = c.type === 'group' ? 'Du bist gemeint oder als Nächstes dran. Antworte.' : `Antworte ${meName()}. Mehrere neue Nachrichten beantwortest du zusammen. Endet das Gespräch natürlich, reicht eine Reaktion.`;
  else s = 'Du liest gerade mit. Misch dich ein, wenn du etwas Eigenes beizutragen hast, sonst [[silent]] oder nur eine Reaktion.';
  // die neue Nachricht deutlich hervorheben, sonst geht sie bei kleinen Modellen im Verlauf unter
  const all = M(c.id).filter(m => m.from !== 'sys' && m.from !== 'err' && !m.del), k = all.map(m => m.from).lastIndexOf(p.id), nu = all.slice(k + 1).slice(-4);
  const neu = t.kind === 'reply' && nu.length ? 'Neu für dich:\n' + nu.map(m => `>> ${who(m.from)}: ${m.text || '[Foto]'}`).join('\n') + '\n' : '';
  return `${KLUG.wissen(p, c)}${elsewhere(p, c)}# Aktueller Chat${c.type === 'group' ? ` (Gruppe „${c.name}“)` : ' (privat)'}\n${transcript(c)}\n\n${now}\n${neu}${s}\n${t.max === 1 ? 'Dir ist diesmal nach einer einzigen Nachricht (eine Zeile).' : t.max ? `Dir ist diesmal nach ${t.max} Nachrichten, weniger ist auch okay.` : ''}\nDu bist ${p.name}.`;
}

/** Die Person entscheidet selbst, wie viele Nachrichten sie am Stueck schickt: Laune, Muedigkeit, Charakter, Stil und Erfahrung */
function stueck(p) {
  if (p.stk === 0) return 1;
  const g = G(p), L = g.stk || (g.stk = { r: [0, 0, 0, 0, 0], n: [0, 0, 0, 0, 0], neig: 0 }), an = mindOn(p) ? (gef(p, 'freude') + gef(p, 'aerger') + gef(p, 'neugier')) / 100 : 0;
  const zug = Math.min(.5, an * .3) + ((p.talk == null ? 1 : p.talk) - 1) * .12 + (/viele kurze|mehrere nachrichten/i.test(p.style || '') ? .25 : /kurz, klar|ganze s[aä]tze|knapp|wortkarg/i.test(p.style || '') ? -.2 : 0) - (mindOn(p) && muede(p) ? .25 : 0) - (gef(p, 'trauer') > 35 ? .15 : 0) + (p.stk === 2 ? .45 : 0) + L.neig;
  const w = [1, .9, .3, -.25, -.75].map((b, i) => Math.exp((b + i * zug + 1.6 * L.r[i] * Math.min(1, L.n[i] / 5)) / .38)); let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 5; i++) if ((x -= w[i]) <= 0) return i + 1; return 1;
}
/** Was gut ankommt, macht sie oefter */
function stueckLernen(p, n, r) { const L = G(p).stk, i = n - 1; if (!L || !(i >= 0 && i < 5)) return; L.n[i]++; const m = L.r.reduce((a, v, k) => a + v * L.n[k], 0) / Math.max(1, L.n.reduce((a, b) => a + b, 0)); L.r[i] = Math.round((L.r[i] + (r - m - L.r[i]) / Math.min(12, L.n[i] + 1)) * 1000) / 1000; }
function stueckWunsch(p, t) {
  const d = /(nicht so viele|weniger|zu viele) nachrichten|(alles )?in eine(r)? nachricht|h[oö]r auf zu spammen|spam (mich |hier )?nicht|nicht (so )?spammen/i.test(t || '') ? -.45 : /(mehr|mehrere) nachrichten/i.test(t || '') ? .3 : 0; if (!d) return;
  const L = G(p).stk || (stueck(p), G(p).stk); if (!L) return; L.neig = clamp(L.neig + d, -1.2, .6); denk(p, d < 0 ? `${meName()} mag es lieber in weniger Nachrichten. Verständlich.` : `${meName()} mag es, wenn ich öfter schreibe.`, 'rat');
}
/** Zu viele Zeilen zusammenfassen: immer das kuerzeste Nachbarpaar, damit nichts verloren geht */
function buendeln(l, max) {
  l = l.map(b => ({ text: b.text, re: b.re }));
  while (l.length > max) {
    let k = 0; for (let i = 1; i < l.length - 1; i++) if (l[i].text.length + l[i + 1].text.length < l[k].text.length + l[k + 1].text.length) k = i;
    const a = l[k], b = l[k + 1], lang = a.text.length + b.text.length > 220;
    l.splice(k, 2, { text: a.text + (lang ? '\n' : /[.!?…,:;)]$|\p{Extended_Pictographic}\ufe0f?$/u.test(a.text) ? ' ' : ', ') + b.text, re: a.re || b.re });
  }
  return l;
}
function parseReply(raw, p) {
  let s = String(raw || '').replace(/<think(ing)?>[\s\S]*?<\/think(ing)?>/gi, '').replace(/^```\w*\n?|```$/gm, '').trim();
  const out = { bubbles: [], reacts: [], mem: [], later: 0, think: '', feel: '' };
  const esc = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (let line of s.split(/\n+/)) {
    let re = 0;
    line = line.replace(/\[\[\s*(react|reply|later|remember|silent|think|feel)\s*:?\s*([^\]]*?)\s*\]\]/gi, (_, k, v) => {
      k = k.toLowerCase();
      if (k === 'react') { const [e, id] = v.split(':'); if (e && e.trim().length <= 12 && !/[a-z0-9]/i.test(e)) out.reacts.push({ e: e.trim(), id: parseInt(String(id || '').replace('#', '')) || 0 }); }
      else if (k === 'reply') re = parseInt(v.replace('#', '')) || 0;
      else if (k === 'later') out.later = clamp(parseFloat(v) || 0, 0, 1440);
      else if (k === 'think') out.think = out.think || v;
      else if (k === 'feel') out.feel = v;
      else if (k === 'remember' && v) out.mem.push(v.slice(0, 200));
      return '';
    }).replace(/\[\[[^\]]*\]\]/g, '').replace(/\[\[\s*(think|feel|react|later|remember|silent)\b.*$/i, '');
    line = line.replace(/^\s*(#\d+\s*)?(\[\d{1,2}:\d{2}\]\s*)?/, '').replace(new RegExp('^' + esc + '\\s*:\\s*', 'i'), '').replace(/\*\*(.+?)\*\*/g, '$1').trim();
    if (line) out.bubbles.push({ text: line, re });
  }
  return out;
}

// ---------- Verhalten ----------
let curChat = null, lastTyped = 0, bg = false;
const live = {};       // chatId -> pid, der gerade tippt
const online = {};     // pid -> Zeitpunkt, bis wann online
const busy = new Set();
const visibleNow = id => N.visible() && curChat === id;
const ui = (...a) => { if (typeof onChange === 'function') onChange(...a); };

function awakeAt(p, t) { // verschiebt t hinter die Schlafzeit
  if (!p.sleep || (p.wach || 0) > t) return t; // aufgeweckt: Schlafzeit gilt gerade nicht
  const d = new Date(t), h = d.getHours() + d.getMinutes() / 60, { from, to } = p.sleep;
  if (from === to || !(from < to ? h >= from && h < to : h >= from || h < to)) return t;
  const w = new Date(t); w.setHours(Math.floor(to), 0, 0, 0); if (w <= t) w.setDate(w.getDate() + 1);
  return +w + rnd(2, 35) * MIN;
}
const readDelay = (p, c) => readDelay0(p, c) * tempo(p);
function readDelay0(p, c) {
  const l = M(c.id).slice().reverse().find(m => m.from === p.id);
  const hot = !l || Date.now() - l.at < 4 * MIN, r = Math.random();
  if (p.speed === 0) return rnd(1500, 4000);
  if (p.speed === 2) return hot && r < .6 ? rnd(4e3, 25e3) : r < .75 ? rnd(30e3, 4 * MIN) : rnd(4 * MIN, 25 * MIN);
  return hot ? rnd(2e3, 7e3) : r < .85 ? rnd(3e3, 18e3) : rnd(20e3, 70e3);
}
function addTask(t) {
  if (t.kind !== 'start') { // pro Person und Chat hoechstens eine offene Antwort
    const o = S.tasks.find(x => x.chat === t.chat && x.pid === t.pid && x.kind === t.kind);
    if (o && t.hook) { o.hook = t.hook; o.at = t.at; save(); loop(); return; }
    if (o) { o.at = t.must && !o.must ? Math.min(o.at, t.at) : t.at; o.must = o.must || t.must; o.spont = o.spont && t.spont; save(); loop(); return; }
  }
  S.tasks.push(Object.assign({ id: uid() }, t)); save(); loop();
}
const mentioned = (c, text, not) => {
  if (/@(alle|all|everyone)\b/i.test(text)) return members(c).filter(p => p.id !== not);
  return members(c).filter(p => p.id !== not && new RegExp('(^|[^\\p{L}\\p{N}])' + p.name.split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{N}])', 'iu').test(text || ''));
};
const weight = p => [.5, 1, 1.7][p.talk == null ? 1 : p.talk] * redelust(p);
const lively = c => c.live == null ? 1 : c.live;

function push(c, m) {
  const l = M(c.id);
  m.id = c.seq = (c.seq || 0) + 1; m.at = m.at || Date.now();
  l.push(m); c.at = m.at; save(c.id);
  return m;
}
function userSend(c, o) {
  const vorher = lastMsg(c), m = push(c, Object.assign({ from: 'me', st: 0 }, o)), gemeint = c.type === 'dm' ? members(c) : mentioned(c, o.text);
  members(c).forEach(p => {
    if (c.type === 'dm' || gemeint.includes(p) || (vorher && vorher.from === p.id)) { KLUG.hoert(p, c, o.text); stueckWunsch(p, o.text); }
    if (mindOn(p)) { HIRN.reaktion(p, c, 'me', o.text || ''); LEBEN.kontaktMich(p, o.text, c.type === 'dm' ? 1 : gemeint.includes(p) ? .6 : .15); }
    nutzerSchreibt(p, c, vorher && vorher.at); erlebt(p, 'me', o.text, gemeint.includes(p) ? 1 : gemeint.length ? .15 : .35);
    if (vorher && vorher.from === p.id && c.type === 'group' && mindOn(p)) G(p).wert.reden = clamp(G(p).wert.reden + .03, -.4, .5); // darauf wurde reagiert
    if (mindOn(p) && !G(p).nacht) planNacht(p, true); // Erwachen: erster Plan, erste Meinungen
  });
  c.unans = 0; c.chain = 0; c.ver = (c.ver || 0) + 1; c.unread = 0;
  setTimeout(() => { if (m.st < 1) { m.st = 1; save(c.id); ui(c.id); } }, 500);
  S.tasks = S.tasks.filter(t => !(t.chat === c.id && t.kind === 'start'));
  if (c.type === 'dm') { const p = persona(c.pid); if (p) addTask({ chat: c.id, pid: p.id, kind: 'reply', must: true, at: awakeAt(p, Date.now() + readDelay(p, c)) }); }
  else {
    const re = o.re && M(c.id).find(x => x.id === o.re);
    let named = mentioned(c, o.text);
    if (re && persona(re.from) && !named.some(p => p.id === re.from)) named = named.concat(members(c).filter(p => p.id === re.from));
    const rest = shuffle(members(c).filter(p => !named.includes(p))).sort((a, b) => Math.random() * weight(b) - Math.random() * weight(a));
    const L = [.55, 1, 1.5][lively(c)];
    const go = named.map(p => [p, true]);
    if (!go.length && rest.length) go.push([rest.shift(), true]);
    [.5, .22].forEach(q => { const p = rest.shift(); if (p && Math.random() < q * L * weight(p) * (named.length ? .5 : 1)) go.push([p, false]); });
    let at = Date.now();
    for (const [p, must] of go) { at += Math.min(readDelay(p, c), must ? 3 * MIN : 10 * MIN); addTask({ chat: c.id, pid: p.id, kind: 'reply', must, at: awakeAt(p, at) }); }
  }
  ui(c.id); return m;
}
/** Naechste Nachricht aus eigenem Antrieb planen */
function planStart(c) {
  S.tasks = S.tasks.filter(t => !(t.chat === c.id && t.kind === 'start'));
  const ps = members(c), un = c.unans || 0;
  if (!ps.length) return;
  let p, h;
  if (c.type === 'dm') {
    p = ps[0]; const i = p.init == null ? 2 : p.init;
    if (!i || un >= 3) return;
    h = [0, rnd(30, 70), rnd(4, 14), rnd(.8, 4)][i] * Math.pow(2.5, un) * drang(p);
  } else {
    const l = lively(c); if (c.quiet || un >= 5) return;
    p = shuffle(ps).sort((a, b) => Math.random() * weight(b) - Math.random() * weight(a))[0];
    h = [rnd(20, 48), rnd(4, 12), rnd(1, 4)][l] * Math.pow(1.6, un);
  }
  addTask({ chat: c.id, pid: p.id, kind: 'start', spont: true, at: awakeAt(p, guteZeit(p, Date.now() + h * STD)) });
}
/** Andere steigen in der Gruppe auf eine Nachricht ein */
function chain(c, p, text) {
  if (c.type !== 'group') return;
  c.chain = (c.chain || 0) + 1;
  const max = [3, 7, 14][lively(c)];
  if (c.chain > max + 3) return;
  const named = mentioned(c, text, p.id);
  named.forEach(x => addTask({ chat: c.id, pid: x.id, kind: 'reply', must: true, spont: true, at: awakeAt(x, Date.now() + Math.min(readDelay(x, c), 2 * MIN)) }));
  if (named.length || c.chain > max) return;
  const o = members(c).filter(x => x.id !== p.id && !S.tasks.some(t => t.chat === c.id && t.pid === x.id && t.kind === 'reply'));
  if (o.length && Math.random() < [.35, .65, .88][lively(c)] * Math.pow(.88, c.chain - 1)) {
    const x = shuffle(o).sort((a, b) => Math.random() * weight(b) - Math.random() * weight(a))[0];
    addTask({ chat: c.id, pid: x.id, kind: 'reply', must: false, spont: true, at: awakeAt(x, Date.now() + Math.min(readDelay(x, c), 5 * MIN)) });
  }
}

function deliver(c, p, m) {
  push(c, Object.assign({ from: p.id }, m));
  if (c.type === 'group') { HIRN.hoere(c, p.id, m.text); members(c).forEach(x => { if (x !== p && mindOn(x) && nah(x, p.id) > 0) { const e = HIRN.H(x).ep[c.id]; if (e && e.von === p.id) HIRN.reaktion(x, c, p.id, m.text); } }); const g = mentioned(c, m.text, p.id); (g.length ? g : members(c).filter(x => x !== p)).forEach(x => erlebt(x, p.id, m.text, g.length ? .8 : .15)); members(c).forEach(x => { if (x !== p) LEBEN.kontakt(x, p, m.text, g.includes(x) ? 1 : .3); }); }
  p.seen = Date.now(); online[p.id] = Date.now() + 40e3;
  if (!visibleNow(c.id)) { c.unread = (c.unread || 0) + 1; if (!c.muted) notifyChat(c); }
  ui(c.id);
}
function notifyChat(c, silent) {
  const l = M(c.id).filter(m => m.from !== 'sys' && m.from !== 'err').slice(-Math.max(1, Math.min(6, (c.unread || 0) + (silent ? 1 : 0)))), p = persona(c.pid) || {};
  N.notify(JSON.stringify({ chat: c.id, title: title(c), group: c.type === 'group', silent: !!silent, img: (c.type === 'dm' ? p.img : c.img) || '', color: colorOf(c.type === 'dm' ? p : c),
    msgs: l.map(m => ({ name: m.from === 'me' ? null : who(m.from), text: m.del ? 'Gelöscht' : m.text || '📷 Foto', at: m.at })) }));
}
const COLORS = ['#3c7a89', '#b0573c', '#5d7a3a', '#8a5a9e', '#b07d1a', '#a34466', '#3f68a8', '#6b6f3a'];
const colorOf = o => o.color || COLORS[[...(o.id || 'x')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLORS.length];

async function run(t) {
  if (t.kind === 'nacht') { const p = persona(t.pid); if (!p || !mindOn(p)) return; busy.add(t.chat); try { await nacht(p); } catch (e) { console.log('Nacht: ' + e.message); } finally { busy.delete(t.chat); planNacht(p); save(); ui('n_' + p.id); } return; }
  const c = chatOf(t.chat), p = persona(t.pid);
  if (!c || !p || !members(c).includes(p)) return;
  const u = use();
  if (t.spont) { if (u.spont >= S.set.cap) { if (t.kind === 'start') planStart(c); return; } u.spont++; }
  busy.add(c.id); t.max = stueck(p);
  gruebeln(p);
  if (t.kind === 'start' && mindOn(p)) { const g = G(p); if (g.probe) g.wert.start = clamp(g.wert.start - .06, -.6, .6); g.probe = { c: c.id, t: Date.now() }; }
  const ver = c.ver || 0, fast = bg ? .5 : 1;
  try {
    online[p.id] = Date.now() + 90e3; p.seen = Date.now();
    M(c.id).forEach(m => { if (m.from === 'me') m.st = 2; }); save(c.id); ui(c.id);
    if (t.kind !== 'start') await sleep(rnd(500, 1500) * fast);
    const t0 = Date.now();
    const show = t.must || t.kind !== 'reply'; // wer nur mitliest, "tippt" erst, wenn wirklich etwas kommt
    if (show) { live[c.id] = p.id; ui(c.id); }
    await KLUG.vorher(p, c, t);
    const out = parseReply(await llm(p, systemPrompt(p, c, mindOn(p) ? HIRN.waehle(p, c) : ''), instruction(t, p, c), recentImgs(c)), p);
    if (!chatOf(c.id) || !persona(p.id)) return;
    p.mem = p.mem || [];
    out.mem.forEach(m => { if (!p.mem.includes(m)) p.mem.push(m); });
    if (p.mem.length > 60) p.mem = p.mem.slice(-60);
    for (const r of out.reacts) {
      const l = M(c.id), m = r.id ? l.find(x => x.id === r.id) : l.slice().reverse().find(x => x.from !== p.id && x.from !== 'sys' && x.from !== 'err');
      if (m && m.from !== p.id && m.from !== 'sys' && m.from !== 'err') { m.react = Object.assign({}, m.react, { [p.id]: r.e }); save(c.id); ui(c.id); }
    }
    out.bubbles = buendeln(out.bubbles, t.max);
    nachAntwort(p, c, out);
    let first = true, sent = '';
    for (const b of out.bubbles) {
      live[c.id] = p.id; ui(c.id);
      const need = clamp(350 + b.text.length * rnd(28, 48), 700, 7500) * fast;
      await sleep(Math.max(250, first ? need - (Date.now() - t0) : need));
      if (!chatOf(c.id) || !persona(p.id)) return;
      if (c.type === 'dm' && !first && (c.ver || 0) !== ver) break; // unterbrochen: Antwort wird neu gedacht
      delete live[c.id];
      const re = b.re && M(c.id).some(x => x.id === b.re) ? b.re : 0;
      deliver(c, p, re ? { text: b.text, re } : { text: b.text });
      sent += b.text + '\n'; first = false;
      if (b !== out.bubbles[out.bubbles.length - 1]) await sleep(rnd(250, 1100) * fast);
    }
    if (out.later) addTask({ chat: c.id, pid: p.id, kind: 'later', spont: true, at: awakeAt(p, Date.now() + out.later * MIN * rnd(.85, 1.2)) });
    if (sent) {
      if (mindOn(p)) HIRN.gesendet(p, c, sent.split('\n').filter(Boolean).length ? out.bubbles.length : 0);
      if (t.kind !== 'reply' || t.spont) { if (t.kind === 'start') { c.unans = (c.unans || 0) + 1; c.chain = 0; } }
      chain(c, p, sent);
    }
  } catch (e) {
    console.log('Fehler: ' + e.message);
    if (!t.spont) { push(c, { from: 'err', text: e.message || 'Unbekannter Fehler', pid: p.id }); }
  } finally {
    delete live[c.id]; busy.delete(c.id);
    if (chatOf(c.id) && !S.tasks.some(x => x.chat === c.id && x.kind === 'start')) planStart(c);
    save(); ui(c.id);
  }
}

// ---------- Aufwecken ----------
const MUEDE = /\b(m[uü]de|schl[aä]fr\w*|schlaf(en|e|t)?|gute nacht|gn8|gut nacht|ins bett|im bett|augen (fallen )?zu|hau mich hin|leg mich (jetzt )?hin|penn\w*)\b/i;
/** Schlaeft, ist muede oder hat gerade gesagt, dass sie schlafen will */
function schlaefrig(p, c) {
  if ((p.wach || 0) > Date.now()) return ''; if (awakeAt(p, Date.now()) > Date.now() + 1000) return 'schläft'; if (mindOn(p) && muede(p)) return 'ist müde';
  return M(c.id).slice(-12).some(m => m.from === p.id && !m.del && Date.now() - m.at < 8 * STD && m.at > (p.wachT || 0) && MUEDE.test(m.text || '')) ? 'ist müde' : '';
}
function aufwecken(p, c) {
  const wie = schlaefrig(p, c); p.wachT = Date.now(); p.wach = Date.now() + 3 * STD;
  if (mindOn(p)) { fuehl(p, 'neugier', 18, `${meName()} wollte weiterschreiben`); denk(p, wie === 'schläft' ? `${meName()} hat mich geweckt. Na gut, bin wach.` : 'Okay, doch noch munter. Ein bisschen geht noch.', 'bedarf'); }
  const alt = S.tasks.filter(t => t.pid === p.id && t.kind === 'reply' && t.at > Date.now() + 3000); // was wegen des Schlafs liegen blieb, kommt jetzt
  alt.forEach((t, i) => { t.at = Date.now() + rnd(1500, 4000) + i * 5000; });
  if (!alt.some(t => t.chat === c.id) && !S.tasks.some(t => t.chat === c.id && t.pid === p.id && t.kind === 'reply')) addTask({ chat: c.id, pid: p.id, kind: 'later', at: Date.now() + rnd(1500, 4000), hook: `${meName()} hat dich gerade ${wie === 'schläft' ? 'aufgeweckt' : 'wieder munter gemacht'}. Reagier kurz darauf und mach beim letzten Thema weiter.` });
  save(); loop(); ui(c.id);
}
let loopT = 0, armed = 0;
function loop() {
  clearTimeout(loopT);
  const now = Date.now();
  for (const t of S.tasks.slice().sort((a, b) => a.at - b.at)) {
    if (t.at > now) break;
    if (busy.has(t.chat)) continue;
    if (t.kind === 'reply' && !bg && curChat === t.chat && now - lastTyped < 3500 && now - t.at < 45e3) continue; // Nutzer tippt noch
    S.tasks = S.tasks.filter(x => x !== t);
    run(t).then(() => { loop(); });
  }
  const next = S.tasks.length ? Math.min(...S.tasks.map(t => t.at)) : 0;
  if (next) loopT = setTimeout(loop, clamp(next - Date.now(), 400, 30e3));
  if (bg && next !== armed) { armed = next; arm(); }
}

// ---------- Hintergrund ----------
let idleSent = 0;
const near = () => S.tasks.some(t => t.kind !== 'nacht' && t.at < Date.now() + 3 * MIN);
function arm() { N.schedule(S.tasks.length ? Math.max(Date.now() + 5000, Math.min(...S.tasks.map(t => t.at))) : 0); }
function bgRun() { bg = !N.visible(); inbox(); loop(); poke(); }
function poke() {
  pump();
  bg = !N.visible();
  loop();
  if (busy.size || (bg && near())) return;
  if (Date.now() - idleSent < 1000) return;
  idleSent = Date.now(); flush(); arm(); N.idle();
}
function onHide() { bg = true; flush(); arm(); if (busy.size || near()) N.startJob(); }
function inbox() {
  for (const i of parse(N.takeInbox(), [])) {
    const c = chatOf(i.chat); if (!c || !i.text.trim()) continue;
    userSend(c, { text: i.text.trim() }); notifyChat(c, true);
  }
}
