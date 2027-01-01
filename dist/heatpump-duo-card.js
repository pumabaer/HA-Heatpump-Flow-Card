/*
 * Heatpump Duo Card – Wärmepumpe mit Außen- und Inneneinheit als animiertes Hydraulikschema für Home Assistant
 * https://github.com/pumabaer/ha-heatpump-flow-card
 * MIT License
 */
const CARD_VERSION = "2026.12.9";
const TAG = "heatpump-duo-card";

/* Alte Version im Browser? Vergleicht die eigene Version mit der, die der Marketplace installiert hat (dessen Update-Entität).
   Nur für die über den Marketplace geladene Datei; eine Testkopie unter /local/ hat ihre eigene Version. */
const SCRIPT_URL = (() => { try { return performance.getEntriesByType("resource").map((r) => r.name).find((n) => /heatpump-duo-card[^/?]*\.js/.test(n)) || ""; } catch (e) { return ""; } })();
const FROM_STORE = /\/(hacsfiles|community)\/HA-Heatpump-Flow-Card\//i.test(SCRIPT_URL);
const RELEASES = /github\.com\/pumabaer\/ha-heatpump-flow-card\/releases/i;
let updateId;
const staleVersion = (h) => {
  if (!FROM_STORE || !h?.user?.is_admin || !h.states) return null;
  if (updateId === undefined) updateId = Object.keys(h.states).find((k) => k.startsWith("update.") && RELEASES.test(String(h.states[k].attributes?.release_url || ""))) || null;
  const v = updateId && h.states[updateId]?.attributes?.installed_version;
  const inst = v ? String(v).trim().replace(/^v/i, "") : null;
  return inst && inst !== CARD_VERSION ? inst : null;
};

/* Standard-Entitätsnamen von EMS-ESP (Buderus/Bosch/Nefit …) – jede lässt sich in der Konfiguration überschreiben */
const PRESET = {
  status: "sensor.boiler_compressor_activity",
  power: "sensor.boiler_compressor_current_power",
  heat_output: "sensor.boiler_compressor_power_output",
  compressor: "sensor.boiler_compressor_speed",
  compressor_target: "sensor.boiler_compressor_target_speed",
  pump_primary: "sensor.boiler_circulation_pump_speed",     // PC0
  pump_hc: "binary_sensor.boiler_pc1",                       // PC1
  valve_dhw: "binary_sensor.boiler_dhw_3_way_valve_active",  // VW1
  tc1: "sensor.boiler_heat_carrier_forward_tc1",
  tc0: "sensor.boiler_heat_carrier_return_tc0",
  tc3: "sensor.boiler_condenser_temperature_tc3",
  evap: "sensor.boiler_low_pressure_side_temperature_pl1",
  t0: "sensor.boiler_current_flow_temperature",
  hc_flow: "sensor.boiler_current_flow_temperature",
  hc_target: "number.boiler_selected_flow_temperature",
  dhw_temp: "sensor.boiler_dhw_current_intern_temperature",
  dhw_target: "number.boiler_dhw_selected_temperature",
  room_temp: "sensor.thermostat_hc1_current_room_temperature",
  room_target: "number.thermostat_hc1_selected_room_temperature",
  outside: "sensor.boiler_outside_temperature",
  air_inlet: "sensor.boiler_air_inlet_temperature_tl2",
  aux_heater: "sensor.boiler_aux_heater_level",
  // Kältekreis (optional, erscheint nur wenn vorhanden)
  tr1: "sensor.boiler_compressor_temperature_tr1",
  tr3: "sensor.boiler_refrigerant_temperature_liquid_side_condenser_output_tr3",
  tr4: "sensor.boiler_evaporator_inlet_temperature_tr4",
  tr5: "sensor.boiler_compressor_inlet_temperature_tr5",
  tr6: "sensor.boiler_compressor_outlet_temperature_tr6",
  ph1: "sensor.boiler_high_pressure_side_temperature_ph1",
  ta4: "sensor.boiler_drain_pan_temp_ta4",
};
const REF_KEYS = ["tr1", "tr3", "tr4", "tr5", "tr6", "ph1", "ta4"];

const MODES = {
  heating: { t: "Heizen", bg: "rgba(249,115,22,.18)", fg: "#fb923c" },
  dhw: { t: "Warmwasser", bg: "rgba(239,68,68,.18)", fg: "#f87171" },
  defrost: { t: "Abtauen", bg: "rgba(14,165,233,.18)", fg: "#38bdf8" },
  cooling: { t: "Kühlen", bg: "rgba(59,130,246,.18)", fg: "#60a5fa" },
  idle: { t: "Bereit", bg: "rgba(127,127,127,.16)", fg: "var(--secondary-text-color)" },
};

/* Farbskalen: Vorlauf warm (25–60 °C), Rücklauf kalt (20–45 °C) */
const lerp = (a, b, k) => a.map((v, j) => Math.round(v + (b[j] - v) * k));
function scale(stops, f) {
  for (let i = 1; i < stops.length; i++) if (f <= stops[i][0]) {
    const k = (f - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
    return `rgb(${lerp(stops[i - 1][1], stops[i][1], k).join(",")})`;
  }
  return `rgb(${stops[stops.length - 1][1].join(",")})`;
}
const WARM = [[0, [250, 204, 21]], [0.35, [251, 146, 60]], [0.7, [239, 68, 68]], [1, [190, 18, 60]]];
const COLD = [[0, [99, 102, 241]], [1, [56, 189, 248]]];
const ICE = [[0, [79, 70, 229]], [1, [125, 211, 252]]];
const icy = (t) => (t == null || isNaN(t) ? "#6b7280" : scale(ICE, Math.max(0, Math.min(1, (t + 25) / 40))));
const warm = (t) => (t == null || isNaN(t) ? "#6b7280" : scale(WARM, Math.max(0, Math.min(1, (t - 25) / 35))));
const cold = (t) => (t == null || isNaN(t) ? "#6b7280" : scale(COLD, Math.max(0, Math.min(1, (t - 20) / 25))));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- SVG-Bausteine ---------- */
const pipe = (id, d) => `<g class="pipe off" id="${id}"><path class="ps" d="${d}"/><path class="pt" d="${d}"/><path class="pg" d="${d}"/><path class="pf" d="${d}"/></g>`;
/* Fühler: Punkt auf dem Rohr, Wert und Name daneben (t = oben, b = unten, l = links) */
function sensor(id, x, y, side, name) {
  const pos = { t: [0, -9, "middle", 0, -19], b: [0, 16, "middle", 0, 25], l: [-8, 3.5, "end", -8, -7] }[side];
  return `<g class="sens" transform="translate(${x},${y})"><circle r="4" class="s-dot"/>
    <text class="s-val" id="${id}" x="${pos[0]}" y="${pos[1]}" text-anchor="${pos[2]}"></text>
    ${name ? `<text class="s-name nm" x="${pos[3]}" y="${pos[4]}" text-anchor="${pos[2]}">${name}</text>` : ""}</g>`;
}
const pump = (id, x, y, lbl, ly) => `<g class="pump" id="${id}" transform="translate(${x},${y})">
  <circle r="9" class="pu-bg"/><circle r="6.2" class="pu-ring"/><g class="pu-rot"><path d="M0,-4.6 L4,2.4 L-4,2.4 Z" class="pu-tri"/></g>
  <text y="${ly}" class="c-lbl nm" text-anchor="middle">${lbl}</text></g>`;

const ICON = {
  pv: `<circle r="3.6"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="0" y1="-5.8" x2="0" y2="-7.6" transform="rotate(${a})"/>`).join("")}`,
  battery: `<rect x="-3.8" y="-5.6" width="7.6" height="11.4" rx="1.4"/><rect x="-1.5" y="-7.4" width="3" height="1.8" class="fill"/><rect x="-2" y="-1" width="4" height="4.6" class="fill lvl"/>`,
  grid: `<path d="M-5,7 L-1.6,-7 L1.6,-7 L5,7 M-6,-3 L6,-3 M-3.6,2 L3.6,2"/>`,
};
const SOURCES = [["pv", "PV"], ["battery", "Akku"], ["grid", "Netz"]];

/* Kleine Symbole für die Kopf-Chips (24×24) */
const CHIP_ICON = {
  power: `<path d="M13.5 2 5 13.2h6l-1.2 8.8L19 10.6h-6.2z"/>`,
  heat: `<path d="M12 2.5c.8 3.6 5.5 5.7 5.5 11a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.4 2.6-5.6.1 1.9 1 3 2 3.2C10.8 8 10.6 5.2 12 2.5z"/>`,
  cop: `<path d="M4 17a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="m12 17 4.2-5.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.9"/>`,
  outside: `<path d="M10 4.2a2 2 0 0 1 4 0v9.6a4 4 0 1 1-4 0z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="16.9" r="2"/><path d="M12 9v7" stroke="currentColor" stroke-width="2"/>`,
};

