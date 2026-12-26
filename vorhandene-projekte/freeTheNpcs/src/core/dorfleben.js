// Einstellung „Dorfleben“: ruhig (bisheriges Tempo, Standard im Kern, bitgleich) oder lebhaft.
// Lebhaft heißt: Bewohner reden öfter miteinander, Gespräche prägen Zuneigung und Vertrautheit stärker (in beide Richtungen),
// und Wünsche, Vorhaben und Ziele kommen früher auf. Es gibt keine eingestreuten Ereignisse: alles bleibt Folge dessen, was Bewohner wollen.
export const lebhaft = (state) => state.settings?.dorfleben === 'lebhaft';
// Lebhaft gehen die Wege schneller (2,5-fach) und eine Mahlzeit dauert etwa eine Dreiviertelstunde statt zwei Stunden; so bleibt mehr vom Tag zum Leben.
export const LEBHAFT = { gehen: 2.5, essen: 2, talkPause: 150, talkChance: 2, fade: 0.5, moodBonus: 1.5, chemie: 0.5, trust: 1.8, affection: 2.2, familiarity: 1.6, wishBonus: 0.08, wishWait: 1, goalPause: 1, goalBonus: 0.1 };
