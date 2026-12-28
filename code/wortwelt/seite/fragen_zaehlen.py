import sys,json,base64,collections,random; sys.path[:0]=['/root/heim','/root/heim/welt','/root/seite']
from pathlib import Path
import stube as S
Path('kortex.b64').write_text(base64.b64encode(Path('kortex5.pkl').read_bytes()).decode())
R=lambda *a: json.loads(S.rufe(*a))
R('start',''); e=collections.defaultdict(collections.Counter); bsp=[]
for i in range(60):
    R('szene'); z=S.z
    for _ in range(2): S.schritt()
    for art in ('wo','farbe','name','größe','stimmt','gefühl','tat','fehlt','grund'):
        z.prüfung=True; f=z.denk_frage(art,'ich',None,z.wer)
        if not f: continue
        blick=f['blick'] or ''
        r=R('sage',f['satz']+'?',blick); w=S.worte_aus(r.get('text',''))
        f['fragt']=z.wer; u=z.urteil(f,w) if w else 'still'; e[art][str(u)]+=1
        if str(u)!='richtig' and len(bsp)<400: bsp.append((art,f['satz'],r.get('text'),f['antworten'][0]))
        R('egal')
for k,c in e.items(): print(k,dict(c))
random.Random(1).shuffle(bsp)
for b in [b for b in bsp if b[0] in('wo','gefühl','tat')][:14]: print(b)
