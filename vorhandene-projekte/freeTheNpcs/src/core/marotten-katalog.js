// Katalog der kleinen Eigenheiten (Daten). Jede hat eine echte kleine Wirkung (siehe marotten.js und talk-mensch2.js).
// name: wie der Inspektor sie nennt, merkt: was andere bemerken, neck: Sticheleien in der Plauderei ({L} = Angesprochene Person),
// gegen: unvereinbare Eigenheiten, wirkung: kurze Beschreibung der Wirkung (für den Inspektor).
export const MAROTTEN = [
  { id: 'unpuenktlich', name: 'kommt immer zu spät', merkt: (N) => `dass ${N} immer zu spät kommt`, wirkung: 'erscheint zu Verabredungen einige Minuten später',
    neck: ['Na, {L}, auch schon da?', 'Pünktlich ist anders, {L}.', 'Ich habe schon fast die Hoffnung aufgegeben, {L}.'] },
  { id: 'traeumer', name: 'trödelt gern', merkt: (N) => `dass ${N} nie in die Gänge kommt`, wirkung: 'bleibt nach einer Beschäftigung noch eine Weile sitzen',
    neck: ['Du hast es wieder nicht eilig, {L}.', 'Immer mit der Ruhe, {L}, was?', 'Schön gemächlich, {L}.'] },
  { id: 'brummer', name: 'summt bei der Arbeit', merkt: (N) => `dass ${N} bei der Arbeit vor sich hin summt`, wirkung: 'hebt bei der Arbeit die eigene Laune und beeinflusst die Nachbarn',
    neck: ['Dein Summen höre ich bis hierher, {L}.', 'Was war das für eine Melodie, {L}?', 'Du summst schon wieder, {L}.'] },
  { id: 'sammler', name: 'sammelt etwas Bestimmtes', merkt: (N) => `dass ${N} etwas sammelt`, wirkung: 'freut sich über Stücke der eigenen Sammlung und fragt andere danach',
    neck: ['Und, {L}, wie läuft die Sammlung?', 'Hast du wieder etwas für deine Sammlung gefunden, {L}?', 'Dein Sammeleifer ist beachtlich, {L}.'] },
  { id: 'erzaehler', name: 'erzählt dieselbe Geschichte immer wieder', merkt: (N) => `dass ${N} immer dieselbe Geschichte erzählt`, wirkung: 'erzählt immer wieder die eigene Lieblingsgeschichte',
    neck: ['Erzähl bitte nicht wieder die Geschichte, {L}.', 'Die Geschichte kenne ich schon, {L}.', 'Du und deine Geschichte, {L}.'] },
  { id: 'plappermaul', name: 'hält Stille nicht aus', merkt: (N) => `dass ${N} Stille nicht aushält`, wirkung: 'fängt früher eine Plauderei an und sucht öfter Gesellschaft',
    neck: ['Du schweigst wirklich nie, {L}.', 'Mal fünf Minuten schweigen, {L}?', 'Dir fällt immer etwas zu sagen ein, {L}.'] },
  { id: 'aberglaeubisch', name: 'ist abergläubisch', merkt: (N) => `dass ${N} an einem bestimmten Wochentag Pech vermutet`, wirkung: 'geht an einem Unglückstag weniger raus und ist schlechter drauf',
    neck: ['Hoffentlich ist heute kein Unglückstag für dich, {L}.', 'Klopf auf Holz, {L}, ja?', 'Du und deine Glückstage, {L}.'] },
  { id: 'selbstlacher', name: 'lacht über die eigenen Witze', merkt: (N) => `dass ${N} über die eigenen Witze lacht`, wirkung: 'lacht über die eigenen Witze; das steckt an oder nervt',
    neck: ['Du lachst schneller als ich zuhören kann, {L}.', 'War das ein Witz, {L}?', 'Gut, dass du dich selbst so lustig findest, {L}.'] },
  { id: 'empfindlich', name: 'ist schnell verlegen', merkt: (N) => `dass ${N} schnell verlegen wird`, wirkung: 'meidet nach einem Missgeschick einen Tag lang die Zeugen',
    neck: ['Jetzt werd nicht gleich rot, {L}.', 'Du wirst schon wieder verlegen, {L}.', 'Keine Sorge, {L}, das merkt keiner.'] },
  { id: 'unrastig', name: 'langweilt sich schnell', merkt: (N) => `dass ${N} sich schnell langweilt`, wirkung: 'wird vom Immergleichen rasch müde und probiert dann etwas Neues',
    neck: ['Schon wieder was Neues, {L}?', 'Dir wird auch schnell langweilig, {L}.', 'Bleib doch mal bei einer Sache, {L}.'] },
  { id: 'ordentlich', name: 'ist ordentlich', merkt: (N) => `dass ${N} alles ordentlich hält`, wirkung: 'arbeitet ein wenig sorgfältiger und ertragreicher',
    neck: ['Bei dir liegt auch alles am rechten Platz, {L}.', 'Du räumst sogar auf, wenn niemand hinsieht, {L}.', 'So ordentlich wie du bin ich nie, {L}.'] },
  { id: 'namensvergesser', name: 'vergisst Namen', merkt: (N) => `dass ${N} Namen durcheinanderbringt`, wirkung: 'nennt manchmal den falschen Namen und verbessert sich',
    neck: ['Ich heiße {L}, falls du es vergessen hast.', 'Na, wie heiße ich heute, {L}?', 'Namen sind nicht deine Stärke, {L}.'] },
  { id: 'fruehvogel', name: 'ist ein Frühaufsteher', merkt: (N) => `dass ${N} schon früh munter ist`, wirkung: 'morgens voller Tatendrang, abends früh müde', gegen: ['nachteule'],
    neck: ['Du bist ja schon wieder vor allen wach, {L}.', 'Morgens bist du nicht zu bremsen, {L}.', 'Früh aufstehen ist deine Leidenschaft, {L}.'] },
  { id: 'nachteule', name: 'ist eine Nachteule', merkt: (N) => `dass ${N} abends erst richtig wach wird`, wirkung: 'abends lange wach und gesellig, morgens schlechter drauf', gegen: ['fruehvogel'],
    neck: ['Du siehst aus, als wärst du die halbe Nacht wach gewesen, {L}.', 'Am Morgen bist du nicht ansprechbar, {L}.', 'Abends blühst du auf, {L}.'] },
  { id: 'unterbrecher', name: 'fällt anderen ins Wort', merkt: (N) => `dass ${N} anderen ins Wort fällt`, wirkung: 'unterbricht das Gegenüber; das nervt oder wird belächelt',
    neck: ['Lass mich bitte ausreden, {L}.', 'Du unterbrichst mich schon wieder, {L}.', 'Darf ich den Satz noch beenden, {L}?'] },
  { id: 'regenfreund', name: 'liebt Regen', merkt: (N) => `dass ${N} Regen mag`, wirkung: 'geht auch bei Regen hinaus und ist bei Regen gut gelaunt',
    neck: ['Bei dem Regen strahlst du wieder, {L}.', 'Du hast sicher keinen Schirm dabei, {L}.', 'Pfützen sind dein Revier, {L}.'] },
];
export const MAROTTE = Object.fromEntries(MAROTTEN.map((m) => [m.id, m]));
export const SAMMELN = ['Blumen', 'Zeichnung', 'Kuchen', 'Fisch'];
export const GESCHICHTEN = [
  'wie ich einmal im Nebel den Heimweg nicht fand', 'wie mir der Bäcker ein Brötchen zu viel eingepackt hat',
  'von dem Regentag, an dem ich bis auf die Haut nass wurde', 'wie ich als Kind einen Fisch gefangen habe, so groß',
];
