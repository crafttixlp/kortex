import re,collections,json,itertools,os
def tode(f,ab):
    c=collections.Counter()
    for z in open(f,errors='replace'):
        m=re.match(r'\[(\d\d:\d\d:\d\d)\].*?: (Kortex\d*) ((?:was|drowned|hit|fell|burn|tried|died|blew|starved|suff|went|froze|with).*)',z)
        if m and (m[1]>=ab or (ab>'12' and m[1]<'12')): 
            g=re.search(r'(?:by|by a) (\w+)',m[3]); w=g[1] if g else m[3][:18]; c['Kortex' if w.startswith('Kortex') else w]+=1
    return c
for n,k,mc,ab in (('R7 G1','ka.log','mca.log','06:26:15'),('R7 G2','kc.log','mcc.log','06:19:05')):
    s=collections.defaultdict(list); erg=collections.Counter(); hf=0; ges=0
    for z in open(k,errors='replace'):
        m=re.match(r'\[(Kortex\d*)\]\s+\d+ leben ([\d.]+) hunger ([\d.]+) \| ([^|]+) \|',z)
        if m: s[m[1]].append((m[4],float(m[2]),float(m[3])))
        m=re.match(r'\[(Kortex\d*)\]\s+(\w+) ?([\w.:,-]*): (ok|nein \((\w+))',z)
        if m: ges+=1; hf+=m[5]=='haengt_fest'; erg[(m[2],m[3] if m[2] in('herstellen','abbauen','graben') else '',m[5] or 'ok')]+=1
    print('==',n,'Tode',sum(tode(mc,ab).values()),dict(tode(mc,ab)),'haengt_fest',hf,'/',ges)
    for a,l in sorted(s.items(),key=lambda x:(len(x[0]),x[0])):
        serie=max(((g,len(list(i))) for g,i in itertools.groupby(l,key=lambda x:x[0])),key=lambda x:x[1]); print('  ',a,len(l),'Serie',serie,'zuletzt',l[-1])
    print('  Handlungen',collections.Counter(a[0].split(':')[0] for l in s.values() for a in l).most_common(12))
    print('  herstellen ok',{k[1]:v for k,v in erg.items() if k[0]=='herstellen' and k[2]=='ok'})
    print('  abbauen ok',{k[1]:v for k,v in erg.items() if k[0]=='abbauen' and k[2]=='ok'})
    print('  Fehler',[(k,v) for k,v in erg.most_common(60) if k[2]!='ok'][:16])
