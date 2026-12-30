import sqlite3,json,collections as C,glob
MIT={**{a:(1,3,5) for a in (1,4,5,8,9,12)},**{a:(2,4) for a in (2,3,6,7,10,11)}}
A={True:C.Counter(),False:C.Counter()};V={True:C.Counter(),False:C.Counter()};X={True:C.Counter(),False:C.Counter()};F={True:C.Counter(),False:C.Counter()};T={True:C.Counter(),False:C.Counter()};G={True:C.Counter(),False:C.Counter()}; H={True:C.Counter(),False:C.Counter()}
for a in range(1,13):
  for n in range(1,6):
    p=f'/tmp/wv/a{a:02d}/Kortex{n if n>1 else ""}.db'; an=n in MIT[a]; log=0
    for (d,) in sqlite3.connect(p).execute('select daten from erlebnis order by nr'):
        e=json.loads(d); h=e['handlung']; v=h.split(':')[0]; ich=e['vor']['ich']
        A[an][e['bisher']]+=1; V[an][v]+=1; H[an][h]+=1
        nah={b['name'] for b in e['vor']['bloecke']}; holz=any(x.endswith('_log') for x in nah); log|=holz
        X[an]['holz_sicht']+=holz; X[an]['n']+=1; X[an]['leben<.3']+=ich['leben']<.3; X[an]['hunger<.63']+=ich['hunger']<.63
        g=(e['vor'].get('geht') or {}).get('abbauen'); X[an]['holz_abbaubar']+=bool(g) and any(x.endswith('_log') for x in g)
        if e['bisher']=='fernziel': G[an][(h,e['ergebnis']['ok'],e['ergebnis'].get('grund'))]+=1
        if not e['ergebnis']['ok']: F[an][(v,e['ergebnis'].get('grund'))]+=1
        if any(x['art']=='tod' for x in e['ereignisse']): T[an][v]+=1
    X[an]['leben_mit_holz_je']+=log
for an in (True,False):
    n=X[an]['n']; pr=lambda c,k=12:{str(x):round(100*m/n,1) for x,m in c.most_common(k)}
    print('MIT' if an else 'OHNE',n); print(' antrieb%',pr(A[an])); print(' verb%',pr(V[an])); print(' lage%',pr(X[an])); print(' leben mit holz',X[an]['leben_mit_holz_je']); print(' fehl%',pr(F[an],8)); print(' tode',T[an].most_common(8)); print(' fernziel',G[an].most_common(12)); print(' top',H[an].most_common(14))
