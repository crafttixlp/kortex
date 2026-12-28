import sys,json,math,random
from gefahr import lade,st
from collections import defaultdict
def lauf(r,pfad,halt):
    a=defaultdict(lambda:[0.,0]);o=[]
    for e in r:
        K=pfad(e);p=0.
        for k in K:
            x=a[k];p=(x[0]+halt*p)/(x[1]+halt)
        o.append(p)
        for k in K:x=a[k];x[0]+=e['tot'];x[1]+=1
    return o
P={'gesamt':lambda e:[0],'leben':lambda e:[0,st(e['L'])],'leben+verb':lambda e:[0,st(e['L']),(st(e['L']),e['v'])],'verb':lambda e:[0,e['v']],
'leben+wund':lambda e:[0,st(e['L']),(st(e['L']),e['alt']>0)],'leben+wund+verb':lambda e:[0,st(e['L']),(st(e['L']),e['alt']>0),(st(e['L']),e['alt']>0,e['v'])]}
def mass(D,vor):
    b={};l={};n=s=0
    for k,r in D.items():
        q=vor[k];b[k]=sum((p-e['tot'])**2 for p,e in zip(q,r))/len(r)
        l[k]=-sum(math.log(max(.002,min(.998,p if e['tot'] else 1-p))) for p,e in zip(q,r))/len(r)
    W=[(p,e['tot']) for k in D for p,e in zip(vor[k],D[k]) if e['L']<.2]
    return f"Brier {sum(b.values())/len(b):.5f} Log {sum(l.values())/len(l):.4f} | Leben<20%: sagt {sum(p for p,_ in W)/len(W):.3f} tot {sum(t for _,t in W)/len(W):.3f}"
if __name__=='__main__':
    D=lade()
    print('heute'.ljust(18),mass(D,{k:[json.loads(l)['gef'] for l in open(f'r/{k},1:false.jsonl')] for k in D}))
    for n,p in P.items():
        for h in (5,15,30):print(f'{n:16s}{h:3d}',mass(D,{k:lauf(r,p,h) for k,r in D.items()}))
