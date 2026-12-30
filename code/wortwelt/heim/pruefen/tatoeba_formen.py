"""Zieht aus Tatoeba (CC BY 2.0 FR, tatoeba.org) Bitten, die in Kortex' Welt passen, und macht Satzformen daraus."""
import bz2,re,collections,json
S=[l.rstrip('\n').split('\t') for l in bz2.open('deu_sentences.tsv.bz2','rt')]
VERB={'nimm':r'nimm|nehmen|nimmst','iss':r'iss|essen|isst','öffne':r'öffne|öffnen|aufmachen|mach\b.*\bauf','streichle':'streichle|streicheln|streichel','geh_hin':r'geh|gehe|gehen|komm','schüttle':'schüttle|schüttel|schütteln',
 'reiche':r'gib|geben|gibst|reich|reiche|reichen|bring|bringe|bringen|hol|hole|holen','lege_in':r'leg|lege|legen|tu|steck|stecke|stell|stelle','wirf':'wirf|werfen|wirfst','pflanze':'pflanz|pflanze|pflanzen','hack':'hack|hacke|hacken|fäll|fälle|fällen','schiebe':'schieb|schiebe|schieben','trink':'trink|trinke|trinken'}
ART=r'(den|die|das|einen|eine|ein|meinen|meine|mein|deinen|deine|dein|diesen|diese|dieses)( [a-zäöüß]+(?:en|e|es))? ([A-ZÄÖÜ][a-zäöüß]+)'
FUELL=set('bitte mir mich du kannst könntest würdest doch mal jetzt schnell sofort einfach her auf aus sollst musst kann ich ihr uns mal eben noch gleich und los zurück weg mit nun endlich ihm hier rüber herüber darfst möchtest willst wollen wir lass'.split())
aus=collections.defaultdict(collections.Counter)
for _,_,s in S:
    if len(s)>60 or not re.search(ART,s): continue
    m=list(re.finditer(ART,s))
    if len(m)!=1 or re.search(r'\d|Tom|Maria',s): continue
    m=m[0]; f=(s[:m.start()]+'{x_akk}'+s[m.end():]).lower(); f=' '.join(re.findall(r'\{x_akk\}|[a-zäöüß]+',f)); w=f.split()
    for v,r in VERB.items():
        if v in('geh_hin','lege_in'): continue
        r2=re.compile(rf'(?:{r})$')
        da=[x for x in w if r2.match(x)]
        if not da and not(v=='öffne' and re.match(r'mach\b.*\bauf\b',f)): continue
        rest=[x for x in w if x not in FUELL and x!='{x_akk}' and x not in da and x!='mach']
        if not rest and w[0] not in('ich','wir','mich'): aus[v][f]+=1
for v,c in aus.items(): print(v,len(c),sum(c.values()),c.most_common(14))
json.dump({v:dict(c) for v,c in aus.items()},open('formen.json','w'),ensure_ascii=False)

# Nur was an Kortex gerichtet ist; ein Teil bleibt zum Prüfen zurück
import hashlib
WEG=re.compile(r'\b(ich|wir|uns|ihm|ihr|lass|mit|zurück|musst|will)\b')
ueben,geheim=collections.defaultdict(dict),collections.defaultdict(dict)
for v,c in aus.items():
    for f,n in c.items():
        if WEG.search(f) or v=='trink' and 'auf {x' in f or v=='reiche' and not re.search(r'\bmir\b',f) or re.match(r'\{x_akk\}$|(du )?\w+st\b(?!.*(nehmen|essen|geben|öffnen|aufmachen|trinken|werfen|reichen|bringen|holen|du))',f) : continue
        if v=='trink' and f.split()[-1]!='aus' and 'trinken' not in f and not f.startswith(('trink','bitte')): continue
        (geheim if n<=3 and int(hashlib.md5(f.encode()).hexdigest(),16)%2 else ueben)[v][f]=n
print({v:len(x) for v,x in ueben.items()},{v:len(x) for v,x in geheim.items()})
json.dump(ueben,open('saetze_echt.json','w'),ensure_ascii=False,indent=0); json.dump(geheim,open('saetze_echt_geheim.json','w'),ensure_ascii=False,indent=0)
for v in ueben: print(v,list(ueben[v])[:60])
