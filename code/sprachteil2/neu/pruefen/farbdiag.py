import sys; sys.argv=[sys.argv[0],*sys.argv[1:]]
s=open(__file__.replace('farbdiag','zwei')).read(); i=s.index('s, N = sys.argv[2]'); exec(s[:i])
l=Redner(sys.argv[2]); G=l.G; c=collections.Counter()
D=[x for x in l.G.w.eigen if x in l.z.dinge and l.z.dinge[x].farbe and l.z.dinge[x].art not in ("mensch","kind","werk")]
alle=sorted({w for w in G.w.bild if any(w.startswith(f) for f in FARBEN)})
for x in D:
    f=l.z.dinge[x].farbe
    c["n"]+=1; c["grundform richtig"]+=G._wie_wort(x,list(FARBEN))[1]==f
    w=G._wie_wort(x,alle)[1]; c["alle Formen richtig"]+=bool(w) and w.startswith(f)
    g=G._wie_wort(x,G._wie_worte(G.wiebei)); c["bekannte richtig"]+=bool(g[1]) and g[1].startswith(f); c["bekannte sicher"]+=g[0]>=G.WIE_SAGT
    a=G._wie_wort(x,[f])[0]; c["Grundform gut genug"]+=a>=G.WIE_SAGT; c["TREFF"]+=a>=G.WIE_TREFF*G._ganz(f); c["nah am besten"]+=a>=g[0]-G.WIE_SAGT; c["WIE"]+=a>G.WIE
print(dict(c)); print({w:(round(G._ganz(w),1),len(G.wiebei.get(w,()))) for w in alle}, G.WIE_SAGT,G.WIE_TREFF,G.WIE,G.WIE_GANZ)
