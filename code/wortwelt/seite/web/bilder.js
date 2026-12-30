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
  const hof = {
    stein: () => p("M-20 0Q-24-14-12-22Q2-30 14-20Q24-10 20 0Z", "#9a98a3") + licht("M-12-18q6-6 13-4q-8 2-9 7z"),
    brot: () => p("M-22 0Q-28-20-14-22H14Q28-20 22 0Z", "#d79a55") + `<path class="s" d="M-10-20l5 9M0-21l5 9M10-20l5 9" fill="none"/>`,
    karotte: () => p("M-24-4Q0-22 14-18Q20-12 14-6Q-2-2-24-4Z", "#f58a1f") + p("M14-14l12-10l-2 9l9-1l-9 6l6 5l-14-2z", "#3f9a48"),
    ei: () => p("M0-28C10-28 15-14 13-8C11 2-11 2-13-8C-15-14-10-28 0-28Z", "#fff6e2"),
    blume: () => `<path class="s" d="M0 0V-24" fill="none" style="stroke:#2c7a3a;stroke-width:4"/>` + p("M0-6q12-10 14-1q-6 6-14 1z", "#3f9a48") + [[0, -42], [10, -34], [6, -23], [-6, -23], [-10, -34]].map(([x, y]) => k(x, y, 7, "#f06aa8")).join("") + k(0, -32, 6, "#ffd21f"),
    schaufel: () => r(-3, -56, 6, 36, HOLZ, 1) + r(-9, -62, 18, 7, HOLZ) + p("M-12-24H12V-10Q8 0 0 2Q-8 0-12-10Z", "#8d93a3"),
    eimer: () => p("M-16-28Q0-50 16-28", "none") + p("M-18-28H18L13 0H-13Z", "#a9b4c4") + `<ellipse class="s" cx="0" cy="-28" rx="18" ry="5" fill="#4f9be0"/>`,
    stock: () => p("M-28-4L20-20L24-28L27-19L31-17L24-14L-26 1Z", "#8a5a34"),
    kuchen: () => r(-22, -18, 44, 18, "#f7e2c0", 4) + p("M-22-16Q-22-28-14-28H14Q22-28 22-16Q16-8 11-16Q5-8 0-16Q-6-8-11-16Q-17-8-22-16Z", "#f29ab4") + k(0, -32, 5, "#e5281f"),
    holz: () => r(-22, -20, 42, 20, "#a06a3c", 8) + `<ellipse class="s" cx="18" cy="-10" rx="7" ry="10" fill="#e8bd86"/><ellipse class="s" cx="18" cy="-10" rx="3" ry="5" fill="none"/>`,
    baum: () => p("M-10 0L-7-60H7L10 0Z", "#8a5a34") + p("M-14-52Q-46-50-42-80Q-52-108-24-114Q-14-140 10-132Q36-134 38-108Q54-88 38-70Q32-48 12-54Q0-44-14-52Z", "#3f9a48") + licht("M-28-86q2-16 16-18q-10 8-10 20z"),
    busch: () => p("M-34 0Q-48-16-32-28Q-28-48-8-44Q8-56 22-42Q42-38 36-20Q46-6 34 0Z", "#4aa84a") + [[-18, -20], [2, -30], [18, -14]].map(([x, y]) => k(x, y, 4, "#e5281f")).join(""),
    zaun: () => r(-46, -36, 92, 7, HELL, 1) + r(-46, -17, 92, 7, HELL, 1) + [-40, -14, 12, 38].map(x => p(`M${x - 6} 0V-44L${x}-52L${x + 6}-44V0Z`, HOLZ)).join(""),
    boot: () => r(-3, -78, 5, 54, HOLZ, 1) + p("M6-76L34-34H6Z", "#fff") + p("M-50-26H50Q42 0 26 0H-28Q-44-2-50-26Z", "#c0563f"),
    leiter: () => `<path class="s" d="M-16 0L-10-96M16 0L10-96M-15-14H15M-14-32H14M-13-50H13M-12-68H12M-11-84H11" fill="none" style="stroke:#8a5a34;stroke-width:5"/>`,
    brunnen: () => r(-30, -84, 6, 60, HOLZ, 1) + r(24, -84, 6, 60, HOLZ, 1) + p("M-42-78L0-104L42-78Z", "#c0563f") + r(-34, -34, 68, 34, "#a9a7b4", 4) + `<ellipse class="s" cx="0" cy="-34" rx="34" ry="8" fill="#4f9be0"/><path class="s" d="M-34-17H34M-12-34V-17M12-17V0" fill="none" opacity=".4"/>`,
    kuh: () => [-28, -14, 10, 22].map(x => r(x, -20, 8, 20, "#fff")).join("") + p("M-34-54H28Q34-34 26-18H-30Q-38-34-34-54Z", "#fff") + p("M-24-53Q-8-54-10-40Q-18-32-26-40ZM6-34Q20-40 22-26Q14-16 4-22Z", "#5a3a2c") + p("M-34-50q-8 14-4 24", "none") + p("M22-74l-4-8M42-74l4-8", "none") + r(18, -76, 28, 32, "#fff", 10) + r(20, -56, 26, 14, "#f2a9a0", 7) + auge(26, -66) + auge(38, -66),
    schaf: () => [-18, -8, 6, 14].map(x => r(x, -14, 6, 14, T, 1)).join("") + p("M-26-14Q-38-24-26-34Q-26-48-12-44Q0-54 10-44Q24-46 24-32Q32-20 20-12Q8-6-2-12Q-16-4-26-14Z", "#fff") + p("M16-44Q34-50 36-34Q34-22 24-24Q14-28 16-44Z", "#4a3a42") + `<circle cx="24" cy="-37" r="2.4" fill="#fff"/><circle cx="31" cy="-37" r="2.4" fill="#fff"/>`,
    schwein: () => [-20, -8, 6, 14].map(x => r(x, -12, 7, 12, "#ee93a0", 2)).join("") + p("M-26-26q-10-2-8-10q6-2 6 5", "none") + `<ellipse class="s" cx="-2" cy="-25" rx="27" ry="17" fill="#f7aab4"/>` + p("M12-44l2-9l8 6M30-46l6-6l1 10", "#ee93a0") + k(24, -32, 14, "#f7aab4") + `<ellipse class="s" cx="27" cy="-28" rx="7" ry="5" fill="#ee93a0"/>` + auge(20, -37) + auge(31, -37),
    huhn: () => `<path class="s" d="M-4-8V0M5-8V0" fill="none"/>` + p("M-24-32Q-14-26-4-28Q4-46 14-44Q22-42 20-28Q18-6 0-6Q-22-8-24-32Z", "#fff") + p("M8-44q-1-8 4-6q3-6 6 0q5 0 2 7z", "#e5281f") + p("M21-38l9 4l-9 3z", "#ffb01f") + auge(15, -37),
    pferd: () => [-28, -16, 8, 20].map(x => r(x, -30, 8, 30, "#8a5230", 2)).join("") + p("M-32-56q-14 8-10 30", "none") + p("M-34-58H14L26-92Q42-96 52-74Q50-66 40-70L30-30H-30Q-38-44-34-58Z", "#a5653a") + p("M26-94Q12-84 8-56L18-58Q22-78 32-92Z", "#4a2a1c") + p("M30-93l2-9l7 8z", "#a5653a") + auge(38, -82),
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
  // Leute mit eigenem Namen: an Haar und Größe bleiben sie zu erkennen, die Kleider wechseln
  const HAARE = ["#6b3a1e", "#2e2320", "#d9a441", "#b5522b", "#8a6a4a"];
  const person = d => {
    const n = [...d.name].reduce((s, c) => s * 31 + c.charCodeAt(0) >>> 0, 7), f = HAARE[n % 5], frau = d.g === "f", lang = frau && n % 3;
    const haar = y => frau
      ? (lang ? p(`M-18 ${y + 14}Q-24 ${y - 20} 0 ${y - 20}Q24 ${y - 20} 18 ${y + 14}Q16 ${y - 6} 4 ${y - 9}Q-12 ${y - 6}-18 ${y + 14}Z`, f) : k(-19, y - 2, 6, f) + k(19, y - 2, 6, f) + p(`M-17 ${y}Q-18 ${y - 20} 0 ${y - 20}Q18 ${y - 20} 17 ${y}Q4 ${y - 12}-17 ${y}Z`, f))
      : p(`M-17 ${y - 3}Q-16 ${y - 21} 0 ${y - 20}Q16 ${y - 21} 17 ${y - 3}Q${n % 2 ? 6 : -6} ${y - 13}-17 ${y - 3}Z`, f);
    return mensch(haar, d.kleid, d.sorte === "kind" ? 44 : frau ? 64 : 74);
  };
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
  const HOEHE = { bett: 30, tisch: 52, kiste: 50, korb: 36, schrank: 108, ofen: 74, lampe: 104, baum: 120, busch: 44, zaun: 46, boot: 28, leiter: 90, brunnen: 38 }, DRIN = { bett: 26, tisch: 50, kiste: 40, korb: 32, schrank: 50, ofen: 30, lampe: 70, baum: 70, busch: 22, zaun: 24, boot: 22, leiter: 48, brunnen: 34 };
  // steht über dem, der traurig ist; sichtbar nur mit der Klasse "traurig"
  const KOPF = { kuh: 90, schaf: 62, schwein: 62, huhn: 60, pferd: 108, hund: 60, katze: 66, vogel: 44, mama: 112, papa: 122, oma: 118 };
  const kopf = d => KOPF[d.sorte] || { kind: 92, frau: 112, mann: 122 }[d.sorte] || KOPF[d.name];
  const wolke = d => kopf(d) ? `<g class="wolke" transform="translate(0-${d.du ? 118 : kopf(d)})"><path class="s" d="M-15 0Q-24-1-22-9Q-19-16-11-14Q-7-23 3-20Q11-19 12-12Q22-13 21-5Q20 0 14 0Z" fill="#aeb6c9"/><path d="M-10 4l-2 6M0 4l-2 6M10 4l-2 6" stroke="#2453e6" stroke-width="2.4" stroke-linecap="round"/></g>` : "";
  return { wolke, male: d => d.art === "kulisse" ? kulisse[d.name](d) : spiel[d.name] ? `<g transform="scale(${d.gross === false && d.art !== "neu" ? .68 : 1.12})">${spiel[d.name](FARBE[d.farbe])}</g>` : d.kleid ? person(d) : (hof[d.name] || andere[d.du ? "du" : d.sorte || d.name])(), HOEHE, DRIN };
})();
