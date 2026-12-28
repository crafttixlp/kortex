import sys,json,random,tempfile,pickle
wurzel,modus=sys.argv[1:3]; sys.path[:0]=[wurzel,wurzel+"/pruefen"]
Q=[json.loads(z) for z in open("/tmp/arbeit/g/fragen.jsonl")]; random.Random(83000).shuffle(Q); Q=Q[120:240]
from kortex import Umgang; from chat import stile
from sprechen.plaudern import Plauderer
from collections import Counter
out=[]
def eins(g,t):
    kw={"gehirn":g} if modus=="neu" else {}
    p=Plauderer(Umgang(stile.hallo()),**kw); p.nachricht("Le","ich heiße Le"); return p.nachricht("Le",t)
if modus=="alt":
    json.dump([eins(None,q["text"]) for q in Q],open("/tmp/arbeit/g/k_alt.json","w"),ensure_ascii=False); sys.exit()
from kortex import Gehirn; from uebungswelt import Welt
LANG=[30,80,150,250,400,600,800,1000,1200,1500,1800,2200]
A,T=[],[]
for i in range(12):
    w=Welt(83012+i,unscharf=i%2); g=Gehirn(w.hallo(),[("besiegt:ender_dragon",1)],83012+i,tagebuch=tempfile.mkdtemp()+"/a.db"); g.tagebuch.db.execute("PRAGMA synchronous=OFF"); g.wahrnehmen(w.wahrnehmung())
    ok,nein=Counter(),Counter()
    for _ in range(LANG[i]):
        k,v,a=g.entscheide(); e,x=w.handle(v,next(iter(a.values()),None)); g.erlebe(k,e,w.wahrnehmung(),x)
    ein=[json.loads(json.dumps(e,ensure_ascii=False,default=str)) for e in g.tagebuch.alle()]
    for e in ein:
        if "handlung" in e: (ok if e["ergebnis"]["ok"] else nein)[e["handlung"]]+=1
    auff,erst,seen,kurz=[],[],set(),[]
    for j,e in enumerate(ein):
        if "handlung" not in e: kurz.append(json.dumps(e,ensure_ascii=False)[:200]); continue
        v0,n0=e["vor"],e["nach"]; iv,inn=v0["inventar"],n0["inventar"]
        d={k:inn.get(k,0)-iv.get(k,0) for k in {*iv,*inn} if inn.get(k,0)!=iv.get(k,0)}
        ev=[str(x)[:90] for x in e.get("ereignisse",[])]
        z=f"{j}: {e['handlung']} {'ok' if e['ergebnis']['ok'] else 'misslungen '+str(e['ergebnis'].get('grund'))} | leben {v0['ich']['leben']}->{n0['ich']['leben']} | inventar {d} | {ev} | grund {e.get('bisher')}"
        kurz.append(z)
        if any(w in " ".join(ev).lower() for w in ("tod","gestorben","tot")) or v0["ich"]["leben"]-n0["ich"]["leben"]>.25: auff.append(z)
        for k,x in d.items():
            if x>0 and k not in seen: seen.add(k); erst.append(f"{j}: {k} durch {e['handlung']}")
        for x in e.get("ereignisse",[]):
            t=str(x)
            if "besiegt" in t and t not in seen: seen.add(t); erst.append(f"{j}: {t[:90]}")
    T.append({"leben":i,"handlungen":LANG[i],"tode":w.tode,"inventar_wirklich":{k:n for k,n in w.inv.items() if n},"lage_jetzt":dict(g.lage),"warum_jetzt":str(g.warum),"ziel":"besiegt:ender_dragon",
      "gelungen":dict(ok),"misslungen":dict(nein),"zum_ersten_mal_bekommen":erst,"tode_und_grosse_schaeden":auff[-12:],"letzte_15_eintraege":kurz[-15:],"sichtbar_jetzt":str(w.wahrnehmung())[:1500]})
    A+=[eins(g,q["text"]) for q in Q[i*10:i*10+10]]
json.dump(A,open("/tmp/arbeit/g/k_neu.json","w"),ensure_ascii=False)
import os; os.makedirs("/tmp/arbeit/blind2",exist_ok=True)
for t in T: json.dump(t,open(f"/tmp/arbeit/blind2/leben-{t['leben']}.json","w"),ensure_ascii=False,indent=0)
json.dump([q["text"] for q in Q],open("/tmp/arbeit/g/k_q.json","w"),ensure_ascii=False)
