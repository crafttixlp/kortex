# Sprachteil Stufe 2: mehr Satzarten (festgelegt 29.12.2026 15:51 Uhr, vor dem Sammeln der frischen Leben)
Frische Leben 176300-176371 (72). Je Leben 800 Situationen mit Satz unter die Sätze seines Lebens gemischt, 19 Satzarten, Muster aus den Dateien von DeepSeek und Grok (welt/lagen_saetze.json). Einmal, kein Nachstellen.
Fassung: NETZ {"HIER":5,"EIGEN":1,"NOCHMAL":[1,6,3],"BREIT":120,"TRAUM":4} zusätzlich zu S1. Vergleich "ohne": dieselbe Fassung, dasselbe Leben, ohne die Situationen.
Annahmen: Die Situation (jemand sucht, will, zeigt, etwas liegt auf etwas) kommt fertig erkannt herein. Geprüft wird nur das Finden der Worte, nicht, wann er von sich aus redet.
"fremd": Bei jeder Satzart wird die Hälfte der Dinge beim Lernen nie genannt und nur geprüft.
Eingestellt an 1001-1012, 11 Fassungen: fremd 1003/1155 (87 %), gesagt richtig 97,9 %, Stufe 1 neu 138/192 mit und ohne.

1. **Hauptfrage:** fremde Paare aus Satzart und Ding mindestens 80 % richtig (von allen, Schweigen zählt als falsch).
2. Mindestens 90 % der gesagten Sätze richtig, höchstens 3 % meinen eine andere Situation.
3. In mindestens 16 von 19 Satzarten mindestens 70 % richtig (bekannt und fremd zusammen). Bei Farben ("der ball ist rot") ist ein Verfehlen zu erwarten.
4. Stufe 1 hält: neue Verbindungen mindestens 70 % und höchstens 2 Punkte schlechter als "ohne", gesagte Sätze höchstens 2 Punkte schlechter.
5. Bei fremden Paaren mindestens 10 Punkte besser als der Zähler.
7196fa94ce4a9b67d134a23469c3a1f0670c8f0bb772822525c16f537fedc796  kortex/sprachteil.py
0634138f5bbaff0b32b267de25a01908adb686a4b0392bec6decccb393b2d530  kortex/gespraech.py
034eb661a48804fabc76cbfe769f6af6bd4474730601d5c615bd078132cd908c  pruefen/stufe2.py
b1b8a24aeb49ec0337e23aa91ca1dc5eb238ca66ca90c5c806e50a966aad8d91  welt/lagen_saetze.json
e4b38207896691f494dcff5a5b9d816b6bce721cae169e115258736830ef9ef4  auswerten_s2.py
652e0947a2a07751d12ac1ebe8f732c920e38552bb3daa74c064996502010200  auswerten_s2.py   (mit Hürdenrechnung)

## Ergebnis (29.12.2026 17:23, 72 Leben, einmal gemessen, Saaten verbraucht): 4 von 5 gehalten, Hürde 4 VERFEHLT
72 Leben
bekommt|selbst       netz bekannt 410/444 92%    fremd 637/669 95%    meint anderes   0   zähler 221/444 50%    155/669 23%
farbe|alle           netz bekannt 197/714 28%    fremd 36/144 25%     meint anderes   0   zähler 0/714 0%       0/144 0%
gibt|selbst          netz bekannt 408/471 87%    fremd 583/639 91%    meint anderes   0   zähler 233/471 49%    113/639 18%
hunger|du            netz bekannt 68/72 94%      fremd 0/0 0%         meint anderes   0   zähler 72/72 100%     0/0 0%
hunger|selbst        netz bekannt 71/72 99%      fremd 0/0 0%         meint anderes   0   zähler 72/72 100%     0/0 0%
liegt_auf|alle       netz bekannt 452/550 82%    fremd 458/602 76%    meint anderes   0   zähler 206/550 37%    175/602 29%
liegt_in|alle        netz bekannt 529/593 89%    fremd 478/559 86%    meint anderes   0   zähler 204/593 34%    160/559 29%
liegt_neben|alle     netz bekannt 264/316 84%    fremd 728/836 87%    meint anderes   0   zähler 72/316 23%     227/836 27%
müde|du              netz bekannt 68/72 94%      fremd 0/0 0%         meint anderes   0   zähler 72/72 100%     0/0 0%
müde|selbst          netz bekannt 71/72 99%      fremd 0/0 0%         meint anderes   0   zähler 72/72 100%     0/0 0%
sucht|du             netz bekannt 511/582 88%    fremd 497/535 93%    meint anderes   0   zähler 291/582 50%    247/535 46%
sucht|selbst         netz bekannt 523/585 89%    fremd 497/524 95%    meint anderes   0   zähler 305/585 52%    252/524 48%
weh|du               netz bekannt 72/72 100%     fremd 0/0 0%         meint anderes   0   zähler 72/72 100%     0/0 0%
weh|selbst           netz bekannt 72/72 100%     fremd 0/0 0%         meint anderes   0   zähler 72/72 100%     0/0 0%
will|du              netz bekannt 780/874 89%    fremd 193/241 80%    meint anderes   0   zähler 395/874 45%    114/241 47%
will|selbst          netz bekannt 730/874 84%    fremd 176/241 73%    meint anderes   0   zähler 400/874 46%    112/241 46%
will_nicht|du        netz bekannt 331/373 89%    fremd 686/745 92%    meint anderes   0   zähler 246/373 66%    347/745 47%
will_nicht|selbst    netz bekannt 322/366 88%    fremd 679/756 90%    meint anderes   0   zähler 236/366 64%    346/756 46%
zeigt|alle           netz bekannt 510/609 84%    fremd 427/509 84%    meint anderes   0   zähler 258/609 42%    225/509 44%
alles 6389/7783 82% 6075/7000 87% gesagt richtig 98.4% meint anderes 0.0% zähler 3499/7783 45% 2473/7000 35%
Stufe 1 ohne  gesagt richtig 93.7% von allen 75.4% neu 846/1196 70.7% falsch 0.60%
Stufe 1 mit   gesagt richtig 91.8% von allen 73.4% neu 763/1196 63.8% falsch 0.68%
1 fremd >= 80 % gehalten
2 gesagt richtig, meint nichts anderes gehalten
3 Satzarten (18 von 19) gehalten
4 Stufe 1 hält VERFEHLT
5 besser als Zählen gehalten

Ein gemeinsames Netz für beides verdrängt die Erzählungen. Vorschlag: zwei kleine Sprachteile, einer erzählt Vergangenes (S1, wie gemessen), einer spricht über das, was gerade ist (diese Fassung).
Dann hört der erste keine Situationen und bleibt wie "ohne". Beide Hälften sind einzeln an frischen Leben gemessen, das Zusammenspiel im selben Leben noch nicht.
Die Datei auswerten_s2.py wurde vor der Messung einmal um die Hürdenrechnung erweitert, darum zwei Prüfsummen.
