import pickle,random,sys,collections,time
sys.path.insert(0,'.')
from kortex.sprachteil import Sprachteil,Zaehler
H=pickle.load(open('/tmp/h1001.pkl','rb')); 
if 0:
    c=collections.Counter((g['v'],' '.join(s)) for g,s in H if g['v'][0]=='#')
    for k,n in c.most_common(45): print(n,k)
    for g,s in random.Random(2).sample(H,8): print(g,' '.join(s))
E=[x for x in H if x[0]['wer']]; komb=sorted({(g['v'],g['ding'],g['ziel']) for g,s in E},key=str); random.Random(0).shuffle(komb)
weg=set(komb[:len(komb)//4]); tr=[x for x in H if (x[0]['v'],x[0]['ding'],x[0]['ziel']) not in weg]; te=[x for x in E if (x[0]['v'],x[0]['ding'],x[0]['ziel']) in weg]
ohn=lambda s:' '.join(w for w in s if w not in('eben','heute','gestern'))
GUT={}
for g,s_ in E: GUT.setdefault((g['v'],g['wer'],g['ding'],g['ziel']),set()).add(ohn(s_))
part={x[1][-1] for x in te}
tet={(g['ding'],s_[-1]) for g,s_ in te}
tr=[x for x in tr if x[0]['wer'] or not ((x[0]['ding'],x[1][-1]) in tet and x[1][-1]!='{ding}' )]
print('üben',len(tr),'prüfen',len(te))
# richtig: gleicher Satz wie einer, den Menschen bei diesem Gedanken sagen (Artikel, Hilfsverb, Partizip, Rolle, Zeit)
def gleich(a,b): 
    ohne=lambda s:[w for w in s if w not in('eben','heute','gestern')]
    return ohne(a)==ohne(b)
for N in (Sprachteil,Zaehler):
  for S in range(3):
    random.Random(S).shuffle(tr)
    t=time.time(); n=N(S)
    for x in tr: n.hoere(*x)
    r=[(g,s,n.sage(g)) for g,s in te]; ok=[bool(o) and (ohn(o[0]) in GUT[g['v'],g['wer'],g['ding'],g['ziel']]) for g,s,o in r]
    zeit=[bool(o) and [w for w in o[0] if w in('eben','heute','gestern')]==[w for w in s if w in('eben','heute','gestern')] for g,s,o in r]
    print(N.__name__,len(tr),len(te),'form',round(sum(ok)/len(ok),3),'zeit',round(sum(zeit)/len(zeit),3),round(time.time()-t))
    f=[(g,' '.join(s),' '.join(o[0]) if o else '-') for (g,s,o),k in zip(r,ok) if not k]
    for x in f[:8]: print('   ',x[0]['ding'],x[0]['ziel'],'|',x[1],'|',x[2])
