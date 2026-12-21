/*
 * Heatpump Iso Card – isometrische, animierte Hydraulik-Karte für Home Assistant
 * https://github.com/pumabaer/ha-heatpump-flow-card
 * MIT License
 */

const CARD_VERSION = "2026.12.0";
const TAG = "heatpump-iso-card";

/* ---------- Standard-Entitäten (EMS-ESP, Buderus/Bosch) ---------- */
const PRESETS = {
  emsesp: {
    status: "sensor.boiler_compressor_activity",
    power: "sensor.boiler_compressor_current_power",
    heat_output: "sensor.boiler_compressor_power_output",
    compressor: "sensor.boiler_compressor_speed",
    pump: "sensor.boiler_circulation_pump_speed",
    valve_dhw: "binary_sensor.boiler_dhw_3_way_valve_active",
    flow: "sensor.boiler_heat_carrier_forward_tc1",
    return: "sensor.boiler_heat_carrier_return_tc0",
    hc_flow: "sensor.boiler_current_flow_temperature",
    hc_return: "sensor.boiler_return_temperature",
    hc_target: "number.boiler_selected_flow_temperature",
    dhw_temp: "sensor.boiler_dhw_current_intern_temperature",
    dhw_target: "number.boiler_dhw_selected_temperature",
    room_temp: "sensor.thermostat_hc1_current_room_temperature",
    room_target: "number.thermostat_hc1_selected_room_temperature",
    outside: "sensor.boiler_outside_temperature",
    air_inlet: "sensor.boiler_air_inlet_temperature_tl2",
    aux_heater: "sensor.boiler_aux_heater_level",
  },
  none: {},
};

const TEXT = {
  de: {
    heating: "Heizen", dhw: "Warmwasser", defrost: "Abtauen", cooling: "Kühlen", idle: "Bereit", off: "Aus",
    power: "Strom", heat: "Wärme", cop_now: "COP jetzt", outside: "Außen", room: "Räume", target: "Soll",
    flow: "Vorlauf", ret: "Rücklauf", tank: "Warmwasser", hc: "Heizkreis", hp: "Wärmepumpe",
    pv: "PV", battery: "Akku", grid: "Netz", aux: "Heizstab", air: "Luft",
  },
  en: {
    heating: "Heating", dhw: "Hot water", defrost: "Defrost", cooling: "Cooling", idle: "Standby", off: "Off",
    power: "Power", heat: "Heat", cop_now: "COP now", outside: "Outside", room: "Rooms", target: "Target",
    flow: "Flow", ret: "Return", tank: "Hot water", hc: "Heating circuit", hp: "Heat pump",
    pv: "PV", battery: "Battery", grid: "Grid", aux: "Heater", air: "Air",
  },
};

/* ---------- Isometrie ---------- */
const C30 = Math.cos(Math.PI / 6);
const S30 = 0.5;
const OX = 150, OY = 180; // Bildursprung
function iso(x, y, z) {
  return [OX + (x - y) * C30, OY + (x + y) * S30 - z];
}
const P = (p) => p.map((v) => v.toFixed(1)).join(",");
function poly(pts, attrs) {
  return `<polygon points="${pts.map(P).join(" ")}" ${attrs || ""}/>`;
}
function path3(points) {
  return points.map((pt, i) => (i ? "L" : "M") + P(iso(...pt))).join(" ");
}
/* Quader: liefert Oberseite, linke (+y) und rechte (+x) Seite */
function box(x, y, z, w, d, h, cls) {
  const top = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
  const left = [iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)];
  const right = [iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)];
  return `<g class="${cls}">${poly(left, 'class="f-l"')}${poly(right, 'class="f-r"')}${poly(top, 'class="f-t"')}</g>`;
}
/* Matrix, die lokale (u,v) Koordinaten auf eine senkrechte Fläche abbildet */
function faceY(x0, y, z0) { // Fläche parallel zur x-Achse (sichtbar links vorne)
  const o = iso(x0, y, z0);
  return `matrix(${C30.toFixed(4)},${S30},0,-1,${o[0].toFixed(1)},${o[1].toFixed(1)})`;
}
function faceX(x, y0, z0) { // Fläche parallel zur y-Achse (sichtbar rechts vorne)
  const o = iso(x, y0, z0);
  return `matrix(${(-C30).toFixed(4)},${S30},0,-1,${o[0].toFixed(1)},${o[1].toFixed(1)})`;
}