function energySvg(keys) {
  if (!keys.length) return "";
  const xs = keys.map((_, i) => 16 + i * 58);
  const busL = Math.min(xs[0], 82), busR = Math.max(xs[xs.length - 1], 82);
  return `<g class="energy">
    <path class="e-line" d="M${busL},70 L${busR},70 M82,70 L82,96 ${xs.map((x) => `M${x},34 L${x},70`).join(" ")}"/>
    ${keys.map((k, i) => `<path class="e-flow" id="f-${k}" d="M${xs[i]},34 L${xs[i]},70 L82,70 L82,96"/>`).join("")}
    ${keys.map((k, i) => `<g class="src" id="src-${k}" transform="translate(${xs[i]},22)"><circle r="11.5" class="src-bg"/><g class="ico">${ICON[k]}</g>
      <text x="16" y="-2" class="src-lbl">${SOURCES.find((s) => s[0] === k)[1]}</text><text x="16" y="8.5" class="src-val" id="v-${k}">–</text></g>`).join("")}
  </g>`;
}

function schematic(keys) {
  return `<svg viewBox="0 0 480 340" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bufG" x1="0" y1="0" x2="0" y2="1"><stop id="bufTop" offset=".08" stop-color="#f97316"/><stop id="bufBot" offset=".95" stop-color="#3b82f6"/></linearGradient>
    <linearGradient id="dhwG" x1="0" y1="0" x2="0" y2="1"><stop id="dhwTop" offset=".1" stop-color="#ef4444"/><stop id="dhwBot" offset=".95" stop-color="#f59e0b"/></linearGradient>
    <linearGradient id="radG" x1="0" y1="0" x2="0" y2="1"><stop id="radA" offset=".05" stop-color="#f97316"/><stop id="radB" offset=".95" stop-color="#3b82f6"/></linearGradient>
    <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".18" stop-color="#fff" stop-opacity=".3"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
    <linearGradient id="oduG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5f5f4"/><stop offset="1" stop-color="#d6d3d1"/></linearGradient>
    <linearGradient id="iduG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--hp-idu-top)"/><stop offset="1" stop-color="var(--hp-idu-bot)"/></linearGradient>
    <radialGradient id="fanG"><stop offset=".55" stop-color="#1e293b"/><stop offset="1" stop-color="#0f172a"/></radialGradient>
    <radialGradient id="iceG"><stop offset=".35" stop-color="#e0f2fe" stop-opacity="0"/><stop offset=".8" stop-color="#e0f2fe" stop-opacity=".55"/><stop offset="1" stop-color="#f0f9ff" stop-opacity=".9"/></radialGradient>
    <radialGradient id="glowG"><stop offset="0" stop-color="#fb923c" stop-opacity=".55"/><stop offset="1" stop-color="#fb923c" stop-opacity="0"/></radialGradient>
    <filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-opacity=".28"/></filter>
    <clipPath id="tankClip"><rect x="392" y="14" width="76" height="136" rx="11"/></clipPath>
  </defs>

  ${energySvg(keys)}

  <!-- Wand -->
  <line x1="168" y1="84" x2="168" y2="336" class="wall"/>
  <text x="164" y="92" class="wall-t" text-anchor="end">AUSSEN</text>
  <text x="172" y="92" class="wall-t">INNEN</text>

  <!-- Inneneinheit (Gehäuse liegt unter den Rohren) -->
  <rect x="184" y="98" width="140" height="218" rx="12" fill="url(#iduG)" class="idu-body" filter="url(#sh)"/>
  <rect x="244" y="102" width="20" height="3" rx="1.5" class="idu-led"/>
  <text x="254" y="113" text-anchor="middle" class="u-title i-title">Inneneinheit</text>

  <!-- Rohre (in Fließrichtung gezeichnet) -->
  ${pipe("p_tc0", "M254,306 L152,306")}
  ${pipe("p_buf_ret", "M254,240 L254,306")}
  ${pipe("p_dhw_ret", "M454,150 L454,306 L254,306")}
  ${pipe("p_hc_ret", "M344,272 L316,272 L316,228 L286,228")}
  ${pipe("p_hc_flow", "M286,178 L334,178 L334,214 L344,214")}
  ${pipe("p_tc1", "M152,140 L254,140")}
  ${pipe("p_to_buf", "M254,140 L254,160")}
  ${pipe("p_to_dhw", "M254,140 L376,140 L376,24 L392,24")}

  <!-- Außeneinheit -->
  <g class="odu">
    <rect x="22" y="314" width="14" height="8" rx="2" class="foot"/><rect x="128" y="314" width="14" height="8" rx="2" class="foot"/>
    <rect x="12" y="96" width="140" height="220" rx="12" fill="url(#oduG)" class="odu-body" filter="url(#sh)"/>
    <rect x="12" y="96" width="140" height="220" rx="12" fill="url(#gloss)" opacity=".45"/>
    <path d="M24,96 h116 a12,12 0 0 1 12,12 v-4 h-140 v4 a12,12 0 0 1 12,-12z" class="odu-stripe"/>
    <text x="82" y="122" text-anchor="middle" class="u-title">Außeneinheit</text>
    <circle cx="82" cy="182" r="47" class="grille-ring"/>
    <circle cx="82" cy="182" r="43" fill="url(#fanG)"/>
    <g transform="translate(82,182)"><g class="blades">${[0, 72, 144, 216, 288].map((a) => `<path d="M0,0 C7,-9 28,-13 35,-4 C24,0 12,3 0,0 Z" transform="rotate(${a})" class="blade"/>`).join("")}<circle r="6.5" class="hub"/></g></g>
    ${[-33, -22, -11, 0, 11, 22, 33].map((o) => { const w = Math.sqrt(43 * 43 - o * o); return `<line x1="${(82 - w).toFixed(1)}" y1="${182 + o}" x2="${(82 + w).toFixed(1)}" y2="${182 + o}" class="grl"/>`; }).join("")}
    <g id="ice" class="ice">
      <circle cx="82" cy="182" r="43" fill="url(#iceG)" class="ice-fan"/>
      <circle cx="82" cy="182" r="47" class="ice-ring"/>
      ${[[52, 150, 15], [114, 156, 30], [46, 208, 45], [118, 210, 60], [82, 140, 75], [82, 226, 90]].map(([x, y, t]) => `<g transform="translate(${x},${y})" class="iflake" data-t="${t}">${[0, 60, 120].map((a) => `<line x1="0" y1="-5" x2="0" y2="5" transform="rotate(${a})"/>`).join("")}</g>`).join("")}
      <g class="ice-gauge"><text x="141" y="142" text-anchor="middle" class="ig-lbl">EIS</text>
        <rect x="138" y="146" width="6" height="72" rx="3" class="ig-track"/>
        <rect x="138" y="218" width="6" height="0" rx="3" class="ig-fill" id="ig-fill"/>
        <text x="141" y="228" text-anchor="middle" class="ig-val" id="ig-val"></text></g>
    </g>
    <g id="cg" class="cg"><text x="23" y="142" text-anchor="middle" class="ig-lbl">VERD.</text>
      <rect x="20" y="146" width="6" height="72" rx="3" class="ig-track"/>
      <rect x="20" y="218" width="6" height="0" rx="3" class="cg-fill" id="cg-fill"/>
      <path d="M16,0 l-3.5,-2.6 v5.2z M30,0 l3.5,-2.6 v5.2z" class="cg-tgt" id="cg-tgt"/>
      <text x="23" y="228" text-anchor="middle" class="ig-val" id="cg-val"></text></g>
    <g class="frost"><rect x="12" y="96" width="140" height="220" rx="12" class="frost-b"/>
      ${[[50, 150, 1], [112, 160, .8], [82, 196, 1.3], [44, 220, .7], [120, 214, .9]].map(([x, y, s]) => `<g transform="translate(${x},${y}) scale(${s})" class="flake">${[0, 60, 120].map((a) => `<line x1="0" y1="-9" x2="0" y2="9" transform="rotate(${a})"/>`).join("")}</g>`).join("")}</g>
    <text x="82" y="256" text-anchor="middle" class="u-sub2" id="l-ref"></text>
    <text x="82" y="268" text-anchor="middle" class="u-sub2" id="l-air"></text>
    <g id="cop-pill" class="cop-pill"><rect x="52" y="282" width="60" height="18" rx="9"/><text x="82" y="294.5" text-anchor="middle" id="l-cop"></text></g>
  </g>

  <!-- Inneneinheit: Bauteile -->
  <g id="aux" transform="translate(204,140)"><circle r="14" fill="url(#glowG)" class="aux-glow"/><path d="M-11,0 l2.75,-4.5 l2.75,9 l2.75,-9 l2.75,9 l2.75,-9 l2.75,9 l2.75,-9 l2.75,4.5" class="aux"/><text x="-18" y="17" class="c-lbl" id="l-aux">Heizstab</text></g>
  <g id="vw1" transform="translate(254,140)"><circle r="8.5" class="v-body"/><path id="v-ind" d="" class="v-ind"/><circle r="2" class="v-hub"/><text y="-12" text-anchor="middle" class="c-lbl nm">VW1</text></g>
  <g filter="url(#sh)"><rect x="222" y="160" width="64" height="80" rx="11" fill="url(#bufG)" class="buf"/></g>
  <rect x="222" y="160" width="64" height="80" rx="11" fill="url(#gloss)"/>
  <text x="254" y="204" text-anchor="middle" class="buf-t" id="l-buf"></text>
  <text x="254" y="185" text-anchor="middle" class="buf-s nm">T0</text>
  <text x="254" y="213" text-anchor="middle" class="buf-s nm" id="l-bufname"></text>
  ${pump("pc0", 212, 306, "PC0", -14)}
  ${pump("pc1", 304, 178, "PC1", -14)}

  <!-- Fühler -->
  ${sensor("s-tc3", 168, 140, "t", "TC3")}
  <g class="sens" transform="translate(225,140)"><circle r="4" class="s-dot"/>
    <text class="s-name nm" x="0" y="-17" text-anchor="middle">TC1</text>
    <text class="s-val" id="s-tc1" x="0" y="-8" text-anchor="middle"></text></g>
  ${sensor("s-tc0", 168, 306, "b", "TC0")}
  ${sensor("s-hcf", 334, 205, "l", "VORLAUF")}
  ${sensor("s-hcr", 316, 256, "l", "RÜCKLAUF")}

  <!-- Warmwasserspeicher -->
  <g class="dhw">
    <rect x="392" y="14" width="76" height="136" rx="11" class="tank-glow"/>
    <g filter="url(#sh)"><rect x="392" y="14" width="76" height="136" rx="11" fill="url(#dhwG)" class="tank"/></g>
    <rect x="392" y="14" width="76" height="136" rx="11" fill="url(#gloss)"/>
    <g class="coilp">${pipe("p_coil", "M392,24 L404,24 C404,25.8 456,25.8 456,36.2 C456,38.1 404,38.1 404,48.4 C404,50.3 456,50.3 456,60.7 C456,62.5 404,62.5 404,72.9 C404,74.7 456,74.7 456,85.1 C456,86.9 404,86.9 404,97.3 C404,99.2 456,99.2 456,109.6 C456,111.4 404,111.4 404,121.8 C404,123.6 456,123.6 456,134.0 L454,134.0 L454,150")}</g>
    <g class="bub" clip-path="url(#tankClip)">${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${404 + i * 10}" cy="132" r="${1.2 + (i % 3) * 0.5}" style="animation-delay:${(i * 0.45).toFixed(2)}s"/>`).join("")}</g>
    <text x="430" y="31" text-anchor="middle" class="tank-s">Warmwasser</text>
    <text x="430" y="53" text-anchor="middle" class="tank-t" id="l-dhw"></text>
    <text x="430" y="66" text-anchor="middle" class="tank-s" id="l-dhwset"></text>
    <text x="430" y="144" text-anchor="middle" class="tank-b" id="l-dhwbot"></text>
  </g>

  <!-- Heizkreis -->
  <g class="hc">
    <g filter="url(#sh)"><rect x="344" y="206" width="60" height="74" rx="5" fill="url(#radG)" class="rad"/></g>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="${351 + i * 7.7}" y1="211" x2="${351 + i * 7.7}" y2="275" class="fin"/>`).join("")}
    <g class="shim">${[0, 1, 2].map((i) => `<path d="M${358 + i * 16},202 q4,-4 0,-8 q-4,-4 0,-8" style="animation-delay:${(i * 0.6).toFixed(1)}s"/>`).join("")}</g>
    <text x="374" y="294" text-anchor="middle" class="c-lbl2" id="l-hc">Heizkreis</text>
  </g>
  <text x="446" y="169" text-anchor="end" class="room" id="l-room"></text>
  <text x="446" y="180" text-anchor="end" class="room-s" id="l-roomset"></text>
  </svg>`;
}

