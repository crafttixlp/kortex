import re,ast,os
L='/home/user/arbeit/sprachteil/lauf3/'; T={}
S=[s for s in range(176040,176048) if os.path.exists(f'{L}{s}-0.pkl.json')]
for s in S:
    for f in('.7','0'):
        for l in open(f'{L}{s}-{f}.log'):
            if m:=re.match(r"  (heute|netz|zähler) (\{.*\})",l): T[s,f,m[1]]=ast.literal_eval(m[2])
for f,a in(('0','heute'),('.7','netz'),('.7','zähler'),('.7','heute'),('0','netz')):
    D=[T[s,f,a] for s in S]; g=[round(d['n']*d['sagt etwas']) for d in D]; n=sum(d['n'] for d in D); r=sum(d['richtig von allen']*d['n'] for d in D)
    q=lambda k:[sum(int(d[k].split('/')[i]) for d in D) for i in(0,1)]
    print(f,a,'n',n,'sagt',sum(g),'richtig',round(r),f"gesagt {r/sum(g):.3f} falsch {sum(d['falsch erzählt']*x for d,x in zip(D,g))/sum(g):.4f}",'neu bekannt',q('neu, Wort bekannt'),'alt',q('neu'),'worte',round(sum(d['worte ich'] for d in D)/len(D),2),'fragen',round(sum(d.get('fragen',0) for d in D)/len(D),4),'dem papa',sum(d['dem papa'] for d in D))
    print('   ',[(d['worte ich'],d['richtig von gesagten'],d['falsch erzählt'],d.get('fragen'),d['neu, Wort bekannt']) for d in D])
print('länger',[round(T[s,'.7','netz']['worte ich']-T[s,'0','heute']['worte ich'],2) for s in S],'im selben Leben',[round(T[s,'.7','netz']['worte ich']-T[s,'.7','heute']['worte ich'],2) for s in S])
