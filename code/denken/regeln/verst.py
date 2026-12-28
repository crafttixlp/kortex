import sys,json
sys.path[:0]=["pruefen","."]
from formen_messen import *
from verstehen_messen import spanne
from sprechen.regeln import Regeln
W=Woerter(); RG=Regeln.lade()
for f in sys.argv[1:]:
    a=[[],[]]
    for z in open(f):
        d=json.loads(z); soll=[x for x in d["fakten"] if x[0] not in("ist_ein","fühlt")]
        for i in (0,1):
            p=Plauderer(Umgang(stile.hallo(),tagebuch="x"),versteher=Versteher(woerter=W,netz=NETZ,finder=FINDER),frager=FRAGER,regeln=bool(i)); p.regeln=p.regeln and RG
            p.nachricht("Le",d["text"]); a[i].append(falsch([(b,x) for b,x,_ in p.fakten("Le")],soll))
    print(len(a[0]),sum(a[0])/len(a[0]),"->",sum(a[1])/len(a[1]),spanne([y-x for x,y in zip(*a)]))