/* Kältekreis: Verdichter → Verflüssiger → Expansionsventil → Verdampfer → Verdichter */
function refrigerant() {
  return `<svg viewBox="0 0 480 152" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="rsh" x="-10%" y="-30%" width="120%" height="170%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-opacity=".3"/></filter>
    <linearGradient id="condG" x1="0" y1="0" x2="1" y2="0"><stop id="condA" offset="0" stop-color="#ef4444"/><stop id="condB" offset="1" stop-color="#fb923c"/></linearGradient>
    <linearGradient id="evapG" x1="1" y1="0" x2="0" y2="0"><stop id="evapA" offset="0" stop-color="#6366f1"/><stop id="evapB" offset="1" stop-color="#38bdf8"/></linearGradient>
  </defs>
  <text x="14" y="14" class="rk-title">KÄLTEKREIS</text>
  <g class="ref">
    ${pipe("r_dis", "M52,67 L52,42 L186,42")}
    ${pipe("r_liq", "M294,42 L428,42 L428,70")}
    ${pipe("r_mix", "M428,90 L428,122 L294,122")}
    ${pipe("r_suc", "M186,122 L52,122 L52,93")}
  </g>
  <g filter="url(#rsh)"><rect x="186" y="30" width="108" height="24" rx="7" fill="url(#condG)" class="hx"/></g>
  <path d="M192,42 ${"l3,-5 l6,10 l3,-5 ".repeat(8)}" class="hx-coil"/>
  <text x="240" y="45.5" text-anchor="middle" class="hx-t" id="r-ph1"></text>
  <text x="240" y="23" text-anchor="middle" class="c-lbl">Verflüssiger</text>
  <g filter="url(#rsh)"><rect x="186" y="110" width="108" height="24" rx="7" fill="url(#evapG)" class="hx"/></g>
  <path d="M192,122 ${"l3,-5 l6,10 l3,-5 ".repeat(8)}" class="hx-coil"/>
  <text x="240" y="125.5" text-anchor="middle" class="hx-t" id="r-pl1"></text>
  <text x="240" y="146" text-anchor="middle" class="c-lbl">Verdampfer</text>
  <g id="r-comp" class="rcomp" transform="translate(52,80)"><circle r="13" class="pu-bg"/><circle r="9" class="pu-ring"/><g class="rc-rot"><path d="M0,-7 L6,3.6 L-6,3.6 Z" class="pu-tri"/></g></g>
  <text x="74" y="77" class="rk-n">Verdichter</text>
  <text x="74" y="89" class="rk-v" id="r-tr1"></text>
  <g transform="translate(428,80)"><path d="M-7,-10 L7,-10 L-7,10 L7,10 Z" class="exv"/></g>
  <text x="414" y="77" text-anchor="end" class="rk-n">Exp.-Ventil</text>
  <text x="414" y="89" text-anchor="end" class="rk-v" id="r-dp"></text>
  <text x="240" y="77" text-anchor="middle" class="rk-v" id="r-sh"></text>
  <text x="240" y="89" text-anchor="middle" class="rk-v" id="r-sc"></text>
  <text x="240" y="101" text-anchor="middle" class="rk-s" id="r-ta4"></text>
  ${sensor("r-tr6", 120, 42, "t", "HEISSGAS TR6")}
  ${sensor("r-tr3", 360, 42, "t", "FLÜSSIG TR3")}
  ${sensor("r-tr4", 360, 122, "b", "EINTRITT TR4")}
  ${sensor("r-tr5", 120, 122, "b", "SAUGGAS TR5")}
  </svg>`;
}

