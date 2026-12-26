// Die Welt: Orte, Häuser und Zeitrechnung. Keine Darstellung, nur Daten.
export const W = 960;
export const H = 600;

export const PLACES = {
  baeckerei: { x: 60, y: 40, w: 150, h: 90, label: 'Bäckerei', col: '#c98a4b', door: { x: 135, y: 140 } },
  buero: { x: 740, y: 40, w: 180, h: 100, label: 'Büro', col: '#6f84a8', door: { x: 830, y: 150 } },
  platz: { x: 350, y: 220, w: 240, h: 150, label: 'Marktplatz', col: '#8c7e63', area: true },
  park: { x: 640, y: 340, w: 290, h: 230, label: 'Park', col: '#4f7d4a', area: true },
};

// Die ersten sechs Häuser stehen seit Beginn; sechs weitere für Paare, Kinder und Zugezogene (bis zu zwölf Bewohner, auch mit gemeinsamen Häusern)
const HOME_SPOTS = [[60, 450], [170, 450], [60, 530], [170, 530], [290, 480], [400, 40], [60, 290], [170, 290], [270, 290], [400, 470], [510, 470], [510, 540]];
export const HOMES = HOME_SPOTS.map(([x, y]) => ({
  x, y, w: 80, h: 56, door: { x: x + 40, y: y + (y < 100 ? 66 : -10) },
}));

export const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const hourOf = (t) => (t / 60) % 24;
export const dayOf = (t) => Math.floor(t / 1440) % 7;
export const fmtTime = (m) =>
  DAYS[Math.floor(m / 1440) % 7] + ' ' +
  String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' +
  String(Math.floor(m % 60)).padStart(2, '0');

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Tagesnummer für Texte: der erste Tag ist Tag 1
export const dayNo = (t) => Math.floor(t / 1440) + 1;
