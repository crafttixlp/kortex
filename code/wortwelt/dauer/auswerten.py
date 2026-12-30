import json,glob,os,statistics as st
D={}
for d in ('/mnt/project-files/kortex/code/wortwelt/dauer/lauf/','/home/user/arbeit/dauer/lauf/'):
    for f in glob.glob(d+'1760??.json'): D[os.path.basename(f)[:6]]=json.load(open(f))
P=['2500','5000','10000','20000','40000']; m=lambda e:100*st.mean(v['richtig'] for v in e['fragen'].values())
for s in sorted(D): print(s,[round(m(D[s][p]),1) for p in P if p in D[s]],'bitten',[round(100*D[s][p]['bitten'],0) for p in P if p in D[s]],'laenge',[D[s][p]['sprache']['laenge'] for p in P if p in D[s]])
F=[e for e in D.values() if '40000' in e]
print(len(F),'fertig')
for n,f in (('fragen',m),('bitten',lambda e:100*e['bitten']),('laenge',lambda e:e['sprache']['laenge']),('falsch',lambda e:100*st.mean(v['falsch'] for v in e['fragen'].values())),('verschieden',lambda e:100*e['sprache']['verschieden']),('mb',lambda e:e['gross_mb'])):
    print(n,[round(st.mean(f(e[p]) for e in F),2) for p in P])
print('besser in',sum(m(e['40000'])>m(e['5000']) for e in F))
for a in F[0]['5000']['fragen']: print(f'{a:10}',[round(100*st.mean(e[p]['fragen'][a]['richtig'] for e in F if a in e[p]['fragen'])) for p in P])
