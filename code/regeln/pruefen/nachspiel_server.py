import sys,json,sqlite3,time,math
K=open('/tmp/kpfad').read().strip()+"/gemeinsam"
sys.path[:0]=[K]
from kortex.bewaehrt import Bewaehrt
from kortex.regeln import Regeln
import os
E=json.load(open('/tmp/eigen.json'))
def lauf(n):
    c=sqlite3.connect(f"file:{os.path.expanduser('~/tb')}/{n}.db?mode=ro&immutable=1",uri=True)
    us={"regeln":Regeln(),"bewährt":Bewaehrt()}
    o={k:[] for k in (*us,"anteil")};neu=set();ja=nein=0;t={k:0. for k in us};anz=0;fehl=[];start=time.time();groesse=0
    for (d,) in c.execute("select daten from erlebnis order by nr"):
        if time.time()-start>70: break
        e=json.loads(d);w=e["nach"];anz+=1
        inv=w["inventar"];lage={**{f"hat:{x}":m for x,m in inv.items()},**{"nahe:"+b["name"]:1 for b in w["bloecke"]}}
        geht=w.get("geht",{}).get("abbauen")
        if geht is None: continue
        namen=sorted({b["name"] for b in w["bloecke"]})
        sicht={x:E[x] for x in [*namen,*inv,*(w.get("braucht") or {}).get("herstellen",{})] if x in E}
        groesse=max(groesse,len(json.dumps(sicht)))
        for k,u in us.items():
            a=time.process_time();u.sieh(sicht);u.lage=lage;u.takt+=1
            for x in namen:
                h=f"abbauen:{x}"
                if x not in neu:
                    y=x in geht
                    r=u.sagt(h,"gelingen") if u.kennt(h) else None
                    o[k].append(None if r is None else r.sagt==y)
                    if r is not None and r.sagt!=y and k=="bewährt": fehl.append((x,y,anz))
            for x in namen: u.beobachte(f"abbauen:{x}",lage,x in geht)
            t[k]+=time.process_time()-a
        for x in namen:
            if x not in neu:
                y=x in geht;o["anteil"].append((ja>=nein)==y);ja+=y;nein+=not y;neu.add(x)
    s=f"{n}: {anz} Erlebnisse, {len(neu)} Blockarten, davon anfangs abbaubar {ja}, Eigenschaften bis {groesse} B\n  Mehrheit richtig {sum(o['anteil'])}/{len(o['anteil'])}"
    for k in us:
        z=[x for x in o[k] if x is not None];s+=f"\n  {k}: sagt etwas {len(z)}/{len(o[k])}, richtig {sum(z)}; {1000*t[k]/anz:.1f} ms je Erlebnis"
    u=us["bewährt"];s+=f"\n  falsch: {fehl[:8]}"
    try: s+="\n  "+" / ".join(map(str,u.erzaehle()))[:500]
    except Exception as x: s+=repr(x)
    print(s,flush=True)
from multiprocessing import Pool
Pool(4).map(lauf,["Kortex","Kortex2","Kortex3","Kortex4","Kortex5"],chunksize=1)
