/*
 * Heatpump Duo Card – Wärmepumpe mit Außen- und Inneneinheit als animiertes Hydraulikschema für Home Assistant
 * https://github.com/pumabaer/ha-heatpump-flow-card
 * MIT License
 */
const CARD_VERSION = "2026.12.0";
const TAG2 = "heatpump-duo-card";

const PRESET2 = {
  status: "sensor.boiler_compressor_activity",
  power: "sensor.boiler_compressor_current_power",
  heat_output: "sensor.boiler_compressor_power_output",
  compressor: "sensor.boiler_compressor_speed",
  pump_primary: "sensor.boiler_circulation_pump_speed",   // PC0
  pump_hc: "binary_sensor.boiler_pc1",                      // PC1
  valve_dhw: "binary_sensor.boiler_dhw_3_way_valve_active", // VW1
  tc1: "sensor.boiler_heat_carrier_forward_tc1",
  tc0: "sensor.boiler_heat_carrier_return_tc0",
  tc3: "sensor.boiler_condenser_temperature_tc3",
  evap: "sensor.boiler_low_pressure_side_temperature_pl1",
  t0: "sensor.boiler_current_flow_temperature",
  hc_flow: "sensor.boiler_current_flow_temperature",
  hc_return: "sensor.boiler_return_temperature",
  hc_target: "number.boiler_selected_flow_temperature",
  dhw_temp: "sensor.boiler_dhw_current_intern_temperature",
  dhw_temp_bottom: "sensor.boiler_dhw_current_extern_temperature",
  dhw_target: "number.boiler_dhw_selected_temperature",
  room_temp: "sensor.thermostat_hc1_current_room_temperature",
  room_target: "number.thermostat_hc1_selected_room_temperature",
  outside: "sensor.boiler_outside_temperature",
  air_inlet: "sensor.boiler_air_inlet_temperature_tl2",
  aux_heater: "sensor.boiler_aux_heater_level",
};

const T2 = { heating: "Heizen", dhw: "Warmwasser", defrost: "Abtauen", idle: "Bereit", cooling: "Kühlen" };

function warm(t) {
  if (t == null || isNaN(t)) return "#6b7280";
  const f = Math.max(0, Math.min(1, (t - 25) / 35));
  const S = [[0, [250, 204, 21]], [0.35, [251, 146, 60]], [0.7, [239, 68, 68]], [1, [190, 18, 60]]];
  for (let i = 1; i < S.length; i++) if (f <= S[i][0]) {
    const k = (f - S[i - 1][0]) / (S[i][0] - S[i - 1][0]);
    return `rgb(${S[i - 1][1].map((v, j) => Math.round(v + (S[i][1][j] - v) * k)).join(",")})`;
  }
  return "rgb(190,18,60)";
}
function cold(t) {
  if (t == null || isNaN(t)) return "#6b7280";
  const f = Math.max(0, Math.min(1, (t - 20) / 25));
  const a = [99, 102, 241], b = [56, 189, 248];
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(",")})`;
}

/* Rohr: Schatten, Rohr, Glanz, fließende Punkte */
const pipe = (id, d) => `<g class="pipe" id="${id}"><path class="ps" d="${d}"/><path class="pt" d="${d}"/><path class="pg" d="${d}"/><path class="pf" d="${d}"/></g>`;
/* Fühler-Markierung mit Wert */
const sensor = (id, x, y, side, name) => `<g class="sens" transform="translate(${x},${y})">
  <circle r="4.2" class="s-dot"/>
  <text class="s-val" id="${id}" x="${side === "r" ? -8 : 0}" y="${side === "b" ? 17 : side === "r" ? 3.5 : -9}" text-anchor="${side === "r" ? "end" : "middle"}"></text>
  ${name ? `<text class="s-name" x="0" y="${side === "b" ? 26 : -19}" text-anchor="middle">${name}</text>` : ""}
