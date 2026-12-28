import json, glob
erlaubt = "wer geht jetzt vorhaben erlebt kann kann_nicht warum besitz wie gelernt gefahr personen ueber_mich was_ist meinung anderes".split()
d = '/tmp/arbeit/sprache/lernen'
aus = []
for f in sorted(glob.glob(d + '/teile/p?.txt')):
    for z in open(f, encoding='utf-8').read().splitlines():
        t = z.split('|')
        a, text = t[0], t[1]
        was = t[2] if len(t) > 2 and t[2] else None
        aus.append(json.dumps({"text": text, "absicht": a, "was": was}, ensure_ascii=False))
open(d + '/fragen.jsonl', 'w', encoding='utf-8').write('\n'.join(aus) + '\n')
# Prüfung
seen = {}
from collections import Counter
c = Counter()
for i, z in enumerate(open(d + '/fragen.jsonl', encoding='utf-8'), 1):
    o = json.loads(z)
    k = o['text'].lower().strip(' ?!.')
    if set(o) != {'text', 'absicht', 'was'}: print(i, 'felder')
    if o['absicht'] not in erlaubt: print(i, 'absicht', o)
    if not 2 <= len(o['text'].split()) <= 20: print(i, 'laenge', o['text'])
    if k in seen: print(i, 'doppelt', seen[k], o['text'])
    seen[k] = i
    c[o['absicht']] += 1
print(i, dict(c))
