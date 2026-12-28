// Zeichnungen. Jedes Ding steht mit der Unterkante auf y = 0 und ist um x = 0 zentriert.
const BILDER = (() => {
  const T = "#24121b", HOLZ = "#b9774a", HELL = "#e0a873", HAUT = "#f2c19b";
  const FARBE = { rot: "#e5281f", blau: "#2453e6", "grün": "#23a53c", gelb: "#ffd21f", "weiß": "#ffffff" };
  const auge = (x, y) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${T}"/>`;
  const p = (d, f) => `<path class="s" d="${d}" fill="${f}"/>`, r = (x, y, w, h, f, rx = 3) => `<rect class="s" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
  const k = (x, y, a, f) => `<circle class="s" cx="${x}" cy="${y}" r="${a}" fill="${f}"/>`, licht = d => `<path d="${d}" fill="#fff" opacity=".45"/>`;
  const spiel = {
    ball: c => k(0, -18, 18, c) + `<path class="s" d="M-17-22Q0-10 17-22M0-36Q-9-18 0 0" fill="none"/>` + licht("M-11-26q3-7 9-7q-6 4-6 9z"),
    apfel: c => p("M0-30C-8-36-20-30-18-16C-17-5-8 1 0-2C8 1 17-5 18-16C20-30 8-36 0-30Z", c) + p("M0-30q0-6 3-9", "none") + p("M3-36q7-6 12-1q-6 6-12 1z", "#5aa845") + licht("M-12-24q2-5 6-5q-4 4-3 9z"),
    banane: c => p("M-20-24C-16-4 6 4 21-14L17-19C5-8-9-12-14-27Z", c) + p("M-20-24l-1-6l5 0l2 3z", "#7a5a2a"),
    keks: c => k(0, -16, 16, c) + [[-6, -21], [5, -23], [7, -11], [-3, -9], [-10, -13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${T}"/>`).join(""),
    tasse: c => p("M13-24q14 0 10 10q-3 7-12 6", "none") + p("M-15-28H15L12-2Q0 2-12-2Z", c) + `<ellipse class="s" cx="0" cy="-28" rx="15" ry="4" fill="#7a4a3a"/>`,
    buch: c => p("M-20-28L16-28L20-24V0H-16L-20-4Z", c) + p("M-16-24H20V0H-16Z", c) + r(-9, -19, 20, 8, "#fff", 1),
    puppe: c => p("M-12-18L0-24L12-18L15 0H-15Z", c) + p("M-10-30q-4 12-1 14M10-30q4 12 1 14", "none") + k(0, -30, 10, HAUT) + p("M-10-30q0-13 10-13q10 0 10 13q-10-7-20 0z", "#7a4320") + auge(-4, -28) + auge(4, -28),
    schuh: c => p("M-20-26H-6L0-14Q20-14 21-4H-20Z", c) + r(-21, -5, 43, 5, "#fff", 2) + `<path class="s" d="M-7-20l6-3M-4-15l6-3" fill="none"/>`,
    "löffel": c => p("M-22-5L2-13L4-8L-20-1Z", c) + `<ellipse class="s" cx="12" cy="-13" rx="12" ry="8" transform="rotate(-20 12-13)" fill="${c}"/>`,
    "mütze": c => p("M-18-8Q-18-32 0-32Q18-32 18-8Z", c) + r(-21, -10, 42, 10, c, 5) + k(0, -34, 5, "#fff"),
    klotz: c => p("M-16-24L-8-32H20V-8L12 0", c) + r(-16, -24, 28, 24, c, 1) + `<path class="s" d="M12-24L20-32" fill="none"/>`,
    auto: c => p("M-24-6V-16L-14-18L-8-29H10L17-17L24-15V-6Z", c) + p("M-9-18L-5-25H0V-18ZM4-18V-25H8L12-18Z", "#d5ecff") + k(-13, -5, 5, T) + k(13, -5, 5, T),
    turm: c => r(-15, -18, 30, 18, c, 1) + r(-12, -36, 24, 18, c, 1) + r(-9, -52, 18, 16, c, 1),
    haus: c => r(-19, -24, 38, 24, c, 1) + p("M-24-24L0-44L24-24Z", c) + r(-5, -14, 10, 14, "#7a4a28", 1) + r(8, -18, 7, 7, "#fff", 1),
    "unbekanntes ding": c => p("M-18 0L-13-22L-22-34L-7-29L0-42L7-29L22-34L13-22L18 0L8-6L0 0L-8-6Z", c) + k(0, -18, 6, "#fff") + `<path d="M-10-10h20" class="s"/>`,
  };
  const andere = {
    bett: () => r(-46, -58, 8, 58, HOLZ) + r(38, -36, 8, 36, HOLZ) + r(-40, -28, 80, 18, "#fff") + p("M-14-30H40V-10H-14Z", "#6fa8dc") + r(-36, -38, 24, 12, "#fff", 6),
    tisch: () => r(-36, -44, 7, 44, HOLZ) + r(29, -44, 7, 44, HOLZ) + r(-44, -52, 88, 10, HELL),
    kiste: () => p("M-36-44L-28-54H40L36-44Z", HOLZ) + r(-36, -44, 72, 44, HELL) + `<path class="s" d="M-36-22H36M-20-44V0M20-44V0" fill="none"/>` + r(-6, -40, 12, 9, "#ddd"),
    korb: () => p("M-26-34Q0-74 26-34", "none") + p("M-34-36H34L26 0H-26Z", "#d8a24f") + `<path class="s" d="M-32-24H32M-29-12H29M-14-36L-11 0M14-36L11 0M0-36V0" fill="none" opacity=".55"/>`,
    schrank: () => r(-38, -108, 76, 104, HOLZ) + r(-33, -102, 31, 92, HELL) + r(2, -102, 31, 92, HELL) + k(-7, -56, 2.5, T) + k(7, -56, 2.5, T),
    ofen: () => r(24, -112, 12, 40, "#555") + r(-34, -74, 68, 74, "#6b6470") + r(-23, -48, 46, 32, T) + p("M-14-18Q-18-32-6-42Q-6-32 0-34Q6-40 4-46Q18-34 14-18Z", "#ff8a1f") + p("M-6-18Q-8-26 0-31Q7-25 6-18Z", "#ffd21f"),
    lampe: () => r(-3, -78, 6, 74, "#777", 0) + r(-18, -6, 36, 6, "#777") + p("M-14-104H14L26-72H-26Z", "#ffe27a"),
    hund: () => p("M-24-28q-14-6-10-16", "none") + r(-22, -14, 7, 14, "#a86a3d") + r(8, -14, 7, 14, "#a86a3d") + p("M-26-32Q-26-36-18-36H14V-10H-22Q-26-10-26-20Z", "#c98650") + k(18, -38, 14, "#c98650") + p("M8-48Q2-46 5-30Q12-32 13-46Z", "#7a4a28") + auge(18, -41) + `<ellipse cx="31" cy="-36" rx="4" ry="3" fill="${T}"/>`,
    katze: () => p("M-22-12Q-38-20-30-40", "none") + p("M-24 0Q-26-28-4-28H10V0Z", "#8c8494") + p("M2-46L4-58L13-50H21L29-58L30-40Q30-26 16-26Q2-26 2-42Z", "#8c8494") + auge(11, -41) + auge(21, -41) + `<path class="s" d="M14-35l2 2l2-2" fill="none"/>`,
    vogel: () => p("M-24-20L-8-24L-8-12Z", "#2b78b8") + `<ellipse class="s" cx="4" cy="-20" rx="16" ry="13" fill="#3f9be0"/>` + p("M18-24L29-19L18-16Z", "#ffb01f") + auge(12, -24) + `<path class="s" d="M0-7V0M7-7V0" fill="none"/>`,
  };
  const mensch = (haar, kleid, h, bart) => p(`M-20 0L-16-${h}Q0-${h + 14} 16-${h}L20 0Z`, kleid) + p(`M-15-${h - 4}Q-27-${h - 22}-22-${h - 40}M15-${h - 4}Q27-${h - 22} 22-${h - 40}`, "none") + k(0, -h - 20, 17, HAUT) + haar(-h - 20) + auge(-6, -h - 19) + auge(6, -h - 19) + `<path class="s" d="M-5-${h + 10}q5 5 10 0" fill="none"/>` + (bart || "");
  andere.mama = () => mensch(y => p(`M-18 ${y + 12}Q-24 ${y - 20} 0 ${y - 20}Q24 ${y - 20} 18 ${y + 12}Q16 ${y - 6} 4 ${y - 9}Q-12 ${y - 6}-18 ${y + 12}Z`, "#6b3a1e"), "#2453a6", 66);
  andere.papa = () => mensch(y => p(`M-17 ${y - 3}Q-16 ${y - 20} 0 ${y - 20}Q16 ${y - 20} 17 ${y - 3}Q0 ${y - 13}-17 ${y - 3}Z`, "#2e2320"), "#f3f0ea", 76);
  andere.oma = () => mensch(y => k(0, y - 20, 8, "#dcd6e0") + p(`M-18 ${y + 3}Q-20 ${y - 18} 0 ${y - 18}Q20 ${y - 18} 18 ${y + 3}Q8 ${y - 9}-18 ${y + 3}Z`, "#dcd6e0") + `<circle cx="-6" cy="${y + 1}" r="5" fill="none" class="s"/><circle cx="6" cy="${y + 1}" r="5" fill="none" class="s"/>`, "#8a3f7c", 58);
  // die Figur des Menschen, der die Seite benutzt: eine junge Frau in Pulli und Jeans
  const HAAR = "#8a4a22", STRICH = `stroke="${T}" stroke-width="1.6" stroke-linecap="round" fill="none"`;
  andere.du = () => p("M-15-104C-27-96-19-82-25-70C-29-60-21-52-13-55L13-55C21-52 29-60 25-70C19-82 27-96 15-104Z", HAAR)
    + p("M-12-36L-11-4H-2L0-26L2-4H11L12-36Z", "#3f6cb0") + p("M-13 0q0-6 6-6h5v6zM13 0q0-6-6-6h-5v6z", "#fff")
    + p("M-14-62Q-22-50-18-33L-13-34L-12-46ZM14-62Q22-50 18-33L13-34L12-46Z", "#ffc83d") + k(-15.5, -31, 3, HAUT) + k(15.5, -31, 3, HAUT)
    + p("M-14-62Q-7-67 0-67Q7-67 14-62L12-46L13-33H-13L-12-46Z", "#ffc83d") + p("M-4-74V-66Q0-61 4-66V-74Z", HAUT)
    + p("M-14-90C-14-78-7-70 0-70C7-70 14-78 14-90C14-103-14-103-14-90Z", HAUT)
    + p("M-15-84C-20-106-8-112 1-111C14-111 19-101 15-84C14-93 9-98 3-101C-2-95-10-93-15-84Z", HAAR) + `<path d="M-10-103q5-5 11-5" stroke="#c98650" stroke-width="2.2" stroke-linecap="round" fill="none"/>`
    + `<ellipse cx="-5.5" cy="-85" rx="2" ry="2.7" fill="${T}"/><ellipse cx="5.5" cy="-85" rx="2" ry="2.7" fill="${T}"/><circle cx="-4.8" cy="-86" r=".8" fill="#fff"/><circle cx="6.2" cy="-86" r=".8" fill="#fff"/><path d="M-9.5-87.500q1.500-2.500 5-2M9.500-87.500q-1.500-2.500-5-2" ${STRICH}/>`
    + `<circle cx="-9" cy="-80" r="2.4" fill="#f08a7c" opacity=".6"/><circle cx="9" cy="-80" r="2.4" fill="#f08a7c" opacity=".6"/><path d="M-3.500-77.500Q0-74 3.500-77.500Q0-78.500-3.500-77.500Z" fill="#c8384a"/>`;
  andere.kortex = () => r(-15, -8, 11, 8, T) + r(4, -8, 11, 8, T) + p("M-20-8V-36Q-20-44-12-44H12Q20-44 20-36V-8Z", "#0fb5ae") + p("M20-32Q32-30 30-18M-20-32Q-32-30-30-18", "none") + p("M0-84V-92", "none") + k(0, -95, 4, "#ffd21f") + r(-27, -84, 54, 42, "#12d0c8", 14) + r(-20, -76, 40, 25, "#0b3b45", 9) + `<circle cx="-8" cy="-64" r="4.5" fill="#fff"/><circle cx="8" cy="-64" r="4.5" fill="#fff"/><path d="M-5-56q5 4 10 0" stroke="#fff" stroke-width="2" fill="none"/>`;
  const kulisse = {
    block: () => p("M-19-39L-12-46H26L19-39Z", "#d9b48a") + p("M19-39L26-46V-7L19 0Z", "#8f6238") + r(-19, -39, 38, 39, "#b98350", 1) + `<path d="M-13-28h9M2-14h11M-9-9h6" class="s" opacity=".4"/>`,
    loch: () => `<ellipse class="s" cx="0" cy="0" rx="32" ry="10" fill="#3a2028"/>` + p("M30 4Q38-10 48 4Z", "#7a4a28"),
    lippe: () => `<path d="M-32 0A32 10 0 0 0 32 0V64H-32Z" style="fill:var(--boden)"/><path d="M-32 0A32 10 0 0 0 32 0" class="s" fill="none"/>`,
    leiter: d => `<path class="s" d="M-16 0V-${d.h + 12}M16 0V-${d.h + 12}${Array.from({ length: Math.floor(d.h / 13) }, (_, i) => `M-16-${13 * i + 9}H16`).join("")}" fill="none" style="stroke:#7a4a28;stroke-width:5"/>`,
  };
  const HOEHE = { bett: 30, tisch: 52, kiste: 50, korb: 36, schrank: 108, ofen: 74, lampe: 104 }, DRIN = { bett: 26, tisch: 50, kiste: 40, korb: 32, schrank: 50, ofen: 30, lampe: 70 };
  // steht über dem, der traurig ist; sichtbar nur mit der Klasse "traurig"
  const KOPF = { hund: 60, katze: 66, vogel: 44, mama: 112, papa: 122, oma: 118 };
  const wolke = d => KOPF[d.name] ? `<g class="wolke" transform="translate(0-${d.du ? 118 : KOPF[d.name]})"><path class="s" d="M-15 0Q-24-1-22-9Q-19-16-11-14Q-7-23 3-20Q11-19 12-12Q22-13 21-5Q20 0 14 0Z" fill="#aeb6c9"/><path d="M-10 4l-2 6M0 4l-2 6M10 4l-2 6" stroke="#2453e6" stroke-width="2.4" stroke-linecap="round"/></g>` : "";
  return { wolke, male: d => kulisse[d.name] ? kulisse[d.name](d) : spiel[d.name] ? `<g transform="scale(${d.gross === false && d.art !== "neu" ? .68 : 1.12})">${spiel[d.name](FARBE[d.farbe])}</g>` : andere[d.du ? "du" : d.name](), HOEHE, DRIN };
})();