/* ---------- Farben ---------- */
function mix(stops, f) {
  for (let i = 1; i < stops.length; i++) {
    if (f <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i];
      const k = (f - a) / (b - a || 1);
      return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(",")})`;
    }
  }
  const c = stops[stops.length - 1][1];
  return `rgb(${c.join(",")})`;
}
const WARM = [[0, [250, 204, 21]], [0.35, [251, 146, 60]], [0.7, [239, 68, 68]], [1, [190, 18, 60]]];
const COLD = [[0, [56, 189, 248]], [0.5, [59, 130, 246]], [1, [99, 102, 241]]];
/* Vorlauf/Speicher: warme Skala 25–60 °C, Rücklauf: kalte Skala */
function tempColor(t, cold) {
  if (t === null || t === undefined || isNaN(t)) return "#6b7280";
  const f = Math.max(0, Math.min(1, (t - 25) / 35));
  return cold ? mix(COLD, 1 - f) : mix(WARM, f);
}

/* ---------- Geometrie der Szene ---------- */
const HP = { x: -150, y: -20, z: 0, w: 74, d: 34, h: 84 };
const VALVE = [-40, -6, 34];
const TANK = { cx: 40, cy: -54, r: 26, h: 104 };
const RAD = { x: 70, y: 54, z: 8, w: 84, d: 8, h: 48 };
const HOUSE = { x: 150, y: -70, z: 0, w: 58, d: 46, h: 40 };

const PIPES = {
  hp_out: [[HP.x + HP.w, -6, 34], VALVE],
  hc_flow: [VALVE, [-40, 60, 34], [RAD.x, 60, 34], [RAD.x, 60, RAD.z + RAD.h - 6]],
  hc_return: [[RAD.x + RAD.w, 60, RAD.z + 6], [RAD.x + RAD.w, 80, RAD.z + 6], [-60, 80, 12], [-60, 8, 12], [HP.x + HP.w, 8, 12]],
  dhw_flow: [VALVE, [-40, -54, 34], [TANK.cx - TANK.r, -54, 34]],
  dhw_return: [[TANK.cx - TANK.r, -40, 14], [-60, -40, 14], [-60, 8, 12]],
};

function buildSvg(t) {
  const s = [];
  s.push(`<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${t.hp}">`);
  s.push(`<defs>
    <linearGradient id="tankGrad" x1="0" y1="0" x2="0" y2="1">
      <stop id="tankTop" offset="0" stop-color="#ef4444"/>
      <stop id="tankBot" offset="1" stop-color="#f59e0b"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.22" stop-color="#fff" stop-opacity=".35"/>
      <stop offset="0.32" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.85" stop-color="#000" stop-opacity=".25"/>
      <stop offset="1" stop-color="#000" stop-opacity=".35"/>
    </linearGradient>
    <linearGradient id="radGrad" x1="0" y1="0" x2="1" y2="0">
      <stop id="radA" offset="0" stop-color="#f97316"/>
      <stop id="radB" offset="1" stop-color="#3b82f6"/>
    </linearGradient>
    <radialGradient id="floorGlow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="var(--hpi-floor)" stop-opacity=".9"/>
      <stop offset="1" stop-color="var(--hpi-floor)" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>`);

  // Boden
  const fl = [iso(-190, -110, 0), iso(230, -110, 0), iso(230, 110, 0), iso(-190, 110, 0)];
  s.push(`<g class="floor">${poly(fl, 'fill="url(#floorGlow)"')}</g>`);

  // Haus (hinten rechts)
  const H = HOUSE;
  s.push(`<g class="house">${box(H.x, H.y, H.z, H.w, H.d, H.h, "house-body")}`);
  const r1 = iso(H.x, H.y, H.z + H.h), r2 = iso(H.x + H.w, H.y, H.z + H.h), r3 = iso(H.x + H.w, H.y + H.d, H.z + H.h), r4 = iso(H.x, H.y + H.d, H.z + H.h);
  const rA = iso(H.x, H.y + H.d / 2, H.z + H.h + 26), rB = iso(H.x + H.w, H.y + H.d / 2, H.z + H.h + 26);
  s.push(poly([r4, r3, rB, rA], 'class="roof-l"'));
  s.push(poly([r2, r3, rB], 'class="roof-r"'));
  s.push(poly([r1, r2, rB, rA], 'class="roof-t" opacity=".001"'));
  // Fenster auf linker Fläche
  s.push(`<g transform="${faceY(H.x, H.y + H.d, H.z)}"><rect class="win" x="10" y="12" width="14" height="14" rx="1"/><rect class="win" x="34" y="12" width="14" height="14" rx="1"/></g>`);
  s.push(`</g>`);

  // Rohre (unter den Geräten)
  const pipe = (id, pts) => {
    const d = path3(pts);
    return `<g class="pipe" id="${id}">
      <path class="p-shadow" d="${d}" transform="translate(2,4)"/>
      <path class="p-tube" d="${d}"/>
      <path class="p-gloss" d="${d}" transform="translate(0,-1.6)"/>
      <path class="p-flow" d="${d}"/>
    </g>`;
  };
  s.push(pipe("hc_return", PIPES.hc_return));
  s.push(pipe("dhw_return", PIPES.dhw_return));
  s.push(pipe("hc_flow", PIPES.hc_flow));
  s.push(pipe("dhw_flow", PIPES.dhw_flow));
  s.push(pipe("hp_out", PIPES.hp_out));

  // 3-Wege-Ventil
  const v = iso(...VALVE);
  s.push(`<g class="valve" transform="translate(${P(v)})">
    <ellipse rx="9" ry="6" class="v-body"/>
    <g class="v-flag"><path d="M-6,-1 L6,-1 L0,-7 Z" class="v-ind"/></g>
  </g>`);

  // Wärmepumpe (Außeneinheit)
  s.push(`<g class="hp">${box(HP.x, HP.y, HP.z, HP.w, HP.d, HP.h, "hp-body")}`);
  s.push(`<g transform="${faceY(HP.x, HP.y + HP.d, HP.z)}">
      <circle cx="37" cy="44" r="27" class="grille"/>
      <g class="fan"><g class="blades">
        ${[0, 72, 144, 216, 288].map((a) => `<path d="M0,0 C6,-6 18,-8 22,-2 C16,0 8,2 0,0 Z" transform="rotate(${a})" class="blade"/>`).join("")}
        <circle r="4" class="hub"/>
      </g></g>
      <g class="grille-lines">${[-18, -9, 0, 9, 18].map((o) => `<line x1="${37 - 25}" y1="${44 + o}" x2="${37 + 25}" y2="${44 + o}"/>`).join("")}</g>
      <rect x="2" y="78" width="70" height="4" class="hp-stripe"/>
    </g>`);
  // Seitlich: Lamellen
  s.push(`<g transform="${faceX(HP.x + HP.w, HP.y + HP.d, HP.z)}">${[16, 26, 36, 46, 56, 66].map((y) => `<line x1="4" y1="${y}" x2="30" y2="${y}" class="louver"/>`).join("")}</g>`);
  // Frost
  s.push(`<g class="frost">${box(HP.x - 1, HP.y - 1, HP.z, HP.w + 2, HP.d + 2, HP.h + 1, "frost-body")}
    <text x="${iso(HP.x + HP.w / 2, HP.y + HP.d, 60)[0]}" y="${iso(HP.x + HP.w / 2, HP.y + HP.d, 60)[1]}" class="snow">❄</text></g>`);
  s.push(`</g>`);

  // Speicher (Zylinder)
  const T = TANK;
  const rx = T.r * C30 * Math.SQRT2, ry = T.r * S30 * Math.SQRT2;
  const cb = iso(T.cx, T.cy, 0), ct = iso(T.cx, T.cy, T.h);
  s.push(`<g class="tank">
    <ellipse cx="${cb[0]}" cy="${cb[1] + 3}" rx="${rx + 4}" ry="${ry + 3}" class="t-shadow" filter="url(#soft)"/>
    <path d="M${cb[0] - rx},${cb[1]} A${rx},${ry} 0 0 0 ${cb[0] + rx},${cb[1]} L${ct[0] + rx},${ct[1]} A${rx},${ry} 0 0 1 ${ct[0] - rx},${ct[1]} Z" fill="url(#tankGrad)" class="t-water"/>
    <g class="coil">${Array.from({ length: 6 }, (_, i) => {
      const y = cb[1] - 14 - i * 11;
      return `<path d="M${cb[0] - rx * 0.6},${y} Q${cb[0]},${y + 8} ${cb[0] + rx * 0.6},${y - 4}"/>`;
    }).join("")}</g>
    <g class="bubbles">${Array.from({ length: 7 }, (_, i) => `<circle cx="${cb[0] - rx * 0.5 + (i * 37) % (rx)}" cy="${cb[1] - 10}" r="${1.2 + (i % 3) * 0.6}" style="animation-delay:${(i * 0.53).toFixed(2)}s"/>`).join("")}</g>
    <path d="M${cb[0] - rx},${cb[1]} A${rx},${ry} 0 0 0 ${cb[0] + rx},${cb[1]} L${ct[0] + rx},${ct[1]} A${rx},${ry} 0 0 1 ${ct[0] - rx},${ct[1]} Z" fill="url(#glass)"/>
    <ellipse cx="${ct[0]}" cy="${ct[1]}" rx="${rx}" ry="${ry}" class="t-top"/>
    <path d="M${cb[0] - rx},${cb[1]} A${rx},${ry} 0 0 0 ${cb[0] + rx},${cb[1]}" class="t-rim"/>
  </g>`);

  // Heizkörper
  const R = RAD;
  s.push(`<g class="rad">${box(R.x, R.y, R.z, R.w, R.d, R.h, "rad-body")}
    <g transform="${faceY(R.x, R.y + R.d, R.z)}">
      <rect x="0" y="0" width="${R.w}" height="${R.h}" fill="url(#radGrad)" opacity=".85"/>
      ${Array.from({ length: 11 }, (_, i) => `<line x1="${4 + i * 7.6}" y1="3" x2="${4 + i * 7.6}" y2="${R.h - 3}" class="fin"/>`).join("")}
    </g>
    <g class="shimmer">${[0, 1, 2, 3].map((i) => {
      const p = iso(R.x + 12 + i * 20, R.y + R.d, R.z + R.h + 6);
      return `<path d="M${p[0]},${p[1]} q4,-6 0,-12 q-4,-6 0,-12" style="animation-delay:${(i * 0.45).toFixed(2)}s"/>`;
    }).join("")}</g>
  </g>`);

  // Energiequellen (unten links), Leitung zur Wärmepumpe
  const hpFoot = iso(HP.x + HP.w * 0.25, HP.y + HP.d, 0);
  s.push(`<g class="energy">
    <path id="e-line" class="e-line" d="M28,252 L28,236 L104,236 L104,252 M66,252 L66,236 M66,236 L66,${(hpFoot[1] + 46).toFixed(1)} L${hpFoot[0].toFixed(1)},${(hpFoot[1] + 46).toFixed(1)} L${hpFoot[0].toFixed(1)},${(hpFoot[1] + 2).toFixed(1)}"/>
    <path id="e-flow" class="e-flow" d="M66,236 L66,${(hpFoot[1] + 46).toFixed(1)} L${hpFoot[0].toFixed(1)},${(hpFoot[1] + 46).toFixed(1)} L${hpFoot[0].toFixed(1)},${(hpFoot[1] + 2).toFixed(1)}"/>
    <g class="src" id="src-pv" transform="translate(28,264)"><circle r="12" class="src-bg"/><g class="ico"><circle r="4"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="0" y1="-6.5" x2="0" y2="-8.5" transform="rotate(${a})"/>`).join("")}</g><text y="23" class="src-lbl">${t.pv}</text><text y="32" class="src-val" id="v-pv"></text></g>
    <g class="src" id="src-bat" transform="translate(66,264)"><circle r="12" class="src-bg"/><g class="ico"><rect x="-4" y="-6" width="8" height="12" rx="1.5"/><rect x="-1.6" y="-8" width="3.2" height="2"/></g><text y="23" class="src-lbl">${t.battery}</text><text y="32" class="src-val" id="v-bat"></text></g>
    <g class="src" id="src-grid" transform="translate(104,264)"><circle r="12" class="src-bg"/><g class="ico"><path d="M-5,7 L0,-7 L5,7 M-6,-2 L6,-2 M-4,3 L4,3"/></g><text y="23" class="src-lbl">${t.grid}</text><text y="32" class="src-val" id="v-grid"></text></g>
  </g>`);

  // Beschriftungen
  const lbl = (id, pt, anchor, cls) => `<text id="${id}" x="${pt[0].toFixed(1)}" y="${pt[1].toFixed(1)}" text-anchor="${anchor || "middle"}" class="${cls || "lbl"}"></text>`;
  s.push(lbl("l-hpout", iso(-58, -6, 46)));
  s.push(lbl("l-hcflow", iso(10, 60, 46)));
  s.push(lbl("l-hcret", iso(10, 80, 2), "middle", "lbl lbl-cold"));
  s.push(lbl("l-hcset", iso(10, 60, 58), "middle", "lbl lbl-sub"));
  s.push(lbl("l-tank", [ct[0], ct[1] + 26], "middle", "lbl lbl-big"));
  s.push(lbl("l-tankset", [ct[0], ct[1] + 38], "middle", "lbl lbl-sub lbl-on-tank"));
  s.push(lbl("l-room", [iso(H.x + H.w / 2, H.y + H.d / 2, H.h + 8)[0], iso(H.x + H.w / 2, H.y + H.d / 2, H.h + 8)[1] - 30], "middle", "lbl lbl-big"));
  s.push(lbl("l-roomset", [iso(H.x + H.w / 2, H.y + H.d / 2, H.h + 8)[0], iso(H.x + H.w / 2, H.y + H.d / 2, H.h + 8)[1] - 19], "middle", "lbl lbl-sub"));
  s.push(`</svg>`);
  return s.join("");
}

const STYLE = `
:host { --hpi-floor: rgba(127,127,127,.10); }
ha-card { overflow: hidden; padding: 12px 12px 10px; color: var(--primary-text-color); }
.head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin: 2px 4px 6px; }
.title { font-size: 1.15rem; font-weight: 600; }
.mode { font-size: .85rem; font-weight: 600; padding: 4px 10px; border-radius: 999px; background: var(--hpi-mode-bg, rgba(127,127,127,.18)); color: var(--hpi-mode-fg, var(--primary-text-color)); transition: background .4s; }
.chips { display:grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap:6px; margin: 4px 0 6px; }
.chip { background: var(--secondary-background-color, rgba(127,127,127,.12)); border-radius: 12px; padding: 6px 8px; text-align:center; }
.chip .v { font-size: 1.02rem; font-weight: 600; }
.chip .k { font-size: .72rem; color: var(--secondary-text-color); }
svg { width: 100%; height: auto; display:block; overflow: visible; }
text { font-family: var(--primary-font-family, Roboto, sans-serif); }