const CSS = `
:host{--hp-idu-top:rgba(148,163,184,.16);--hp-idu-bot:rgba(148,163,184,.07)}
ha-card{overflow:hidden;padding:14px 14px 12px;color:var(--primary-text-color)}
.stale{display:none;align-items:center;gap:10px;margin:0 0 10px;padding:8px 10px;border-radius:10px;font-size:12px;line-height:1.35;background:rgba(245,158,11,.15);color:var(--primary-text-color)}
.stale.on{display:flex}.stale span{flex:1}
.stale button{flex:none;border:0;border-radius:8px;padding:6px 10px;font:inherit;font-weight:600;cursor:pointer;background:#f59e0b;color:#1c1917}
.head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 2px 10px}
.title{font-size:1.2rem;font-weight:600;letter-spacing:.1px}
.mode{display:flex;align-items:center;gap:7px;font-size:.85rem;font-weight:600;padding:5px 12px;border-radius:999px;background:var(--mbg);color:var(--mfg);white-space:nowrap;transition:background .6s,color .6s}
.dot{width:8px;height:8px;border-radius:50%;background:currentColor}
.run .dot{animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 currentColor}70%{box-shadow:0 0 0 6px transparent}100%{box-shadow:0 0 0 0 transparent}}
.chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:4px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin-top:6px}
.chip{cursor:pointer;background:var(--secondary-background-color,rgba(127,127,127,.12));border-radius:14px;padding:8px 6px 7px;text-align:center;min-width:0;transition:transform .15s,background .3s}
.chip:hover{transform:translateY(-1px)}
.chip .v{display:flex;align-items:center;justify-content:center;gap:5px;font-size:1.02rem;font-weight:650;white-space:nowrap}
.chip .k{font-size:.72rem;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.chip svg{width:16px;height:16px;flex:none;fill:currentColor;color:var(--ic)}
#sc{cursor:pointer}
#sc>svg{width:100%;height:auto;display:block}
text{font-family:var(--primary-font-family,Roboto,sans-serif)}
.ps{fill:none;stroke:rgba(0,0,0,.3);stroke-width:9.5;stroke-linecap:round;stroke-linejoin:round}
.pt{fill:none;stroke:var(--c,#6b7280);stroke-width:7;stroke-linecap:round;stroke-linejoin:round;transition:stroke .8s,opacity .6s}
.pg{fill:none;stroke:rgba(255,255,255,.32);stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round;transform:translateY(-1.7px)}
.pf{fill:none;stroke:rgba(255,255,255,.92);stroke-width:2.6;stroke-linecap:round;stroke-dasharray:1.5 12;opacity:0;transition:opacity .6s}
.pipe.on .pf{opacity:1;animation:fl var(--fd,1.4s) linear infinite}
.pipe.rev .pf{animation-direction:reverse}
.pipe.off .pt{opacity:.3}.pipe.off .pg{opacity:.4}
@keyframes fl{to{stroke-dashoffset:-27}}
#rk{cursor:pointer;margin-top:4px;border-top:1px solid var(--divider-color,rgba(127,127,127,.2));padding-top:6px}
#rk>svg{width:100%;height:auto;display:block}
.ref .ps{stroke-width:7}.ref .pt{stroke-width:5}.ref .pg{stroke-width:1}.ref .pf{stroke-width:2;stroke-dasharray:1.2 9}
#rk .pipe.on .pf{animation-duration:var(--rd,1.4s)}
.hx{stroke:rgba(255,255,255,.25);stroke-width:1;transition:opacity .6s}
#rk.stop .hx{opacity:.4}
.hx-coil{fill:none;stroke:rgba(255,255,255,.16);stroke-width:1.1;stroke-linejoin:round}
.hx-t{font-size:9px;font-weight:700;fill:#fff;paint-order:stroke;stroke:rgba(0,0,0,.3);stroke-width:2.4px}
.rk-title{font-size:7px;font-weight:700;letter-spacing:1.4px;fill:var(--secondary-text-color);opacity:.85}
.rk-n{font-size:8px;font-weight:700;fill:var(--primary-text-color)}
.rk-v{font-size:7.6px;font-weight:600;fill:var(--secondary-text-color)}
.rk-s{font-size:7px;fill:var(--secondary-text-color);opacity:.85}
.exv{fill:#334155;stroke:#94a3b8;stroke-width:1.2;stroke-linejoin:round}
.rc-rot{transform-box:fill-box;transform-origin:center}
.rcomp.on .pu-bg{stroke:#22c55e}.rcomp.on .pu-tri{fill:#22c55e}
.rcomp.on .rc-rot{animation:spin var(--rd,1.4s) linear infinite}
.wall{stroke:rgba(148,163,184,.45);stroke-width:1.4;stroke-dasharray:4 5}
.wall-t{font-size:6.5px;font-weight:600;fill:var(--secondary-text-color);letter-spacing:1.2px;opacity:.8}
.odu-body{stroke:#a8a29e;stroke-width:1}
.odu-stripe{fill:#0ea5e9}
.foot{fill:#78716c}
.idu-body{stroke:rgba(148,163,184,.45);stroke-width:1.1}
.idu-led{fill:var(--mfg,#22c55e);opacity:.85;transition:fill .6s}
.u-title{font-size:9.5px;font-weight:700;fill:#44403c;letter-spacing:.2px}
.i-title{fill:var(--primary-text-color)}
.grille-ring{fill:#cbd5e1;stroke:#94a3b8;stroke-width:1.2}
.grl{stroke:rgba(203,213,225,.32);stroke-width:.9}
.blade{fill:#e2e8f0;opacity:.92}.hub{fill:#64748b;stroke:#cbd5e1;stroke-width:1}
.blades{animation:spin var(--fan,0s) linear infinite;transform-box:view-box;transform-origin:0 0}
.stop .blades{animation-play-state:paused}
@keyframes spin{to{transform:rotate(360deg)}}
.u-sub{font-size:8.5px;font-weight:700;fill:#292524}
.u-sub2{font-size:7.2px;fill:#57534e}
.cop-pill rect{fill:#16a34a}
.cop-pill text{font-size:9px;font-weight:700;fill:#fff}
.cop-pill.none{display:none}
.frost{opacity:0;transition:opacity 1s;pointer-events:none}
.frost-b{fill:#e0f2fe;opacity:.55}
.flake line{stroke:#0ea5e9;stroke-width:1.6;stroke-linecap:round}
.defrost .frost{opacity:1;animation:fp 2.6s ease-in-out infinite}
.ice{display:none;pointer-events:none}.has-ice .ice{display:inline}
.ice-fan{opacity:var(--ice,0);transition:opacity 1.5s}
.ice-ring{fill:none;stroke:#bae6fd;stroke-width:3;opacity:var(--ice,0);transition:opacity 1.5s}
.iflake{opacity:0;transition:opacity 1.2s}.iflake.on{opacity:.95}
.iflake line{stroke:#e0f2fe;stroke-width:1.3;stroke-linecap:round;filter:drop-shadow(0 0 1px #0ea5e9)}
.ig-lbl{font-size:5.5px;font-weight:700;fill:#57534e;letter-spacing:.6px}
.ig-track{fill:rgba(120,113,108,.25)}
.ig-fill{fill:var(--igc,#38bdf8);transition:y 1.2s,height 1.2s,fill 1.2s}
.ig-val{font-size:6.5px;font-weight:700;fill:#292524}
.cg{display:none;pointer-events:none}.has-cg .cg{display:inline}
.cg-fill{fill:var(--cgc,#f59e0b);transition:y 1.2s,height 1.2s,fill 1.2s}
.cg-tgt{fill:#57534e;display:none;transition:transform 1.2s}.has-cgt .cg-tgt{display:inline}
.ice-high .ig-fill{animation:fp 1.6s ease-in-out infinite}
.defrost .ice-fan,.defrost .iflake{opacity:0}
@keyframes fp{50%{opacity:.65}}
.s-dot{fill:var(--card-background-color,var(--ha-card-background,#1c1c1e));stroke:var(--primary-text-color);stroke-width:1.4}
.s-val{font-size:9.5px;font-weight:700;fill:var(--primary-text-color);paint-order:stroke;stroke:var(--card-background-color,var(--ha-card-background,#1c1c1e));stroke-width:3px;stroke-linejoin:round}
.s-name{font-size:6.5px;font-weight:600;fill:var(--secondary-text-color);letter-spacing:.4px}
.c-lbl{font-size:6.8px;font-weight:600;fill:var(--secondary-text-color);letter-spacing:.3px}
.c-lbl2{font-size:7.5px;font-weight:600;fill:var(--secondary-text-color);letter-spacing:.3px}
.aux{fill:none;stroke:#a8a29e;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round;transition:stroke .6s}
.aux-glow{opacity:0;transition:opacity .6s}
.auxon .aux{stroke:#fdba74;filter:url(#gl)}
.auxon .aux-glow{opacity:1;animation:fp 1.8s ease-in-out infinite}
.v-body{fill:#334155;stroke:#94a3b8;stroke-width:1.2}
.v-ind{fill:none;stroke:#fbbf24;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.v-hub{fill:#fbbf24}
.buf{stroke:rgba(0,0,0,.22)}
.buf-t{font-size:12.5px;font-weight:700;fill:#fff;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.55))}
.buf-s{font-size:7px;font-weight:600;fill:rgba(255,255,255,.92);filter:drop-shadow(0 1px 1px rgba(0,0,0,.4))}
.pu-bg{fill:#334155;stroke:#94a3b8;stroke-width:1.2;transition:stroke .5s}
.pu-ring{fill:none;stroke:rgba(255,255,255,.15);stroke-width:1}
.pu-tri{fill:#94a3b8;transition:fill .5s}
.pump.on .pu-bg{stroke:#22c55e}
.pump.on .pu-tri{fill:#4ade80}
.pump.on .pu-rot{animation:spin 1.4s linear infinite}
.pu-rot{transform-box:fill-box;transform-origin:center}
.tank{stroke:rgba(0,0,0,.22)}
.tank-glow{fill:none;stroke:#fb923c;stroke-width:6;opacity:0;filter:url(#gl);transition:opacity .8s}
.dhwmode .tank-glow{opacity:.45;animation:fp 2.4s ease-in-out infinite}
.tank-t{font-size:15px;font-weight:700;fill:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.tank-s{font-size:7.3px;font-weight:600;fill:rgba(255,255,255,.92);filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}
.tank-b{font-size:8.5px;font-weight:700;fill:#fff;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.5))}
#sc:not(.labels) .nm{display:none}
.coilp .ps{stroke-width:4.6;stroke:rgba(0,0,0,.18)}.coilp .pt{stroke-width:3.2}.coilp .pg{display:none}.coilp .pf{stroke-width:1.5;stroke-dasharray:1 8}
.coilp .pipe.off .pt{opacity:.4;stroke:#fff}
.bub circle{fill:rgba(255,255,255,.8);opacity:0}
.dhwmode .bub circle{animation:rise 3s ease-in infinite}
@keyframes rise{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-64px);opacity:0}}
.rad{stroke:rgba(0,0,0,.2)}
.fin{stroke:rgba(255,255,255,.45);stroke-width:1.5}
.shim path{fill:none;stroke:rgba(253,186,116,.9);stroke-width:1.3;stroke-linecap:round;opacity:0}
.hcon .shim path{animation:ht 2.4s ease-in-out infinite}
@keyframes ht{0%{opacity:0;transform:translateY(4px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-8px)}}
.room{font-size:11.5px;font-weight:700;fill:var(--primary-text-color)}
.room-s{font-size:7px;fill:var(--secondary-text-color)}
.src-bg{fill:var(--secondary-background-color,rgba(127,127,127,.15));stroke:rgba(148,163,184,.5);stroke-width:1;transition:stroke .5s}
.src.on .src-bg{stroke:#f59e0b;stroke-width:1.6}
.ico{stroke:var(--primary-text-color);fill:none;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}
.ico .fill{fill:var(--primary-text-color);stroke:none}
.src.on .ico{stroke:#f59e0b}.src.on .ico .fill{fill:#f59e0b}
.src-lbl{font-size:6.8px;font-weight:600;fill:var(--secondary-text-color);letter-spacing:.3px}
.src-val{font-size:8px;font-weight:700;fill:var(--primary-text-color)}
.e-line{fill:none;stroke:rgba(148,163,184,.4);stroke-width:1.5;stroke-linejoin:round}
.e-flow{fill:none;stroke:#f59e0b;stroke-width:2.2;stroke-dasharray:2 7;stroke-linecap:round;opacity:0;transition:opacity .5s}
.e-flow.on{opacity:1;animation:ef var(--ed,2s) linear infinite}
@keyframes ef{to{stroke-dashoffset:-18}}
@media (prefers-reduced-motion:reduce){.blades,.pf,.bub circle,.shim path,.e-flow,.pu-rot,.frost,.dot,.tank-glow,.aux-glow{animation:none!important}}
`;

