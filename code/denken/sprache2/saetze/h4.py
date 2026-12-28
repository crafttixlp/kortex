import sys,json,random,tempfile,pickle
wurzel,modus=sys.argv[1:3]; sys.path[:0]=[wurzel,wurzel+"/pruefen"]
Q=[json.loads(z) for z in open("/tmp/arbeit/g/fragen.jsonl")]; random.Random(83000).shuffle(Q); Q=Q[:120]
from kortex import Umgang; from chat import stile
from sprechen.plaudern import Plauderer
from collections import Counter
out=[]
def eins(g,t):
    kw={"gehirn":g} if modus=="neu" else {}
    p=Plauderer(Umgang(stile.hallo()),**kw); p.nachricht("Le","ich heiße Le"); return p.nachricht("Le",t)
if modus=="alt":
    json.dump([eins(None,q["text"]) for q in Q],open("/tmp/arbeit/g/h_alt.json","w"),ensure_ascii=False); sys.exit()
from kortex import Gehirn; from uebungswelt import Welt
LANG=[30,80,150,250,400,600,800,1000,1200,1500,1800,2200]
A,T=[],[]
for i in range(12):
    w=Welt(83000+i,unscharf=i%2); g=Gehirn(w.hallo(),[("besiegt:ender_dragon",1)],83000+i,tagebuch=tempfile.mkdtemp()+"/a.db"); g.tagebuch.db.execute("PRAGMA synchronous=OFF"); g.wahrnehmen(w.wahrnehmung())
    ok,nein=Counter(),Counter()
    for _ in range(LANG[i]):
        k,v,a=g.entscheide(); e,x=w.handle(v,next(iter(a.values()),None)); g.erlebe(k,e,w.wahrnehmung(),x)
    ein=[json.loads(json.dumps(e,ensure_ascii=False,default=str)) for e in g.tagebuch.alle()]
    for e in ein:
        if e.get("art")=="erlebnis": (ok if e.get("ok") else nein)[e["handlung"]]+=1
    auff=[e for e in ein if any(k in json.dumps(e) for k in ("tod","gestorben"))][-5:]
    erst=[];seen=set()
    for e in ein:
        if e.get("art")=="erlebnis" and e.get("ok"):
            for k,d in (e.get("aenderung") or {}).items():
                if d>0 and k not in seen: seen.add(k); erst.append(f"{e.get('nr')}: {k} durch {e['handlung']}")
    T.append({"leben":i,"handlungen":LANG[i],"tode":w.tode,"inventar_wirklich":{k:n for k,n in w.inv.items() if n},"lage_jetzt":dict(g.lage),"warum_jetzt":str(g.warum),"ziel":"besiegt:ender_dragon",
      "gelungen":dict(ok),"misslungen":dict(nein),"zum_ersten_mal_bekommen":erst,"tod_eintraege":auff,"letzte_15_eintraege":ein[-15:]})
    A+=[eins(g,q["text"]) for q in Q[i*10:i*10+10]]
json.dump(A,open("/tmp/arbeit/g/h_neu.json","w"),ensure_ascii=False)
import os; os.makedirs("/tmp/arbeit/blind",exist_ok=True)
for t in T: json.dump(t,open(f"/tmp/arbeit/blind/leben-{t['leben']}.json","w"),ensure_ascii=False,indent=0)
json.dump([q["text"] for q in Q],open("/tmp/arbeit/g/h_q.json","w"),ensure_ascii=False)
