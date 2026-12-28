import sys,json,random
sys.path[:0]=["pruefen","."]
from formen_messen import *
r=random.Random(84100); b=[];k=[]; n=0
for i,z in enumerate(open("/tmp/arbeit/regeln/geheim3/chat.jsonl")):
    t=json.loads(z)["text"]; a=[]
    for an_ in (False,True):
        p=Plauderer(Umgang(stile.hallo(),tagebuch="x"),versteher=Versteher(woerter=Woerter(),netz=NETZ,finder=FINDER),frager=FRAGER,regeln=an_); p.n=i%6; a.append(p.nachricht("Le",t))
    if a[0]==a[1]: continue
    x=r.random()<.5; b.append({"nr":i,"nachricht":t,"A":a[x],"B":a[not x]}); k.append({"nr":i,"neu":"A" if x else "B"})
import os; os.makedirs("/tmp/arbeit/blind4",exist_ok=True)
for n_,d in (("blind",b),("schluessel",k)): open(f"/tmp/arbeit/blind4/{n_}.jsonl","w").writelines(json.dumps(x,ensure_ascii=False)+"\n" for x in d)
print(len(b),"von 120 anders")