class HeatpumpDuoCard extends HTMLElement {
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement(`${TAG}-editor`); }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  getCardSize() { return 8; }
  setConfig(c) {
    if (c.tiles && !Array.isArray(c.tiles)) throw new Error("tiles muss eine Liste sein");
    this._c = { ...c, entities: { ...PRESET, ...(c.entities || {}) } };
    this._b = false;
    if (this._h) this._r();
  }
  set hass(h) { this._h = h; this._r(); }

  _s(k) { const id = this._c.entities[k]; return id ? this._h.states[id] : undefined; }
  _n(k) {
    const s = this._s(k); if (!s) return null;
    const v = parseFloat(s.state); if (isNaN(v)) return null;
    return s.attributes.unit_of_measurement === "kW" && ["power", "heat_output", "pv", "battery", "grid"].includes(k) ? v * 1000 : v;
  }
  _on(k) { const s = this._s(k); return !!s && ["on", "true", "heat", "open", "1"].includes(String(s.state).toLowerCase()); }
  _d(v, n) { return v.toFixed(n).replace(".", ","); }
  _T(v) { return v == null ? "–" : `${this._d(v, 1)} °C`; }
  _W(v) { return v == null ? "–" : Math.abs(v) >= 1000 ? `${this._d(v / 1000, 2)} kW` : `${Math.round(v)} W`; }
  _mode() {
    const t = String(this._s("status")?.state ?? "").toLowerCase();
    if (/abtau|defrost/.test(t)) return "defrost";
    if (/warmwasser|dhw|hot water/.test(t)) return "dhw";
    if (/heiz|heat/.test(t)) return "heating";
    if (/kühl|cool/.test(t)) return "cooling";
    return "idle";
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    const e = this._c.entities;
    this._src = SOURCES.map((s) => s[0]).filter((k) => e[k]);
    this._ref = this._c.refrigerant !== false && REF_KEYS.filter((k) => this._s(k)).length >= 2;
    const chip = (id, icon, label, color) => `<div class="chip" data-k="${id}" style="--ic:${color}"><div class="v"><svg viewBox="0 0 24 24">${CHIP_ICON[icon]}</svg><span id="c-${id}">–</span></div><div class="k">${label}</div></div>`;
    const tiles = this._c.tiles || [];
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="stale" id="stale"><span id="stale-t"></span><button id="stale-b"></button></div>
      <div class="head"><div class="title">${esc(this._c.title ?? "Wärmepumpe")}</div><div class="mode" id="mode"><span class="dot"></span><span id="mode-t"></span></div></div>
      <div class="chips">
        ${chip("power", "power", "Strom", "#f59e0b")}
        ${chip("heat_output", "heat", "Wärme", "#f97316")}
        ${chip("cop", "cop", "COP jetzt", "#22c55e")}
        ${chip("outside", "outside", "Außen", "#38bdf8")}
      </div>
      <div id="sc">${schematic(this._src)}</div>
      ${this._ref ? `<div id="rk">${refrigerant()}</div>` : ""}
      ${tiles.length ? `<div class="tiles">${tiles.map((t, i) => `<div class="chip" data-t="${i}"><div class="v" id="t${i}">–</div><div class="k">${esc(t.name ?? t.entity)}</div></div>`).join("")}</div>` : ""}
    </ha-card>`;
    const root = this.shadowRoot;
    root.getElementById("stale-b").addEventListener("click", () => location.reload());
    root.getElementById("sc").addEventListener("click", () => this._more(e.status));
    root.getElementById("rk")?.addEventListener("click", () => this._more(e.tr6 || e.compressor));
    root.querySelectorAll(".chip[data-k]").forEach((el) => el.addEventListener("click", () => this._more(e[el.dataset.k === "cop" ? "power" : el.dataset.k])));
    root.querySelectorAll(".chip[data-t]").forEach((el) => el.addEventListener("click", () => this._more(tiles[+el.dataset.t].entity)));
    this._b = true;
  }
  _more(id) {
    if (!id) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId: id };
    this.dispatchEvent(ev);
  }

  _r() {
    if (!this._c || !this._h) return;
    if (!this._b) this._build();
    const $ = (i) => this.shadowRoot.getElementById(i);
    const txt = (i, v) => { const el = $(i); if (el && el.textContent !== v) el.textContent = v; };
    const old = staleVersion(this._h), de = (this._h.language || "de").startsWith("de");
    $("stale").classList.toggle("on", !!old);
    if (old) {
      txt("stale-t", de ? `Installiert ist ${old}, der Browser nutzt noch ${CARD_VERSION}. Seite neu laden (in der App: Frontend-Cache leeren).` : `${old} is installed, the browser still runs ${CARD_VERSION}. Reload the page (in the app: clear the frontend cache).`);
      txt("stale-b", de ? "Neu laden" : "Reload");
    }
    const m = this._mode();
    const comp = this._n("compressor"), pc0 = this._n("pump_primary");
    const power = this._n("power"), heat = this._n("heat_output");
    const run = (comp ?? 0) > 0 || m === "defrost";
    const pc0on = pc0 != null ? pc0 > 0 : this._s("pump_primary") ? this._on("pump_primary") : run;
    const pc1on = this._on("pump_hc");
    const aux = this._n("aux_heater") || 0;
    const toD = m === "dhw" || (m !== "heating" && this._on("valve_dhw"));
    const rev = m === "defrost";

    const sc = $("sc");
    const ice = this._n("icing");
    const icef = ice == null ? 0 : Math.max(0, Math.min(1, ice / 100));
    sc.className = [this._c.labels && "labels", rev && "defrost", !run && "stop", toD && "dhwmode", pc1on && "hcon", aux > 0 && "auxon", ice != null && "has-ice", icef >= 0.85 && !rev && "ice-high", comp != null && "has-cg", comp != null && this._n("compressor_target") != null && "has-cgt"].filter(Boolean).join(" ");
    if (ice != null) {
      sc.style.setProperty("--ice", (icef * 0.9).toFixed(2));
      sc.style.setProperty("--igc", icef < 0.5 ? "#7dd3fc" : icef < 0.85 ? "#38bdf8" : "#0284c7");
      const h = (72 * icef).toFixed(1), f = $("ig-fill");
      f.setAttribute("height", h); f.setAttribute("y", (218 - h).toFixed(1));
      txt("ig-val", `${Math.round(ice)} %`);
      this.shadowRoot.querySelectorAll(".iflake").forEach((el) => el.classList.toggle("on", ice >= +el.dataset.t));
    }
    if (comp != null) {
      const cl = (v) => Math.max(0, Math.min(1, v / 100));
      const cf = cl(comp), h = (72 * cf).toFixed(1), f = $("cg-fill");
      f.setAttribute("height", h); f.setAttribute("y", (218 - h).toFixed(1));
      sc.style.setProperty("--cgc", cf < 0.4 ? "#fbbf24" : cf < 0.75 ? "#f59e0b" : "#ea580c");
      txt("cg-val", `${Math.round(comp)} %`);
      const tg = this._n("compressor_target");
      if (tg != null) $("cg-tgt").setAttribute("transform", `translate(0,${(218 - 72 * cl(tg)).toFixed(1)})`);
    }
    const md = MODES[m];
    const me = $("mode");
    me.classList.toggle("run", run);
    me.style.setProperty("--mbg", md.bg); me.style.setProperty("--mfg", md.fg);
    sc.style.setProperty("--mfg", run ? "#22c55e" : "#94a3b8");
    txt("mode-t", md.t + (run && comp ? ` · ${Math.round(comp)} %` : ""));
    sc.style.setProperty("--fan", run && comp ? `${Math.max(0.35, 2.6 - comp / 40).toFixed(2)}s` : "0s");
    /* Tempo der Punkte in Sekunden pro Takt; flow_speed skaliert alles (0.5 = halb so schnell) */
    const fs = this._c.flow_speed > 0 ? +this._c.flow_speed : 1;
    const dur = (v) => `${(v / fs).toFixed(2)}s`;
    sc.style.setProperty("--fd", dur(pc0 ? Math.max(2.5, 4 - pc0 / 40) : 3));
    sc.style.setProperty("--ed", dur(2));

    const tc1 = this._n("tc1"), tc0 = this._n("tc0"), t0 = this._n("t0");
    const hf = this._n("hc_flow") ?? t0, hr = this._n("hc_return");
    const dhw = this._n("dhw_temp"), dhwB = this._n("dhw_temp_bottom");
    const P = (id, c, on) => { const g = $(id); g.style.setProperty("--c", c); g.classList.toggle("on", !!on); g.classList.toggle("off", !on); g.classList.toggle("rev", rev); };
    P("p_tc1", warm(tc1), pc0on);
    P("p_tc0", cold(tc0), pc0on);
    P("p_to_buf", warm(tc1), pc0on && !toD);
    P("p_buf_ret", cold(tc0), pc0on && !toD);
    P("p_to_dhw", warm(tc1), pc0on && toD);
    P("p_dhw_ret", cold(tc0), pc0on && toD);
    P("p_coil", warm(tc1), pc0on && toD);
    $("p_hc_flow").classList.remove("rev"); $("p_hc_ret").classList.remove("rev");
    ["p_hc_flow", "p_hc_ret"].forEach((id, i) => { const g = $(id); g.style.setProperty("--c", i ? cold(hr ?? tc0) : warm(hf)); g.classList.toggle("on", pc1on); g.classList.toggle("off", !pc1on); });
    $("v-ind").setAttribute("d", toD ? "M-6,0 L6,0" : "M-6,0 L0,0 L0,6");
    $("pc0").classList.toggle("on", pc0on);
    $("pc1").classList.toggle("on", pc1on);

    $("bufTop").setAttribute("stop-color", warm(t0));
    $("bufBot").setAttribute("stop-color", cold(hr ?? tc0));
    $("dhwTop").setAttribute("stop-color", warm(dhw));
    $("dhwBot").setAttribute("stop-color", dhwB != null ? (dhwB < 35 ? cold(dhwB) : warm(dhwB)) : warm(dhw)); // ohne unteren Fühler einfarbig
    $("radA").setAttribute("stop-color", warm(hf));
    $("radB").setAttribute("stop-color", cold(hr ?? tc0));

    txt("s-tc3", this._T(this._n("tc3") ?? tc1));
    txt("s-tc1", this._T(tc1));
    txt("s-tc0", this._T(tc0));
    txt("s-hcf", this._T(hf));
    txt("s-hcr", this._T(hr));
    txt("l-hc", hf != null && hr != null ? `Heizkreis · Δ ${this._d(hf - hr, 1)} K` : "Heizkreis");
    txt("l-buf", this._T(t0));
    const vol = this._c.buffer_volume;
    txt("l-bufname", `Puffer${vol ? ` · ${vol} l` : ""}`);
    txt("l-dhw", this._T(dhw));
    txt("l-dhwbot", dhwB != null ? this._T(dhwB) : "");
    const dt = this._n("dhw_target");
    txt("l-dhwset", dt != null ? `Soll ${dt.toFixed(0)} °C` : "");
    const rt = this._n("room_temp"), rs = this._n("room_target"), hs = this._n("hc_target");
    txt("l-room", rt != null ? `Räume ${this._T(rt)}` : "");
    txt("l-roomset", [rs != null ? `Soll ${this._d(rs, 1)} °C` : "", hs != null ? `VL-Soll ${hs.toFixed(0)} °C` : ""].filter(Boolean).join(" · "));

    const ev = this._n("evap"), air = this._n("air_inlet");
    txt("l-aux", aux ? `Heizstab ${Math.round(aux)} %` : "Heizstab");
    txt("l-ref", ev != null ? `Verdampfer ${this._T(ev)}` : "");
    txt("l-air", air != null ? `Luft-Eintritt ${this._T(air)}` : "");
    const cop = power && heat && power > 50 ? heat / power : null;
    txt("l-cop", cop ? `COP ${this._d(cop, 1)}` : "");
    $("cop-pill").classList.toggle("none", !cop);

    txt("c-power", this._W(power));
    txt("c-heat_output", this._W(heat));
    txt("c-cop", cop ? this._d(cop, 1) : "–");
    txt("c-outside", this._T(this._n("outside")));

    if (this._ref) {
      const r = (k) => this._n(k);
      const [tr1, tr3, tr4, tr5, tr6, ph1, ta4] = REF_KEYS.map(r), pl1 = r("evap");
      const RP = (id, c) => { const g = $(id); g.style.setProperty("--c", c); g.classList.toggle("on", run); g.classList.toggle("off", !run); };
      RP("r_dis", warm(tr6)); RP("r_liq", warm(tr3)); RP("r_mix", icy(tr4)); RP("r_suc", icy(tr5));
      $("rk").style.setProperty("--rd", dur(run && comp ? Math.max(2.5, 4 - comp / 40) : 3));
      $("r-comp").classList.toggle("on", run);
      $("rk").classList.toggle("stop", !run);
      $("condA").setAttribute("stop-color", warm(tr6 ?? ph1)); $("condB").setAttribute("stop-color", warm(tr3 ?? ph1));
      $("evapA").setAttribute("stop-color", icy(tr4 ?? pl1)); $("evapB").setAttribute("stop-color", icy(tr5 ?? pl1));
      txt("r-tr6", this._T(tr6)); txt("r-tr3", this._T(tr3)); txt("r-tr4", this._T(tr4)); txt("r-tr5", this._T(tr5));
      txt("r-ph1", ph1 != null ? `PH1 ${this._T(ph1)}` : "");
      txt("r-pl1", pl1 != null ? `PL1 ${this._T(pl1)}` : "");
      txt("r-tr1", [tr1 != null ? `TR1 ${this._T(tr1)}` : "", comp != null ? `${Math.round(comp)} %` : ""].filter(Boolean).join(" · "));
      txt("r-dp", run && ph1 != null && pl1 != null ? `Hub ${this._d(ph1 - pl1, 1)} K` : "");
      txt("r-sh", !run ? "Verdichter aus" : tr5 != null && pl1 != null ? `Überhitzung ${this._d(tr5 - pl1, 1)} K` : "");
      txt("r-sc", run && ph1 != null && tr3 != null ? `Unterkühlung ${this._d(ph1 - tr3, 1)} K` : "");
      txt("r-ta4", ta4 != null ? `Kondensatwanne TA4 ${this._T(ta4)}` : "");
    }

    const consuming = (power ?? (run ? 1000 : 0)) > 50;
    /* Anteil der Wärmepumpe je Quelle: zuerst PV, dann Akku, Rest aus dem Netz.
       Die Quellsensoren messen meist das ganze Haus – angezeigt wird nur, was davon in die Wärmepumpe geht. */
    const share = {};
    if (power != null) {
      let rest = Math.max(0, power);
      this._src.forEach((k) => {
        const v = this._n(k);
        if (v == null) { share[k] = null; return; }
        share[k] = Math.min(Math.max(0, v), rest);
        rest -= share[k];
      });
    }
    this._src.forEach((k) => {
      const v = power != null ? share[k] : this._n(k), on = (v || 0) > 20;
      txt(`v-${k}`, this._W(v));
      $(`src-${k}`).classList.toggle("on", on);
      $(`f-${k}`).classList.toggle("on", on && consuming);
    });

    (this._c.tiles || []).forEach((t, i) => {
      const s = this._h.states[t.entity]; if (!s) return;
      const v = parseFloat(s.state), u = t.unit ?? s.attributes.unit_of_measurement;
      txt(`t${i}`, isNaN(v) ? s.state : `${this._d(v, t.decimals ?? 1)}${u ? " " + u : ""}`);
    });
  }
}


/* ---------- UI-Editor ---------- */
const ED_TXT = {
  de: {
    title: "Titel", buffer_volume: "Puffergröße (l)", labels: "Namen anzeigen (TC1, PC0, VW1 …)", refrigerant: "Kältekreis anzeigen",
    flow_speed: "Tempo der Punkte", tiles: "Kacheln unter dem Schema", entity: "Entität", name: "Name", unit: "Einheit", decimals: "Nachkommastellen",
    g_general: "Allgemein", g_odu: "Außeneinheit & Leistung", g_hyd: "Hydraulik", g_hc: "Heizkreis & Räume", g_dhw: "Warmwasser", g_ref: "Kältekreis", g_energy: "PV, Akku, Netz",
    status: "Betriebsart", power: "Strom (elektrische Leistung)", heat_output: "Wärme (thermische Leistung)", compressor: "Verdichterdrehzahl %", compressor_target: "Verdichter-Solldrehzahl %", outside: "Außentemperatur",
    air_inlet: "Luft-Eintritt", icing: "Vereisung % (optional)", evap: "Verdampfer (PL1)", aux_heater: "Heizstab %",
    pump_primary: "Primärpumpe PC0", pump_hc: "Heizkreispumpe PC1", valve_dhw: "Umschaltventil VW1 (Warmwasser)",
    tc3: "Vorlauf von der Außeneinheit (TC3)", tc1: "Vorlauf nach Heizstab (TC1)", tc0: "Rücklauf zur Außeneinheit (TC0)", t0: "Pufferausgang (T0)",
    hc_flow: "Heizkreis Vorlauf", hc_return: "Heizkreis Rücklauf", hc_target: "Vorlauf-Soll", room_temp: "Raumtemperatur", room_target: "Raum-Soll",
    dhw_temp: "Speicher oben", dhw_temp_bottom: "Speicher unten (optional)", dhw_target: "Warmwasser-Soll",
    tr6: "Heißgas (TR6)", tr3: "Kältemittel flüssig (TR3)", tr4: "Eintritt Verdampfer (TR4)", tr5: "Sauggas (TR5)", tr1: "Verdichtertemperatur (TR1)", ph1: "Hochdruck (PH1)", ta4: "Kondensatwanne (TA4)",
    pv: "PV-Leistung", battery: "Akku-Leistung (+ = Entladen)", grid: "Netz-Leistung (+ = Bezug)",
    std: "Standard", none: "kein Standard", hint: "Leere Felder nutzen die EMS-ESP-Standardentität.",
  },
  en: {
    title: "Title", buffer_volume: "Buffer size (l)", labels: "Show names (TC1, PC0, VW1 …)", refrigerant: "Show refrigerant circuit",
    flow_speed: "Dot speed", tiles: "Tiles below the schematic", entity: "Entity", name: "Name", unit: "Unit", decimals: "Decimals",
    g_general: "General", g_odu: "Outdoor unit & power", g_hyd: "Hydraulics", g_hc: "Heating circuit & rooms", g_dhw: "Hot water", g_ref: "Refrigerant circuit", g_energy: "PV, battery, grid",
    status: "Operating mode", power: "Power (electrical)", heat_output: "Heat (thermal output)", compressor: "Compressor speed %", compressor_target: "Compressor target speed %", outside: "Outside temperature",
    air_inlet: "Air inlet", icing: "Icing % (optional)", evap: "Evaporator (PL1)", aux_heater: "Electric heater %",
    pump_primary: "Primary pump PC0", pump_hc: "Heating circuit pump PC1", valve_dhw: "Diverter valve VW1 (hot water)",
    tc3: "Flow from outdoor unit (TC3)", tc1: "Flow after heater (TC1)", tc0: "Return to outdoor unit (TC0)", t0: "Buffer outlet (T0)",
    hc_flow: "Heating circuit flow", hc_return: "Heating circuit return", hc_target: "Flow target", room_temp: "Room temperature", room_target: "Room target",
    dhw_temp: "Tank top", dhw_temp_bottom: "Tank bottom (optional)", dhw_target: "Hot water target",
    tr6: "Hot gas (TR6)", tr3: "Liquid refrigerant (TR3)", tr4: "Evaporator inlet (TR4)", tr5: "Suction gas (TR5)", tr1: "Compressor temperature (TR1)", ph1: "High pressure (PH1)", ta4: "Drain pan (TA4)",
    pv: "PV power", battery: "Battery power (+ = discharging)", grid: "Grid power (+ = import)",
    std: "Default", none: "no default", hint: "Empty fields use the EMS-ESP default entity.",
  },
};
const ED_GROUPS = [
  ["g_odu", "mdi:heat-pump-outline", ["status", "power", "heat_output", "compressor", "compressor_target", "outside", "air_inlet", "icing", "aux_heater"]],
  ["g_hyd", "mdi:pipe", ["pump_primary", "valve_dhw", "tc3", "tc1", "tc0", "t0"]],
  ["g_hc", "mdi:radiator", ["pump_hc", "hc_flow", "hc_return", "hc_target", "room_temp", "room_target"]],
  ["g_dhw", "mdi:water-boiler", ["dhw_temp", "dhw_temp_bottom", "dhw_target"]],
  ["g_ref", "mdi:snowflake-thermometer", ["evap", "tr6", "tr3", "tr4", "tr5", "tr1", "ph1", "ta4"]],
  ["g_energy", "mdi:solar-power-variant", ["pv", "battery", "grid"]],
];
const ED_DOMAIN = { pump_hc: ["binary_sensor", "sensor", "switch"], valve_dhw: ["binary_sensor", "sensor", "switch"], pump_primary: ["sensor", "binary_sensor", "switch"],
  hc_target: ["number", "sensor", "input_number"], dhw_target: ["number", "sensor", "input_number"], room_target: ["number", "sensor", "input_number"], status: ["sensor", "select", "input_select"] };

class HeatpumpDuoCardEditor extends HTMLElement {
  set hass(h) { this._h = h; if (this._f) this._f.hass = h; else this._render(); }
  setConfig(c) { this._c = { ...c }; this._render(); }
  _t(k) { return (ED_TXT[(this._h?.language || "de").startsWith("de") ? "de" : "en"])[k] ?? k; }
  _schema() {
    const ent = (k) => ({ name: k, selector: { entity: { domain: ED_DOMAIN[k] || ["sensor"] } } });
    return [
      { type: "expandable", title: this._t("g_general"), icon: "mdi:cog-outline", expanded: true, schema: [
        { name: "title", selector: { text: {} } },
        { type: "grid", schema: [
          { name: "buffer_volume", selector: { number: { min: 0, max: 2000, step: 1, mode: "box", unit_of_measurement: "l" } } },
          { name: "flow_speed", selector: { number: { min: 0.25, max: 3, step: 0.05, mode: "slider" } } },
          { name: "labels", selector: { boolean: {} } },
          { name: "refrigerant", selector: { boolean: {} } },
        ] },
      ] },
      ...ED_GROUPS.map(([g, icon, keys]) => ({ type: "expandable", name: "entities", title: this._t(g), icon, schema: keys.map(ent) })),
      { type: "expandable", title: this._t("tiles"), icon: "mdi:view-grid-outline", schema: [
        { name: "tiles", selector: { object: { multiple: true, label_field: "name", fields: {
          entity: { label: this._t("entity"), required: true, selector: { entity: {} } },
          name: { label: this._t("name"), selector: { text: {} } },
          unit: { label: this._t("unit"), selector: { text: {} } },
          decimals: { label: this._t("decimals"), selector: { number: { min: 0, max: 4, mode: "box" } } },
        } } } },
      ] },
    ];
  }
  _data() {
    const c = this._c || {};
    return { ...c, title: c.title ?? "", flow_speed: c.flow_speed ?? 1, labels: !!c.labels, refrigerant: c.refrigerant !== false, entities: { ...(c.entities || {}) }, tiles: c.tiles || [] };
  }
  _render() {
    if (!this._h || !this._c) return;
    if (!this._f) {
      this.innerHTML = `<p style="margin:0 0 12px;color:var(--secondary-text-color);font-size:.9em"></p>`;
      this.firstChild.textContent = this._t("hint");
      this._f = document.createElement("ha-form");
      this._f.computeLabel = (s) => (s.name === "tiles" ? "" : this._t(s.name));
      this._f.computeHelper = (s) => {
        if (!(s.name in PRESET) && !REF_KEYS.includes(s.name) && !["pv", "battery", "grid", "icing", "hc_return", "dhw_temp_bottom"].includes(s.name)) return undefined;
        if (s.selector?.entity == null) return undefined;
        return PRESET[s.name] ? `${this._t("std")}: ${PRESET[s.name]}` : this._t("none");
      };
      this._f.addEventListener("value-changed", (ev) => this._changed(ev.detail.value));
      this.appendChild(this._f);
    }
    this._f.hass = this._h;
    this._f.schema = this._schema();
    this._f.data = this._data();
  }
  _changed(v) {
    const old = this._c || {}, c = { ...old };
    const set = (k, val, def) => { if (val === undefined || val === null || val === "" || val === def) delete c[k]; else c[k] = val; };
    set("title", v.title, "");
    set("buffer_volume", v.buffer_volume, 0);
    set("flow_speed", v.flow_speed, 1);
    set("labels", v.labels || undefined);
    set("refrigerant", v.refrigerant === false ? false : undefined);
    const e = {};
    Object.entries(v.entities || {}).forEach(([k, val]) => {
      if (val) e[k] = val;
      else if (val === "" && old.entities?.[k] === "") e[k] = ""; // bewusst abgeschaltete Standard-Entität beibehalten
    });
    if (Object.keys(e).length) c.entities = e; else delete c.entities;
    const tiles = (v.tiles || []).filter((t) => t && t.entity);
    if (tiles.length) c.tiles = tiles; else delete c.tiles;
    this._c = c;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
  }
}
if (!customElements.get(`${TAG}-editor`)) customElements.define(`${TAG}-editor`, HeatpumpDuoCardEditor);

if (!customElements.get(TAG)) customElements.define(TAG, HeatpumpDuoCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) {
  window.customCards.push({ type: TAG, name: "Heatpump Duo Card", description: "Wärmepumpe mit Außen- und Inneneinheit als animiertes Hydraulikschema", preview: false, documentationURL: "https://github.com/pumabaer/ha-heatpump-flow-card" });
}
console.info(`%c HEATPUMP-DUO-CARD %c ${CARD_VERSION} `, "background:#f97316;color:#fff;font-weight:700", "background:#334155;color:#fff");