</g>`;
const pumpIcon = (id, x, y, lbl, up) => `<g class="pump" id="${id}" transform="translate(${x},${y})"><circle r="8.5" class="pu-bg"/><g class="pu-rot"><path d="M0,-5.5 L4.8,2.8 L-4.8,2.8 Z" class="pu-tri"/></g><text y="${up ? -13 : 20}" class="c-lbl" text-anchor="middle">${lbl}</text></g>`;

function svg2() {
  return `<svg viewBox="0 0 440 330" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bufG" x1="0" y1="0" x2="0" y2="1"><stop id="bufTop" offset="0" stop-color="#f97316"/><stop id="bufBot" offset="1" stop-color="#3b82f6"/></linearGradient>
    <linearGradient id="dhwG" x1="0" y1="0" x2="0" y2="1"><stop id="dhwTop" offset="0" stop-color="#ef4444"/><stop id="dhwBot" offset="1" stop-color="#f59e0b"/></linearGradient>
    <linearGradient id="radG" x1="0" y1="0" x2="0" y2="1"><stop id="radA" offset="0" stop-color="#f97316"/><stop id="radB" offset="1" stop-color="#3b82f6"/></linearGradient>
    <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff" stop-opacity=".28"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>

  <!-- Strom -->
  <g class="energy">
    <g class="src" id="src-pv" transform="translate(22,22)"><circle r="12" class="src-bg"/><g class="ico"><circle r="4"/>${[0,45,90,135,180,225,270,315].map(a=>`<line x1="0" y1="-6.5" x2="0" y2="-8.5" transform="rotate(${a})"/>`).join("")}</g><text x="17" y="-1" class="src-lbl">PV</text><text x="17" y="9" class="src-val" id="v-pv"></text></g>
    <g class="src" id="src-bat" transform="translate(22,58)"><circle r="12" class="src-bg"/><g class="ico"><rect x="-4" y="-6" width="8" height="12" rx="1.5"/><rect x="-1.6" y="-8" width="3.2" height="2"/></g><text x="17" y="-1" class="src-lbl">Akku</text><text x="17" y="9" class="src-val" id="v-bat"></text></g>
    <g class="src" id="src-grid" transform="translate(102,22)"><circle r="12" class="src-bg"/><g class="ico"><path d="M-5,7 L0,-7 L5,7 M-6,-2 L6,-2 M-4,3 L4,3"/></g><text x="17" y="-1" class="src-lbl">Netz</text><text x="17" y="9" class="src-val" id="v-grid"></text></g>
    <path class="e-line" d="M34,22 L90,22 M22,34 L22,46 M22,70 L22,78 L76,78 M102,34 L102,78 L76,78 L76,96"/>
    <path class="e-flow" d="M102,34 L102,78 L76,78 L76,96"/>
  </g>

  <!-- Wand -->
  <line x1="159" y1="84" x2="159" y2="322" class="wall"/>
  <text x="155" y="92" class="wall-t" text-anchor="end">außen</text>
  <text x="163" y="92" class="wall-t">innen</text>

  <!-- Inneneinheit (Gehäuse unter den Rohren) -->
  <rect x="176" y="98" width="118" height="200" rx="10" class="idu-body"/>
  <text x="235" y="114" text-anchor="middle" class="u-title i-title">Inneneinheit</text>

  <!-- Rohre -->
  ${pipe("p_tc0", "M302,250 L144,250")}
  ${pipe("p_buf_ret", "M244,232 L244,250")}
  ${pipe("p_dhw_ret", "M342,148 L342,158 L302,158 L302,250")}
  ${pipe("p_tc1", "M144,136 L236,136")}
  ${pipe("p_to_buf", "M244,144 L244,160")}
  ${pipe("p_to_dhw", "M252,136 L268,136 L268,104 L330,104")}
  ${pipe("p_hc_flow", "M280,180 L344,180 L344,222 L356,222")}
  ${pipe("p_hc_ret", "M356,292 L322,292 L322,214 L280,214")}

  <!-- Außeneinheit -->
  <g class="odu">
    <rect x="10" y="98" width="134" height="200" rx="10" class="odu-body"/>
    <rect x="10" y="98" width="134" height="200" rx="10" fill="url(#gloss)" opacity=".5"/>
    <rect x="10" y="98" width="134" height="6" rx="3" class="odu-stripe"/>
    <text x="77" y="120" text-anchor="middle" class="u-title">Außeneinheit</text>
    <circle cx="77" cy="176" r="42" class="grille"/>
    <g transform="translate(77,176)"><g class="blades">${[0,72,144,216,288].map(a=>`<path d="M0,0 C8,-8 27,-11 33,-3 C23,0 12,3 0,0 Z" transform="rotate(${a})" class="blade"/>`).join("")}<circle r="6" class="hub"/></g></g>
    ${[-30,-15,0,15,30].map(o=>`<line x1="${77-38}" y1="${176+o}" x2="${77+38}" y2="${176+o}" class="grl"/>`).join("")}
    <g class="frost"><rect x="10" y="98" width="134" height="200" rx="10" class="frost-b"/><text x="77" y="188" text-anchor="middle" class="snow">❄</text></g>
    <text x="77" y="244" text-anchor="middle" class="u-sub" id="l-comp"></text>
    <text x="77" y="257" text-anchor="middle" class="u-sub2" id="l-ref"></text>
    <text x="77" y="286" text-anchor="middle" class="u-cop" id="l-cop"></text>
    <text x="77" y="268" text-anchor="middle" class="u-air" id="l-air"></text>
  </g>

  <!-- Inneneinheit: Bauteile -->
  <g id="aux" transform="translate(196,136)"><path d="M-12,0 l3,-5 l3,10 l3,-10 l3,10 l3,-10 l3,10 l3,-5" class="aux"/><text y="-11" text-anchor="middle" class="c-lbl">Heizstab</text></g>
  <g id="vw1" transform="translate(244,136)"><circle r="8.5" class="v-body"/><path id="v-ind" d="" class="v-ind"/><text y="-12" text-anchor="middle" class="c-lbl">VW1</text></g>
  <rect x="208" y="160" width="72" height="72" rx="12" fill="url(#bufG)" class="buf"/>
  <rect x="208" y="160" width="72" height="72" rx="12" fill="url(#gloss)"/>
  <text x="244" y="196" text-anchor="middle" class="buf-t" id="l-buf"></text>
  <text x="244" y="208" text-anchor="middle" class="buf-s">Puffer 120 l</text>
  ${pumpIcon("pc0", 212, 250, "PC0")}
  ${pumpIcon("pc1", 322, 180, "PC1", true)}

  <!-- Fühler -->
  ${sensor("s-tc1", 159, 136, "t", "TC1")}
  ${sensor("s-tc0", 159, 250, "b", "TC0")}
  ${sensor("s-t0", 290, 180, "t", "T0")}
  ${sensor("s-hcf", 344, 204, "r", "")}
  ${sensor("s-hcr", 340, 292, "b", "")}

  <!-- Warmwasserspeicher -->
  <g class="dhw">
    <rect x="330" y="14" width="84" height="134" rx="12" fill="url(#dhwG)" class="tank"/>
    <rect x="330" y="14" width="84" height="134" rx="12" fill="url(#gloss)"/>
    <g class="coil">${[0,1,2,3].map(i=>`<path d="M344,${84+i*11} q28,7 56,-2"/>`).join("")}</g>
    <g class="bub">${[0,1,2,3,4,5].map(i=>`<circle cx="${348+i*9}" cy="126" r="${1.2+(i%3)*.5}" style="animation-delay:${(i*.5).toFixed(1)}s"/>`).join("")}</g>
    <text x="372" y="31" text-anchor="middle" class="tank-s">Warmwasser</text>
    <text x="372" y="52" text-anchor="middle" class="tank-t" id="l-dhw"></text>
    <text x="372" y="64" text-anchor="middle" class="tank-s" id="l-dhwset"></text>
    <text x="372" y="141" text-anchor="middle" class="tank-b" id="l-dhwbot"></text>
  </g>

  <!-- Heizkreis -->
  <g class="hc">
    <rect x="356" y="212" width="66" height="88" rx="5" fill="url(#radG)" class="rad"/>
    ${[0,1,2,3,4,5,6,7].map(i=>`<line x1="${363+i*7.4}" y1="217" x2="${363+i*7.4}" y2="295" class="fin"/>`).join("")}
    <g class="shim">${[0,1,2].map(i=>`<path d="M${368+i*18},208 q4,-6 0,-12 q-4,-6 0,-12" style="animation-delay:${(i*.5).toFixed(1)}s"/>`).join("")}</g>
    <text x="389" y="314" text-anchor="middle" class="c-lbl2">HK1</text>
  </g>
  <text x="436" y="168" text-anchor="end" class="room" id="l-room"></text>
  <text x="436" y="179" text-anchor="end" class="room-s" id="l-roomset"></text>
  </svg>`;
}

const CSS2 = `
ha-card{overflow:hidden;padding:12px 12px 10px;color:var(--primary-text-color)}
.head{display:flex;justify-content:space-between;align-items:center;margin:2px 4px 8px}
.title{font-size:1.15rem;font-weight:600}
.mode{font-size:.85rem;font-weight:600;padding:4px 10px;border-radius:999px;background:var(--mbg);color:var(--mfg)}
.chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:6px}
.chip{cursor:pointer;background:var(--secondary-background-color,rgba(127,127,127,.12));border-radius:12px;padding:6px 6px;text-align:center}
.chip .v{font-size:1rem;font-weight:600}.chip .k{font-size:.7rem;color:var(--secondary-text-color)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:6px;margin-top:4px}
svg{width:100%;height:auto;display:block}
text{font-family:var(--primary-font-family,Roboto,sans-serif)}
.ps{fill:none;stroke:rgba(0,0,0,.28);stroke-width:9;stroke-linecap:round;stroke-linejoin:round}
.pt{fill:none;stroke:var(--c,#6b7280);stroke-width:7;stroke-linecap:round;stroke-linejoin:round;transition:stroke .8s,opacity .5s}
.pg{fill:none;stroke:rgba(255,255,255,.3);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;transform:translateY(-1.6px)}
.pf{fill:none;stroke:rgba(255,255,255,.9);stroke-width:2.6;stroke-linecap:round;stroke-dasharray:1.5 12;opacity:0}
.pipe.on .pf{opacity:1;animation:fl var(--fd,1.4s) linear infinite}
.pipe.rev .pf{animation-direction:reverse}
.pipe.off .pt{opacity:.35}
@keyframes fl{to{stroke-dashoffset:-27}}
.wall{stroke:rgba(148,163,184,.45);stroke-width:1.5;stroke-dasharray:4 5}
.wall-t{font-size:8px;fill:var(--secondary-text-color);letter-spacing:.5px}
.odu-body{fill:#e7e5e4;stroke:#a8a29e;stroke-width:1}
.odu-stripe{fill:#0ea5e9}
.idu-body{fill:var(--secondary-background-color,rgba(127,127,127,.14));stroke:rgba(148,163,184,.5);stroke-width:1.2}
.u-title{font-size:10px;font-weight:700;fill:#44403c}
.i-title{fill:var(--primary-text-color)}
.grille{fill:#1f2937;stroke:#9ca3af;stroke-width:2}
.grl{stroke:rgba(148,163,184,.4);stroke-width:.9}
.blade{fill:#cbd5e1}.hub{fill:#64748b}
.blades{animation:spin var(--fan,0s) linear infinite}
.stop .blades{animation-play-state:paused}
@keyframes spin{to{transform:rotate(360deg)}}
.u-sub{font-size:8.5px;font-weight:600;fill:#44403c}
.u-sub2{font-size:7.5px;fill:#78716c}
.u-cop{font-size:9px;font-weight:700;fill:#16a34a}
.u-air{font-size:7.5px;fill:#78716c}
#l-cop{}
.frost{opacity:0;transition:opacity .8s}
.frost-b{fill:#e0f2fe;opacity:.6}
.snow{font-size:34px;fill:#0ea5e9}
.defrost .frost{opacity:1;animation:fp 2.4s ease-in-out infinite}
@keyframes fp{50%{opacity:.7}}
.s-dot{fill:var(--ha-card-background,#1c1c1e);stroke:var(--primary-text-color);stroke-width:1.4}
.s-val{font-size:10px;font-weight:700;fill:var(--primary-text-color);paint-order:stroke;stroke:var(--ha-card-background,#1c1c1e);stroke-width:3px}
.s-name{font-size:7px;fill:var(--secondary-text-color)}
.c-lbl{font-size:7px;fill:var(--secondary-text-color)}
.c-lbl2{font-size:8.5px;font-weight:600;fill:var(--secondary-text-color)}
.aux{fill:none;stroke:#78716c;stroke-width:1.8;stroke-linejoin:round}
.auxon .aux{stroke:#f97316;filter:url(#gl)}
.v-body{fill:#334155;stroke:#94a3b8;stroke-width:1.2}
.v-ind{stroke:#f59e0b;stroke-width:3;stroke-linecap:round;transition:transform .6s;transform-origin:0 0}
.dhwmode .v-ind{transform:rotate(0deg)}
.heatmode .v-ind{transform:rotate(0deg)}
.buf{stroke:rgba(0,0,0,.25)}
.buf-t{font-size:13px;font-weight:700;fill:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.buf-s{font-size:7.5px;fill:rgba(255,255,255,.9)}
.pu-bg{fill:#334155;stroke:#94a3b8;stroke-width:1.2}
.pu-tri{fill:#cbd5e1}
.pump.on .pu-tri{fill:#22c55e}
.pump.on .pu-rot{animation:spin 1.6s linear infinite}
.tank{stroke:rgba(0,0,0,.25)}
.tank-t{font-size:15px;font-weight:700;fill:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.tank-s{font-size:8px;fill:rgba(255,255,255,.9)}
.tank-b{font-size:10px;font-weight:700;fill:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.coil path{fill:none;stroke:rgba(255,255,255,.3);stroke-width:2.2;stroke-linecap:round}
.dhwmode .coil path{stroke:rgba(255,244,214,.95);filter:url(#gl)}
.bub circle{fill:rgba(255,255,255,.8);opacity:0}
.dhwmode .bub circle{animation:rise 3s ease-in infinite}
@keyframes rise{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-60px);opacity:0}}
.rad{stroke:rgba(0,0,0,.2)}
.fin{stroke:rgba(255,255,255,.5);stroke-width:1.6}
.shim path{fill:none;stroke:rgba(253,186,116,.85);stroke-width:1.3;stroke-linecap:round;opacity:0}
.hcon .shim path{animation:ht 2.2s ease-in-out infinite}
@keyframes ht{0%{opacity:0;transform:translateY(4px)}40%{opacity:.9}100%{opacity:0;transform:translateY(-8px)}}
.room{font-size:12px;font-weight:700;fill:var(--primary-text-color)}
.room-s{font-size:7.5px;fill:var(--secondary-text-color)}
.src-bg{fill:var(--secondary-background-color,rgba(127,127,127,.15));stroke:rgba(148,163,184,.5)}
.src.on .src-bg{stroke:#f59e0b;stroke-width:1.6}
.ico{stroke:var(--primary-text-color);fill:none;stroke-width:1.3}
.src-lbl{font-size:7.5px;fill:var(--secondary-text-color)}
.src-val{font-size:8px;font-weight:600;fill:var(--primary-text-color)}
.e-line{fill:none;stroke:rgba(148,163,184,.45);stroke-width:1.5}
.e-flow{fill:none;stroke:#f59e0b;stroke-width:2.2;stroke-dasharray:2 7;stroke-linecap:round;opacity:0}
.epw .e-flow{opacity:1;animation:ef .9s linear infinite}
@keyframes ef{to{stroke-dashoffset:-18}}
.pump .pu-rot{transform-box:fill-box;transform-origin:center}
.blades{transform-box:view-box;transform-origin:0 0}
@media (prefers-reduced-motion:reduce){.blades,.pf,.bub circle,.shim path,.e-flow,.pu-rot,.frost{animation:none!important}}
`;

class HeatpumpDuoCard extends HTMLElement {
  static getStubConfig() { return {}; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  setConfig(c) { this._c = { ...c, entities: { ...PRESET2, ...(c.entities || {}) } }; this._b = false; if (this._h) this._r(); }
  set hass(h) { this._h = h; this._r(); }
  getCardSize() { return 7; }
  _s(k) { const id = this._c.entities[k]; return id && this._h.states[id]; }
  _n(k) { const s = this._s(k); if (!s) return null; const v = parseFloat(s.state); if (isNaN(v)) return null; const u = s.attributes.unit_of_measurement; return u === "kW" && ["power", "heat_output", "pv", "battery", "grid"].includes(k) ? v * 1000 : v; }
  _on(k) { const s = this._s(k); return !!s && ["on", "true", "heat", "open"].includes(String(s.state).toLowerCase()); }
  _T(v) { return v == null ? "–" : `${v.toFixed(1).replace(".", ",")} °C`; }
  _W(v) { return v == null ? "–" : Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(2).replace(".", ",")} kW` : `${Math.round(v)} W`; }
  _mode() {
    const s = this._s("status"); const t = s ? String(s.state).toLowerCase() : "";
    if (/abtau|defrost/.test(t)) return "defrost";
    if (/warmwasser|dhw/.test(t)) return "dhw";
    if (/heiz|heat/.test(t)) return "heating";
    if (/kühl|cool/.test(t)) return "cooling";
    return "idle";
  }
  _build() {
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS2}</style><ha-card>
      <div class="head"><div class="title">${this._c.title ?? "Wärmepumpe"}</div><div class="mode" id="mode"></div></div>
      <div class="chips">
        <div class="chip"><div class="v" id="c-p">–</div><div class="k">Strom</div></div>
        <div class="chip"><div class="v" id="c-h">–</div><div class="k">Wärme</div></div>
        <div class="chip"><div class="v" id="c-c">–</div><div class="k">COP jetzt</div></div>
        <div class="chip"><div class="v" id="c-o">–</div><div class="k">Außen</div></div>
      </div>
      <div id="sc">${svg2()}</div>
      <div class="tiles">${(this._c.tiles || []).map((t, i) => `<div class="chip"><div class="v" id="t${i}">–</div><div class="k">${t.name}</div></div>`).join("")}</div>
    </ha-card>`;
    this.shadowRoot.getElementById("sc").addEventListener("click", () => this._more(this._c.entities.status));
    (this._c.tiles || []).forEach((t, i) => this.shadowRoot.getElementById(`t${i}`).parentElement.addEventListener("click", () => this._more(t.entity)));
    [["c-p", "power"], ["c-h", "heat_output"], ["c-o", "outside"]].forEach(([id, k]) => this.shadowRoot.getElementById(id).parentElement.addEventListener("click", () => this._more(this._c.entities[k])));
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
    const m = this._mode();
    const comp = this._n("compressor"), pc0 = this._n("pump_primary");
    const power = this._n("power"), heat = this._n("heat_output");
    const run = (comp ?? 0) > 0 || m === "defrost";
    const pc0on = pc0 != null ? pc0 > 0 : run;
    const pc1on = this._on("pump_hc");
    const aux = this._n("aux_heater") || 0;
    const sc = $("sc");
    sc.className = [m === "defrost" ? "defrost" : "", !run ? "stop" : "", m === "dhw" ? "dhwmode" : "", m === "heating" ? "heatmode" : "", pc1on ? "hcon" : "", aux > 0 ? "auxon" : "", run && (power || 0) > 50 ? "epw" : ""].join(" ");
    const col = { heating: ["rgba(249,115,22,.22)", "#fb923c"], dhw: ["rgba(239,68,68,.22)", "#f87171"], defrost: ["rgba(14,165,233,.22)", "#38bdf8"], idle: ["rgba(127,127,127,.18)", "var(--secondary-text-color)"], cooling: ["rgba(59,130,246,.22)", "#60a5fa"] }[m];
    const me = $("mode"); me.textContent = T2[m] + (run && comp ? ` · ${Math.round(comp)} %` : ""); me.style.setProperty("--mbg", col[0]); me.style.setProperty("--mfg", col[1]);
    sc.style.setProperty("--fan", run && comp ? `${Math.max(.35, 2.6 - comp / 40).toFixed(2)}s` : "0s");
    sc.style.setProperty("--fd", pc0 ? `${Math.max(.6, 2.2 - pc0 / 40).toFixed(2)}s` : "1.4s");

    const tc1 = this._n("tc1"), tc0 = this._n("tc0"), t0 = this._n("t0");
    const hf = this._n("hc_flow") ?? t0, hr = this._n("hc_return");
    const dhw = this._n("dhw_temp");
    const P = (id, c, on, rev) => { const g = $(id); g.style.setProperty("--c", c); g.classList.toggle("on", !!on); g.classList.toggle("off", !on); g.classList.toggle("rev", !!rev); };
    const rev = m === "defrost", toD = m === "dhw";
    P("p_tc1", warm(tc1), pc0on, rev);
    P("p_tc0", cold(tc0), pc0on, rev);
    P("p_to_buf", warm(tc1), pc0on && !toD, rev);
    P("p_buf_ret", cold(tc0), pc0on && !toD, rev);
    P("p_to_dhw", warm(tc1), pc0on && toD, rev);
    P("p_dhw_ret", cold(tc0), pc0on && toD, rev);
    P("p_hc_flow", warm(hf), pc1on, false);
    P("p_hc_ret", cold(hr), pc1on, false);
    $("v-ind").setAttribute("d", toD ? "M-6,0 L0,0 L6,0" : "M-6,0 L0,0 L0,6");
    $("pc0").classList.toggle("on", pc0on);
    $("pc1").classList.toggle("on", pc1on);
    $("bufTop").setAttribute("stop-color", warm(t0));
    $("bufBot").setAttribute("stop-color", cold(hr ?? tc0));
    $("dhwTop").setAttribute("stop-color", warm(dhw));
    const dhwB = this._n("dhw_temp_bottom");
    $("dhwBot").setAttribute("stop-color", dhwB != null ? (dhwB < 35 ? cold(dhwB) : warm(dhwB)) : warm(dhw != null ? dhw - 8 : null));
    $("l-dhwbot").textContent = dhwB != null ? `unten ${this._T(dhwB)}` : "";
    $("radA").setAttribute("stop-color", warm(hf));
    $("radB").setAttribute("stop-color", cold(hr));

    $("s-tc1").textContent = this._T(tc1);
    $("s-tc0").textContent = this._T(tc0);
    $("s-t0").textContent = this._T(t0);
    $("s-hcf").textContent = this._T(hf);
    $("s-hcr").textContent = this._T(hr);
    $("l-buf").textContent = this._T(t0);
    $("l-dhw").textContent = this._T(dhw);
    const dt = this._n("dhw_target"); $("l-dhwset").textContent = [dhwB != null ? "oben" : "", dt != null ? `Soll ${dt.toFixed(0)} °C` : ""].filter(Boolean).join(" · ");
    const rt = this._n("room_temp"), rs = this._n("room_target");
    $("l-room").textContent = rt != null ? `Räume ${this._T(rt)}` : "";
    const hs = this._n("hc_target");
    $("l-roomset").textContent = [rs != null ? `Soll ${rs.toFixed(1).replace(".", ",")} °C` : "", hs != null ? `VL-Soll ${hs.toFixed(0)} °C` : ""].filter(Boolean).join(" · ");
    const ev = this._n("evap"), tc3 = this._n("tc3");
    $("l-comp").textContent = comp != null ? `Verdichter ${Math.round(comp)} %` + (aux ? ` · Heizstab ${Math.round(aux)} %` : "") : "";
    $("l-ref").textContent = ev != null || tc3 != null ? `Verdampfer ${this._T(ev)} · TC3 ${this._T(tc3)}` : "";
    const air = this._n("air_inlet"); $("l-air").textContent = air != null ? `Luft-Eintritt ${this._T(air)}` : "";
    const cop = power && heat && power > 50 ? heat / power : null;
    $("l-cop").textContent = cop ? `COP ${cop.toFixed(1).replace(".", ",")}` : "";

    $("c-p").textContent = this._W(power); $("c-h").textContent = this._W(heat);
    $("c-c").textContent = cop ? cop.toFixed(1).replace(".", ",") : "–"; $("c-o").textContent = this._T(this._n("outside"));
    const pv = this._n("pv"), bat = this._n("battery"), grid = this._n("grid");
    $("v-pv").textContent = this._W(pv); $("v-bat").textContent = this._W(bat); $("v-grid").textContent = this._W(grid);
    $("src-pv").classList.toggle("on", (pv || 0) > 20); $("src-bat").classList.toggle("on", (bat || 0) > 20); $("src-grid").classList.toggle("on", (grid || 0) > 20);
    (this._c.tiles || []).forEach((t, i) => { const s = this._h.states[t.entity], el = $(`t${i}`); if (!s || !el) return; const v = parseFloat(s.state); el.textContent = isNaN(v) ? s.state : `${v.toFixed(t.decimals ?? 1).replace(".", ",")}${(t.unit ?? s.attributes.unit_of_measurement) ? " " + (t.unit ?? s.attributes.unit_of_measurement) : ""}`; });
  }
}
if (!customElements.get(TAG2)) customElements.define(TAG2, HeatpumpDuoCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG2)) {
  window.customCards.push({ type: TAG2, name: "Heatpump Duo Card", description: "Wärmepumpe mit Außen- und Inneneinheit als animiertes Hydraulikschema", preview: false, documentationURL: "https://github.com/pumabaer/ha-heatpump-flow-card" });
}
console.info(`%c HEATPUMP-DUO-CARD %c ${CARD_VERSION} `, "background:#f97316;color:#fff;font-weight:700", "background:#334155;color:#fff");
