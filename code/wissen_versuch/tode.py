import sqlite3,json,collections as C,ast
MIT={**{a:(1,3,5) for a in (1,4,5,8,9,12)},**{a:(2,4) for a in (2,3,6,7,10,11)}}
for an in (True,False):
  T=C.Counter();N=C.Counter();Z=C.Counter();ZN=C.Counter();E=C.Counter()
  for a in range(1,13):
    for n in range(1,6):
      if (n in MIT[a])!=an: continue
      for (d,) in sqlite3.connect(f'/tmp/wv/a{a:02d}/Kortex{n if n>1 else ""}.db').execute('select daten from erlebnis order by nr'):
        e=json.loads(d);h=e['handlung'];tod=any(x['art']=='tod' for x in e['ereignisse']);b=e['bisher']
        N[b]+=1;T[b]+=tod
        if h.startswith('angreifen'): ZN[h]+=1;Z[h]+=tod;E[(b,'angriff')]+=1;E[(b,'tod')]+=tod
  print('MIT' if an else 'OHNE','Tode gesamt',sum(T.values()))
  print(' je Antrieb (Tode/Handlungen)',{b:(T[b],N[b],round(100*T[b]/N[b],1)) for b in N})
  print(' Angriffe',dict(E)); print(' Ziele tode/anzahl',[(h,Z[h],m) for h,m in ZN.most_common(9)])
L=[ast.literal_eval(l) for l in open('/tmp/wv/erg.txt') if l.startswith('{')]
for an in (True,False):
  G=[l for l in L if l['an']==an]; print(an,len(G),'>=1',sum(l['stufen']>0 for l in G),{k:sum(k in l['wann'] for l in G) for k in ('planks','crafting_table','wooden_pickaxe','cobblestone','stone_pickaxe','furnace')},'max',max(l['stufen'] for l in G))
print([l for l in L if l['stufen']==8])
