import json
from collections import Counter
base='/tmp/arbeit/sprache/teile_b/'
out='/tmp/arbeit/sprache/lernen/aussagen-b.jsonl'
with open(out,'w',encoding='utf-8') as o:
    for i in range(1,6):
        for l in open(base+f't{i}.txt',encoding='utf-8'):
            q,t,a,f,th=l.rstrip('\n').split('~')[0],*l.rstrip('\n').split('~')[1:]
            facts=[]
            for x in filter(None,f.split(';')):
                r,v=x.split('=',1)
                facts.append([r,*v.split('>')])
            if a not in ('aussage','klage','freude') or th=='null': th=None
            o.write(json.dumps({"frage_davor":None if q=='-' else q,"text":t,"art":a,"fakten":facts,"thema":th},ensure_ascii=False)+'\n')
T='arbeit hobby essen musik serie spiel tier wohnort urlaub sport morgen ziel'.split()
A='aussage frage klage freude gruss abschied dank beleidigung ja nein ausweichen'.split()
R='heisst alter wohnt ist mag mag_nicht macht hat hat_nicht will fühlt ist_ein'.split()
err=[];seen=set();rows=[]
for n,l in enumerate(open(out,encoding='utf-8'),1):
    d=json.loads(l);rows.append(d)
    if set(d)!={'frage_davor','text','art','fakten','thema'}: err.append((n,'felder'))
    if d['frage_davor'] not in T+[None] or d['thema'] not in T+[None] or d['art'] not in A: err.append((n,'wert'))
    for f in d['fakten']:
        if f[0] not in R or len(f)!=(3 if f[0]=='ist_ein' else 2): err.append((n,'fakt',f))
    k=d['text'].lower().strip()
    if k in seen: err.append((n,'doppelt'))
    seen.add(k)
    w=len(d['text'].split())
    if not 3<=w<=30: err.append((n,'laenge',w,d['text']))
print(len(rows),err)
print(Counter(d['art'] for d in rows))
print(sum(d['frage_davor'] is None for d in rows)/len(rows))
print(Counter(f[0] for d in rows for f in d['fakten']))
