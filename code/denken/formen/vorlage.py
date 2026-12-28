import sys,json,random
sys.path.insert(0,"/mnt/project-files/kortex/code/gemeinsam")
from sprechen import antworten as an; from sprechen.woerter import Woerter
w=Woerter(); r=random.Random(5)
W={("macht","sport"):"fußball tennis schwimmen klettern judo yoga boxen handball".split(),("macht","instrument"):"gitarre klavier geige schlagzeug trompete cello flöte ukulele".split(),("macht","spiel"):"minecraft fortnite schach tetris valorant".split(),("macht","hobby"):"stricken fotografieren malen gärtnern basteln nähen lesen".split(),
("mag","essen"):"pizza sushi lasagne döner schnitzel pommes".split(),("mag","musikart"):"jazz techno rock schlager klassik".split(),("mag","serie"):"dark tatort friends".split(),("mag","getränk"):"kaffee tee cola kakao".split(),("mag","sport"):"tennis fußball yoga skifahren".split(),
("mag_nicht","essen"):"spinat pilze oliven rosenkohl leberkäse".split(),("mag_nicht","musikart"):"techno schlager metal jazz".split(),
("hat","tier"):"hund katze hamster pferd kaninchen papagei".split(),("hat","gegenstand"):"auto fahrrad handy laptop".split(),("hat_nicht","tier"):"hund katze".split(),
("ist","beruf"):"lehrer koch maurer elektriker bäcker tischler".split(),("will","ort"):"japan norwegen island kanada portugal".split(),("wohnt","ort"):"graz linz hamburg köln bern salzburg".split()}
o=[]
for (b,k),ws in W.items():
    for x in ws:
        for ort in ("ueber","aufnehmen"):
            f=(b,x); s=an.ueber(f,"",w) if ort=="ueber" else an.aufnehmen(f,"kurz","",w,0)
            if s: o.append({"fakt":[b,x],"art":k,"ort":ort,"kortex":s})
r.shuffle(o); o=o[:150]
for i,d in enumerate(o): d["nr"]=i
for n,(a,b) in {"lernen":(0,50),"geheim-1":(50,100),"geheim-2":(100,150)}.items():
    open(f"vorlage-{n}.jsonl","w").writelines(json.dumps(d,ensure_ascii=False)+"\n" for d in o[a:b])
json.dump({f"{b}|{k}":v for (b,k),v in W.items()},open("woerter.json","w"),ensure_ascii=False)
