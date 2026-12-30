import re,ast,glob
T={}
for s in range(176024,176032):
    for l in open(f'{s}.log'):
        m=re.match(r"  (heute|netz|zähler) (\{.*\})",l)
        if m: T[s,m[1]]=ast.literal_eval(m[2])
S=range(176024,176032)
for a in('heute','netz','zähler'):
    D=[T[s,a] for s in S]; n=sum(d['n'] for d in D); sag=[d['n']*d['sagt etwas'] for d in D]
    neu=[tuple(map(int,d['neu'].split('/'))) for d in D]
    r=sum(d['richtig von allen']*d['n'] for d in D)
    print(a,'n',n,'sagt',round(sum(sag)),'richtig',round(r),f"gesagt-richtig gepoolt {r/sum(sag):.3f} Mittel {sum(d['richtig von gesagten'] for d in D)/8:.3f}",'neu',sum(x for x,_ in neu),sum(y for _,y in neu),
     f"falsch gepoolt {sum(d['falsch erzählt']*g for d,g in zip(D,sag))/sum(sag):.4f} Mittel {sum(d['falsch erzählt'] for d in D)/8:.4f}",'worte ich',round(sum(d['worte ich'] for d in D)/8,2), 'fragen',round(sum(d.get('fragen',0) for d in D)/8,4))
    print('  ',[(d['worte ich'],d['falsch erzählt'],d['richtig von gesagten'],d.get('fragen')) for d in D])
print('länger', [round(T[s,'netz']['worte ich']-T[s,'heute']['worte ich'],2) for s in S])
