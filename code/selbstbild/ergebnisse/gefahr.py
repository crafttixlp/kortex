import json,sqlite3,glob,collections,math
F=['zombie','drowned','skeleton','spider','creeper','witch','husk','enderman','phantom','slime']
def lade(ordner='tagebuecher'):
    o={}
    for d in glob.glob(ordner+'/*.db'):
        E=[json.loads(x) for x, in sqlite3.connect(f'file:{d}?mode=ro',uri=True).execute('select daten from erlebnis order by nr')];r=[];alt=0.
        for e in E:
            i=e['vor']['ich'];p=i['pos'];L=i.get('leben',1) or 0
            tot=any(x['art']=='tod' for x in e['ereignisse']);s=sum((x.get('daten') or {}).get('menge') or 0 for x in e['ereignisse'] if x['art']=='schaden')
            near=min([math.dist(p,w['pos']) for w in e['vor'].get('wesen') or [] if w['art'] in F] or [99])
            r.append(dict(L=L,H=i.get('hunger',1),v=e['handlung'].split(':')[0],h=e['handlung'],tot=tot,s=s,alt=alt,near=near,ok=e['ergebnis']['ok'],grund=e['ergebnis'].get('grund'),dt=e['nach']['t']-e['vor']['t'],b=e['bisher']))
            alt=s if not tot else 0.
        o[d.split('/')[1][:-3]]=r
    return o
def st(L):return 0 if L<.1 else 1 if L<.2 else 2 if L<.4 else 3 if L<.7 else 4
if __name__=='__main__':
    D=lade();A=[a for r in D.values() for a in r]
    print('Tode',sum(a['tot'] for a in A),{k:sum(a['tot'] for a in r) for k,r in D.items()})
    def t(n,key,X=A):
        g=collections.defaultdict(list)
        for a in X:g[key(a)].append(a['tot'])
        print(n,{k:(len(v),sum(v),round(sum(v)/len(v),3)) for k,v in sorted(g.items(),key=lambda x:str(x[0]))})
    t('Leben',lambda a:round(a['L'],1));t('stufe',lambda a:st(a['L']))
    W=[a for a in A if a['L']<.2]
    t('verletzt eben',lambda a:a['alt']>0,W);t('hunger',lambda a:round(a['H'],1),W);t('feind',lambda a:'<4' if a['near']<4 else '<8' if a['near']<8 else '<16' if a['near']<16 else 'fern',W);t('verb',lambda a:a['v'],W);t('grund',lambda a:str(a['bisher'] if 0 else a['b']),W)
    t('dauer',lambda a:min(10,a['dt']//100),W);t('Leben fein',lambda a:round(a['L']*20)/20,W)