.f-t { fill: var(--hpi-top, #f3f4f6); } .f-l { fill: var(--hpi-left, #d1d5db); } .f-r { fill: var(--hpi-right, #9ca3af); }
.hp-body .f-t { fill:#f5f5f4; } .hp-body .f-l { fill:#e7e5e4; } .hp-body .f-r { fill:#a8a29e; }
.grille { fill:#1f2937; stroke:#9ca3af; stroke-width:1.5; }
.blade { fill:#cbd5e1; } .hub { fill:#64748b; }
.grille-lines line { stroke: rgba(148,163,184,.45); stroke-width:.8; }
.louver { stroke:#78716c; stroke-width:1.6; stroke-linecap:round; }
.hp-stripe { fill: var(--hpi-accent, #0ea5e9); opacity:.9; }
.fan { transform: translate(37px,44px); }
.blades { animation: spin var(--fan-dur, 0s) linear infinite; transform-box: view-box; transform-origin: 0 0; }
.off .blades, .defrost .blades { animation-play-state: paused; }
@keyframes spin { to { transform: rotate(360deg); } }

.frost { opacity: 0; transition: opacity .8s; }
.frost-body .f-t, .frost-body .f-l, .frost-body .f-r { fill: #e0f2fe; opacity:.55; }
.snow { font-size: 26px; fill: #0ea5e9; text-anchor: middle; }
.defrost .frost { opacity: 1; animation: frostpulse 2.4s ease-in-out infinite; }
@keyframes frostpulse { 50% { opacity: .7; } }

.house-body .f-t { fill:#57534e; } .house-body .f-l { fill:#d6d3d1; } .house-body .f-r { fill:#a8a29e; }
.roof-l { fill:#b45309; } .roof-r { fill:#92400e; }
.win { fill:#334155; transition: fill .6s; }
.warm .win { fill:#fbbf24; filter: drop-shadow(0 0 3px rgba(251,191,36,.8)); }

.p-shadow { fill:none; stroke: rgba(0,0,0,.22); stroke-width:8; stroke-linecap:round; stroke-linejoin:round; }
.p-tube { fill:none; stroke: var(--c, #6b7280); stroke-width:7; stroke-linecap:round; stroke-linejoin:round; transition: stroke .8s, opacity .5s; }
.p-gloss { fill:none; stroke: rgba(255,255,255,.35); stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.p-flow { fill:none; stroke: rgba(255,255,255,.85); stroke-width:2.6; stroke-linecap:round; stroke-dasharray: 1.5 13; opacity:0; }
.pipe.active .p-flow { opacity: 1; animation: flow var(--flow-dur, 1.6s) linear infinite; }
.pipe.reverse .p-flow { animation-direction: reverse; }
.pipe.idle .p-tube { opacity:.45; }
@keyframes flow { to { stroke-dashoffset: -29; } }

.v-body { fill:#334155; stroke:#94a3b8; stroke-width:1.2; }
.v-ind { fill:#f59e0b; } .v-flag { transition: transform .6s; transform-box: view-box; transform-origin: 0 0; }
.dhwmode .v-flag { transform: rotate(-60deg); }
.heatmode .v-flag { transform: rotate(60deg); }

.t-shadow { fill: rgba(0,0,0,.25); }
.t-water { transition: opacity .5s; }
.t-top { fill: #e5e7eb; stroke:#9ca3af; stroke-width:1; }
.t-rim { fill:none; stroke: rgba(0,0,0,.35); stroke-width:1; }
.coil path { fill:none; stroke: rgba(255,255,255,.25); stroke-width:2; stroke-linecap:round; transition: stroke .6s; }
.dhwmode .coil path { stroke: rgba(255,240,200,.9); filter: url(#glow); }
.bubbles circle { fill: rgba(255,255,255,.75); opacity:0; }
.dhwmode .bubbles circle { animation: rise 3.2s ease-in infinite; }
@keyframes rise { 0% { transform: translateY(0); opacity:0; } 15% { opacity:.9; } 100% { transform: translateY(-80px); opacity:0; } }

.rad-body .f-t { fill:#f1f5f9; } .rad-body .f-l { fill:#e2e8f0; } .rad-body .f-r { fill:#cbd5e1; }
.fin { stroke: rgba(255,255,255,.55); stroke-width:1.6; }
.shimmer path { fill:none; stroke: rgba(253,186,116,.8); stroke-width:1.2; stroke-linecap:round; opacity:0; }
.heatmode .shimmer path { animation: heat 2.2s ease-in-out infinite; }
@keyframes heat { 0% { opacity:0; transform: translateY(4px); } 40% { opacity:.9; } 100% { opacity:0; transform: translateY(-10px); } }

.src-bg { fill: var(--secondary-background-color, rgba(127,127,127,.15)); stroke: rgba(148,163,184,.5); }
.ico { stroke: var(--primary-text-color); fill: none; stroke-width:1.3; }
.ico circle, .ico rect { fill:none; }
.src.on .src-bg { stroke: #f59e0b; stroke-width:1.6; }
.src-lbl { font-size: 8px; text-anchor: middle; fill: var(--secondary-text-color); }
.src-val { font-size: 8px; text-anchor: middle; fill: var(--primary-text-color); font-weight:600; }
.e-line { fill:none; stroke: rgba(148,163,184,.45); stroke-width:1.5; }
.e-flow { fill:none; stroke:#f59e0b; stroke-width:2.2; stroke-dasharray: 2 8; opacity:0; stroke-linecap: round; }
.epower .e-flow { opacity:1; animation: eflow .9s linear infinite; }
@keyframes eflow { to { stroke-dashoffset: -20; } }

.lbl { font-size: 10px; font-weight: 600; fill: var(--primary-text-color); paint-order: stroke; stroke: var(--ha-card-background, var(--card-background-color, #1c1c1c)); stroke-width: 3px; stroke-linejoin: round; }
.lbl-cold { fill: #60a5fa; }
.lbl-sub { font-size: 8px; font-weight: 500; fill: var(--secondary-text-color); }
.lbl-big { font-size: 13px; font-weight: 700; }
.lbl-on-tank { fill: rgba(255,255,255,.9); stroke: none; }
#l-tank { fill:#fff; stroke:none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.5)); }
.lbl-mode { font-size: 10px; }

.tiles { display:grid; grid-template-columns: repeat(auto-fit, minmax(96px,1fr)); gap:6px; margin-top: 4px; }
@media (prefers-reduced-motion: reduce) {
  .blades, .p-flow, .bubbles circle, .shimmer path, .e-flow, .frost { animation: none !important; }
}
`;

class HeatpumpIsoCard extends HTMLElement {
  static getStubConfig() {
    return { preset: "emsesp" };
  }

  setConfig(config) {
    if (!config) throw new Error("Keine Konfiguration");
    const preset = PRESETS[config.preset || "emsesp"] || {};
    this._config = {
      title: config.title,
      language: config.language || "de",
      tiles: config.tiles || [],
      ...config,
      entities: { ...preset, ...(config.entities || {}) },
    };
    this._t = TEXT[this._config.language] || TEXT.de;
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() { return 7; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  /* ---- Werte ---- */
  _st(key) {
    const id = this._config.entities[key];
    if (!id || !this._hass) return undefined;
    return this._hass.states[id];
  }
  _num(key) {
    const s = this._st(key);
    if (!s) return null;
    const v = parseFloat(s.state);
    if (isNaN(v)) return null;
    const u = (s.attributes && s.attributes.unit_of_measurement) || "";
    if (u === "kW" && (key === "power" || key === "heat_output" || key === "pv" || key === "battery" || key === "grid")) return v * 1000;
    return v;
  }
  _on(key) {
    const s = this._st(key);
    return !!s && ["on", "true", "heat", "heating", "open"].includes(String(s.state).toLowerCase());
  }
  _fmtT(v) { return v === null ? "–" : `${v.toFixed(1).replace(".", ",")} °C`; }
  _fmtW(v) {
    if (v === null) return "–";
    const a = Math.abs(v);
    return a >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} kW` : `${Math.round(v)} W`;
  }

  _mode() {
    const s = this._st("status");
    const txt = s ? String(s.state).toLowerCase() : "";
    const map = this._config.status_map || {};
    const check = (k, defs) => (map[k] || defs).some((w) => txt.includes(String(w).toLowerCase()));
    if (check("defrost", ["abtau", "defrost"])) return "defrost";
    if (check("cooling", ["kühl", "cool"])) return "cooling";
    if (check("dhw", ["warmwasser", "dhw", "hot water", "tapwater"])) return "dhw";
    if (check("heating", ["heiz", "heat"])) return "heating";
    if (check("off", ["aus", "off", "standby", "bereit", "idle", "keine", "none"])) return "idle";
    const comp = this._num("compressor");
    if (comp && comp > 0) return this._on("valve_dhw") ? "dhw" : "heating";
    return "idle";
  }

  _build() {
    const t = this._t;
    const title = this._config.title === undefined ? t.hp : this._config.title;
    this.shadowRoot || this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
      <ha-card>
        <div class="head">${title ? `<div class="title">${title}</div>` : "<div></div>"}<div class="mode" id="mode"></div></div>
        <div class="chips">
          <div class="chip"><div class="v" id="c-power">–</div><div class="k">${t.power}</div></div>
          <div class="chip"><div class="v" id="c-heat">–</div><div class="k">${t.heat}</div></div>
          <div class="chip"><div class="v" id="c-cop">–</div><div class="k">${t.cop_now}</div></div>
          <div class="chip"><div class="v" id="c-out">–</div><div class="k">${t.outside}</div></div>
        </div>
        <div id="scene">${buildSvg(t)}</div>
        <div class="tiles" id="tiles"></div>
      </ha-card>`;
    const tiles = this._config.tiles || [];
    this.shadowRoot.getElementById("tiles").innerHTML = tiles
      .map((tl, i) => `<div class="chip"><div class="v" id="tile-${i}">–</div><div class="k">${tl.name || ""}</div></div>`)
      .join("");
    this.shadowRoot.querySelectorAll(".chip, #scene").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el));
    });
    this._built = true;
  }

  _moreInfo(el) {
    const map = { "c-power": "power", "c-heat": "heat_output", "c-out": "outside" };
    const v = el.querySelector(".v");
    let id = null;
    if (v && map[v.id]) id = this._config.entities[map[v.id]];
    if (v && v.id.startsWith("tile-")) id = (this._config.tiles[parseInt(v.id.slice(5))] || {}).entity;
    if (!id && el.id === "scene") id = this._config.entities.status;
    if (!id) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId: id };
    this.dispatchEvent(ev);
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const r = this.shadowRoot;
    const $ = (id) => r.getElementById(id);
    const t = this._t;
    const mode = this._mode();
    const scene = $("scene");

    const flow = this._num("flow"), ret = this._num("return");
    const hcFlow = this._num("hc_flow") ?? flow, hcRet = this._num("hc_return") ?? ret;
    const dhw = this._num("dhw_temp"), dhwBot = this._num("dhw_temp_bottom");
    const power = this._num("power"), heat = this._num("heat_output");
    const comp = this._num("compressor"), pump = this._num("pump");
    const running = (comp !== null ? comp > 0 : (power || 0) > 150) || mode === "defrost";
    const pumpOn = pump !== null ? pump > 0 : this._on("pump") || running;

    // Klassen
    scene.className = [
      mode === "defrost" ? "defrost" : "",
      !running ? "off" : "",
      mode === "dhw" ? "dhwmode" : "",
      mode === "heating" ? "heatmode" : "",
      (mode === "heating" || mode === "defrost") ? "warm" : "",
    ].join(" ");
    const modeColors = { heating: ["rgba(249,115,22,.22)", "#fb923c"], dhw: ["rgba(239,68,68,.22)", "#f87171"], defrost: ["rgba(14,165,233,.22)", "#38bdf8"], cooling: ["rgba(59,130,246,.22)", "#60a5fa"], idle: ["rgba(127,127,127,.18)", "var(--secondary-text-color)"] };
    const mc = modeColors[mode] || modeColors.idle;
    const modeEl = $("mode");
    const aux = this._num("aux_heater");
    modeEl.textContent = (t[mode] || mode) + (running && comp ? ` · ${Math.round(comp)} %` : "") + (aux ? ` · ${t.aux} ${Math.round(aux)} %` : "");
    modeEl.style.setProperty("--hpi-mode-bg", mc[0]);
    modeEl.style.setProperty("--hpi-mode-fg", mc[1]);

    // Lüfter: schneller bei mehr Verdichterleistung
    const fanDur = running && comp ? Math.max(0.35, 2.6 - comp / 40) : 0;
    scene.style.setProperty("--fan-dur", fanDur ? `${fanDur.toFixed(2)}s` : "0s");
    // Wasser: schneller bei mehr Pumpenleistung
    const fDur = pump !== null && pump > 0 ? Math.max(0.5, 2.4 - pump / 50) : 1.6;
    scene.style.setProperty("--flow-dur", `${fDur.toFixed(2)}s`);

    // Rohre
    const setPipe = (id, temp, active, reverse, cold) => {
      const g = $(id);
      if (!g) return;
      g.style.setProperty("--c", tempColor(temp, cold));
      g.classList.toggle("active", !!active);
      g.classList.toggle("idle", !active);
      g.classList.toggle("reverse", !!reverse);
    };
    const rev = mode === "defrost";
    const toDhw = mode === "dhw";
    setPipe("hp_out", flow, pumpOn, rev);
    setPipe("hc_flow", toDhw ? hcFlow : (hcFlow ?? flow), pumpOn && !toDhw, rev);
    setPipe("hc_return", hcRet ?? ret, pumpOn && !toDhw, rev, true);
    setPipe("dhw_flow", flow, pumpOn && toDhw, rev);
    setPipe("dhw_return", ret, pumpOn && toDhw, rev, true);

    // Speicher
    const top = dhw, bot = dhwBot ?? (dhw !== null ? dhw - 6 : null);
    $("tankTop").setAttribute("stop-color", tempColor(top));
    $("tankBot").setAttribute("stop-color", tempColor(bot));
    $("l-tank").textContent = this._fmtT(dhw);
    const dt = this._num("dhw_target");
    $("l-tankset").textContent = dt !== null ? `${t.target} ${dt.toFixed(0)} °C` : "";

    // Heizkörper
    $("radA").setAttribute("stop-color", tempColor(hcFlow));
    $("radB").setAttribute("stop-color", tempColor(hcRet, true));

    // Beschriftungen
    $("l-hpout").textContent = this._fmtT(flow);
    $("l-hcflow").textContent = this._fmtT(hcFlow);
    $("l-hcret").textContent = this._fmtT(hcRet);
    const hs = this._num("hc_target");
    $("l-hcset").textContent = hs !== null ? `${t.target} ${hs.toFixed(0)} °C` : "";
    $("l-room").textContent = this._fmtT(this._num("room_temp"));
    const rs = this._num("room_target");
    $("l-roomset").textContent = rs !== null ? `${t.room} · ${t.target} ${rs.toFixed(1).replace(".", ",")} °C` : t.room;
                    
    // Chips
    $("c-power").textContent = this._fmtW(power);
    $("c-heat").textContent = this._fmtW(heat);
    $("c-cop").textContent = power && heat && power > 50 ? (heat / power).toFixed(1).replace(".", ",") : "–";
    $("c-out").textContent = this._fmtT(this._num("outside"));

    // Energiequellen
    const pv = this._num("pv"), bat = this._num("battery"), grid = this._num("grid");
    const showE = ["pv", "battery", "grid"].some((k) => this._config.entities[k]);
    r.querySelector(".energy").style.display = showE ? "" : "none";
    $("v-pv").textContent = pv !== null ? this._fmtW(pv) : "";
    $("v-bat").textContent = bat !== null ? this._fmtW(bat) : "";
    $("v-grid").textContent = grid !== null ? this._fmtW(grid) : "";
    $("src-pv").classList.toggle("on", (pv || 0) > 20);
    $("src-bat").classList.toggle("on", (bat || 0) > 20);
    $("src-grid").classList.toggle("on", (grid || 0) > 20);
    scene.classList.toggle("epower", running && (power || 0) > 50);

    // Kacheln
    (this._config.tiles || []).forEach((tl, i) => {
      const el = $(`tile-${i}`);
      const s = tl.entity && this._hass.states[tl.entity];
      if (!el) return;
      if (!s) { el.textContent = "–"; return; }
      const v = parseFloat(s.state);
      const unit = tl.unit !== undefined ? tl.unit : (s.attributes.unit_of_measurement || "");
      const dec = tl.decimals !== undefined ? tl.decimals : 1;
      el.textContent = isNaN(v) ? s.state : `${v.toFixed(dec).replace(".", ",")}${unit ? " " + unit : ""}`;
    });
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, HeatpumpIsoCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) {
  window.customCards.push({
    type: TAG,
    name: "Heatpump Iso Card",
    description: "Isometrische, animierte Darstellung einer Wärmepumpe mit Heizkreis und Warmwasser",
    preview: false,
    documentationURL: "https://github.com/pumabaer/ha-heatpump-flow-card",
  });
}
console.info(`%c HEATPUMP-ISO-CARD %c ${CARD_VERSION} `, "background:#f97316;color:#fff;font-weight:700", "background:#334155;color:#fff");
