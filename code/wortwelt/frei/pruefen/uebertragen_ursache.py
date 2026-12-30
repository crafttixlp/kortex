"""Welche verkannten Dinge übersieht er im Neuland? Fest: Saaten 100100-100159. python pruefen/uebertragen_ursache.py"""
import sys;from pathlib import Path;sys.path[:0]=[str(Path(__file__).parent),str(Path(__file__).parent.parent)]
from collections import Counter
from multiprocessing import Pool
from kortex import Gehirn,Schalter
from neuland import Neuland
H={"holz","erde","strauch","weidetier","kleintier"}
def f(a):
    v,s=a; w=Neuland(s,"stumm"); g=Gehirn(w.hallo(),[],s,Schalter(gedankenstrom="",begriffe="",muster=False,uebertragen="" if v=="aus" else v))
    g.wahrnehmen(w.wahrnehmung()); c=Counter(); da=Counter(); gut=set(); vers=set()
    for i in range(550):
        if i==400: w.ziehe_um("neuland"); w.t+=1; g.wahrnehmen(w.wahrnehmung())
        h,verb,x=g.entscheide(); d=next(iter(x.values()),None); 
        if i>=400:
            for k in w._hier(): da[k]+=1
        e,er=w.handle(verb,d); g.erlebe(h,e,w.wahrnehmung(),er)
        if i>=400 and verb in("abbauen","angreifen"):
            vers.add(d); 
            if e["ok"] and sum(y["daten"].get("menge",0) for y in er if y["art"]=="schaden")<.2: gut.add(d)
    from neuland import BLOECKE,WESEN
    for d in w.taeuscht:
        if w.familie[d] not in H: continue
        t=BLOECKE if w.familie[d] in BLOECKE else WESEN; stoff=w.eigen[d]
        n=min((sum(abs(a-b)/b for a,b in zip((stoff["härte"],stoff["breite"],stoff["höhe"]),p[1:]))+(p[0]!=stoff["stoff"])*5,k) for k,p in t.items())[1]
        c[n,"gesamt"]+=1; c[n,"gesehen"]+=d in da; c[n,"zeit"]+=da[d]; c[n,"versucht"]+=d in vers; c[n,"gut"]+=d in gut
    return v,c
if __name__=="__main__":
    with Pool() as p: r=p.map(f,[(v,s) for s in range(100100,100160) for v in("aus","an")])
    for v in("aus","an"):
        c=sum((x for u,x in r if u==v),Counter()); print(v)
        for n in sorted({k[0] for k in c}): print("  sieht aus wie",n,{m:c[n,m] for m in("gesamt","gesehen","zeit","versucht","gut")})
