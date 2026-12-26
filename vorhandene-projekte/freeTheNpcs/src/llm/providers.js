// Anbieter für das Sprachmodell. Der Schlüssel liegt nie hier, nur auf dem lokalen Server.
export const fakeProvider = (fn) => ({
  async complete(req) {
    const r = await fn(req);
    return typeof r === 'string' ? { text: r, inputTokens: 0, outputTokens: 0 } : { inputTokens: 0, outputTokens: 0, ...r };
  },
});

// Zeitlimit je Anfrage (länger als die Fristen der Aufrufer, die vorher aufgeben): eine hängende Verbindung blockiert sonst für immer.
const LIMIT = 20000;

export const proxyProvider = (url = '/api/llm') => ({
  async complete({ system, prompt, maxTokens }) {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system, prompt, maxTokens }), signal: AbortSignal.timeout(LIMIT) });
    if (!res.ok) throw new Error(`Sprachmodell: HTTP ${res.status}`);
    const j = await res.json();
    return { text: String(j.text ?? ''), inputTokens: j.inputTokens || 0, outputTokens: j.outputTokens || 0 };
  },
});

// OpenRouter mit kostenlosen Modellen: Der Browser ruft direkt an, der Schlüssel bleibt im Browser des Spielers.
export const OPENROUTER_URL = 'https://openrouter.ai/api/v1';
const PAUSE = 60000; // nach einem erreichten Limit eine Minute lang nicht mehr anfragen

// Liste der kostenlosen Modelle (Kennung endet auf ":free"), ohne Schlüssel abrufbar.
export async function freeModels(fetchFn = fetch) {
  const res = await fetchFn(`${OPENROUTER_URL}/models`, { signal: AbortSignal.timeout(LIMIT) });
  if (!res.ok) throw new Error(`OpenRouter: HTTP ${res.status}`);
  const list = (await res.json()).data ?? [];
  return list.filter((m) => typeof m.id === 'string' && m.id.endsWith(':free')).map((m) => ({ id: m.id, name: String(m.name ?? m.id) })).sort((a, b) => a.name.localeCompare(b.name));
}

export const openRouterProvider = ({ key, model, fetchFn = fetch, now = Date.now }) => {
  let pauseUntil = 0;
  return {
    get paused() { return now() < pauseUntil; },
    async complete({ system, prompt, maxTokens }) {
      if (now() < pauseUntil) throw new Error('Sprachmodell: Limit erreicht, kurze Pause');
      const messages = [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }];
      const res = await fetchFn(`${OPENROUTER_URL}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: Math.min(Number(maxTokens) || 60, 200) }), signal: AbortSignal.timeout(LIMIT),
      });
      if (res.status === 429 || res.status === 402) pauseUntil = now() + PAUSE; // Tageslimit oder Guthaben: Satzbausteine übernehmen
      if (!res.ok) throw new Error(`Sprachmodell: HTTP ${res.status}`);
      const j = await res.json();
      return { text: String(j.choices?.[0]?.message?.content ?? ''), inputTokens: j.usage?.prompt_tokens || 0, outputTokens: j.usage?.completion_tokens || 0 };
    },
  };
};
