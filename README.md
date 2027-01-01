# Heatpump Duo Card

<img src="images/icon.png" alt="Heatpump Duo Card" height="80">

**[English](#english) · [Deutsch](#deutsch)**

---

## English

Animated hydraulic schematic for heat pumps with an **outdoor and indoor unit** (e.g. Buderus/Bosch via EMS-ESP).
Shows the connecting pipes with their sensors, the components of the indoor unit, the hot water tank with heating coil,
the heating circuit and the refrigerant circuit – with flowing water, a spinning fan and temperature colours.

![Heating](images/heat.png)

| Hot water | Defrost | Off |
|---|---|---|
| ![Hot water](images/dhw.png) | ![Defrost](images/defrost.png) | ![Off](images/idle.png) |

Also in light mode:

<img src="images/light.png" width="420" alt="Light mode">

### What the card shows

- **Outdoor unit** with fan (spins faster the harder the compressor modulates), compressor in % as a bar on the left (like the icing bar, with a marker for the target speed), evaporator, air inlet and live COP.
- **Connecting pipes** outdoor ↔ indoor with **TC3 (flow from the outdoor unit)** and **TC0 (return)**; **TC1** sits after the electric heater, right before VW1.
- **Indoor unit** with electric heater (glows when running), diverter valve **VW1**, **buffer tank** with T0, primary pump **PC0** and heating circuit pump **PC1**.
- **Hot water tank** with temperature and target; with an optional second sensor at the bottom, additionally a gradient between both values. The coil glows while charging.
- **Heating circuit** with flow/return, radiator warm at the top, cold at the bottom, warm air above it; room temperature, room and flow target.
- **Operating modes**: heating (VW1 → buffer), hot water (VW1 → tank), defrost (outdoor unit iced up, primary circuit runs backwards), off.
- **PV / battery / grid** (optional) with power flow to the outdoor unit, at the top power, heat, COP and outside temperature, at the bottom freely selectable tiles.

The pipes are routed so that nothing crosses: the hot water return runs back underneath the heating circuit.

Pure SVG + CSS without external libraries, light and dark mode, `prefers-reduced-motion` is respected.

### Installation

<!-- ha-marketplace:exclude-start -->
[![Open in your Home Assistant's Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=pumabaer&repository=HA-Heatpump-Flow-Card&category=plugin)

**Marketplace / HACS:** use the button above, or add `https://github.com/pumabaer/ha-heatpump-flow-card` as a custom repository (type *Dashboard*) and install it.
As long as the card is not in the catalogue, the Marketplace needs a connection to GitHub.

**Manual:** copy `dist/heatpump-duo-card.js` to `/config/www/` and add it as a dashboard resource (`/local/heatpump-duo-card.js`, *JavaScript module*).
<!-- ha-marketplace:exclude-end -->

### Configuration

The card can be set up in the dashboard editor via the UI: options, entities (grouped, each showing its EMS-ESP default) and tiles. YAML still works as before.

Without any settings the standard EMS-ESP entities are used. Your own entities override them one by one:

```yaml
type: custom:heatpump-duo-card
title: Heat pump
buffer_volume: 120                        # optional, only for the label
entities:
  power: sensor.heatpump_power            # measured power (W or kW)
  hc_flow: sensor.heating_circuit_flow
  hc_return: sensor.heating_circuit_return
  pv: sensor.pv_power
  battery: sensor.battery_power
  grid: sensor.grid_power
tiles:
  - entity: sensor.hp_cop_heating_today
    name: COP heating today
    unit: ""
    decimals: 2
  - entity: sensor.hp_energy_today
    name: Energy today
```

#### Options

| Option | Meaning |
|---|---|
| `title` | Heading (default: "Wärmepumpe") |
| `buffer_volume` | Buffer size in litres for the label (optional) |
| `entities` | Entities, see below – only list deviations from the EMS-ESP default |
| `tiles` | Tiles below the schematic: `entity`, `name`, `unit`, `decimals` |
| `labels` | `true` shows the names of sensors, pumps and valve (TC1, PC0, VW1 …) and the buffer label (default: off) |
| `flow_speed` | Speed of the animated dots as a factor: `0.5` = half as fast, `2` = twice as fast (default: 1) |
| `refrigerant` | `false` hides the refrigerant circuit (default: shown if the sensors exist) |

PV, battery and grid only appear if the respective entity is set.
Each shows the share that goes into the heat pump (`power`): first from PV, then from the battery, the rest from the grid. This way the sum always matches "Strom" (power), even if the sensors measure the whole house.

#### Icing (optional)

If you have a sensor for the degree of icing (0–100 %, e.g. calculated yourself from evaporator and air temperature), enter it as `icing`.
The outdoor unit then gets an ice scale next to the fan, the fan frosts over as the value rises and ice crystals appear one by one.
From 85 % the scale pulses – the next defrost is coming up.

![Icing 20 %, 47 %, 91 % and defrost](images/icing.png)

#### Refrigerant circuit (optional)

If the heat pump provides sensors from the refrigerant circuit (with EMS-ESP e.g. TR1–TR6, PH1, PL1), a separate refrigerant circuit appears below the hydraulic schematic:
compressor → hot gas (TR6) → condenser (PH1) → liquid (TR3) → expansion valve → evaporator inlet (TR4) → evaporator (PL1) → suction gas (TR5) → compressor.
In the middle you see superheat (TR5 − PL1), subcooling (PH1 − TR3) and the drain pan (TA4), at the expansion valve the temperature lift (PH1 − PL1).
The refrigerant circuit appears as soon as at least two of these sensors exist; `refrigerant: false` turns it off.

![Refrigerant circuit](images/refrigerant.png)

#### Entities

| Key | Meaning | EMS-ESP default |
|---|---|---|
| `status` | Operating mode as text | `sensor.boiler_compressor_activity` |
| `power` / `heat_output` | electrical / thermal power | `sensor.boiler_compressor_current_power` / `sensor.boiler_compressor_power_output` |
| `compressor` | Compressor speed % | `sensor.boiler_compressor_speed` |
| `compressor_target` | Compressor target speed % (marker on the bar) | `sensor.boiler_compressor_target_speed` |
| `pump_primary` | Primary pump PC0 (% or on/off) | `sensor.boiler_circulation_pump_speed` |
| `pump_hc` | Heating circuit pump PC1 | `binary_sensor.boiler_pc1` |
| `valve_dhw` | Diverter valve VW1 on hot water | `binary_sensor.boiler_dhw_3_way_valve_active` |
| `tc1` / `tc0` | Flow after the electric heater (indoor unit) / return to the outdoor unit | `sensor.boiler_heat_carrier_forward_tc1` / `sensor.boiler_heat_carrier_return_tc0` |
| `tc3` / `evap` | Flow from the outdoor unit (condenser) / evaporator | `sensor.boiler_condenser_temperature_tc3` / `sensor.boiler_low_pressure_side_temperature_pl1` |
| `t0` | Buffer outlet (top of the buffer, towards PC1) | `sensor.boiler_current_flow_temperature` |
| `hc_flow` / `hc_return` / `hc_target` | Heating circuit flow/return (pipe-mounted sensor, optional), flow target | `sensor.boiler_current_flow_temperature` / – / `number.boiler_selected_flow_temperature` |
| `dhw_temp` / `dhw_temp_bottom` / `dhw_target` | Tank (top) / tank bottom (optional) / target | `sensor.boiler_dhw_current_intern_temperature` / – / `number.boiler_dhw_selected_temperature` |
| `room_temp` / `room_target` | Room temperature / target | `sensor.thermostat_hc1_current_room_temperature` / `number.thermostat_hc1_selected_room_temperature` |
| `outside` / `air_inlet` | Outside temperature / air inlet | `sensor.boiler_outside_temperature` / `sensor.boiler_air_inlet_temperature_tl2` |
| `aux_heater` | Electric heater % | `sensor.boiler_aux_heater_level` |
| `tr6` / `tr3` | Hot gas after compressor / liquid refrigerant after condenser | `sensor.boiler_compressor_outlet_temperature_tr6` / `sensor.boiler_refrigerant_temperature_liquid_side_condenser_output_tr3` |
| `tr4` / `tr5` | Evaporator inlet / suction gas before compressor | `sensor.boiler_evaporator_inlet_temperature_tr4` / `sensor.boiler_compressor_inlet_temperature_tr5` |
| `tr1` / `ph1` / `ta4` | Compressor temperature / high pressure (saturation) / drain pan | `sensor.boiler_compressor_temperature_tr1` / `sensor.boiler_high_pressure_side_temperature_ph1` / `sensor.boiler_drain_pan_temp_ta4` |
| `icing` | Degree of icing of the outdoor unit in % (0–100, optional) | – |
| `pv` / `battery` / `grid` | Power of the energy sources | – |

Tapping the schematic opens the status, tapping a tile opens the respective entity.

After an update, the browser often keeps the old version. If the card was installed via the Marketplace, administrators then see a hint on the card with both versions and a reload button.

### Versions

Version numbers follow the Home Assistant scheme **year.month.patch**, e.g. `2026.12.0`
for the first version in December 2026 and `2026.12.1` for a fix in the same month.
Every version is a GitHub release; the changes are listed in the release notes.

### License

[MIT](LICENSE)

### Thanks

A big thank you to **[Sturmi77](https://github.com/Sturmi77)** for the
[Heatpump Hydraulic Card](https://github.com/Sturmi77/heatpump-hydraulic-card). It was the template and inspiration for this card –
especially the mapping of the EMS-ESP entities took a lot of effort there. If you need the full hydraulics with all variants
(buffer, multiple heating circuits, brine, many manufacturer presets), the original is the right choice.

---

## Deutsch

Animiertes Hydraulikschema für Wärmepumpen mit **Außen- und Inneneinheit** (z. B. Buderus/Bosch über EMS-ESP).
Zeigt die Verbindungsleitungen mit ihren Fühlern, die Bauteile der Inneneinheit, den Warmwasserspeicher mit Heizwendel,
den Heizkreis und den Kältekreis – mit fließendem Wasser, drehendem Lüfter und Temperaturfarben.

![Heizen](images/heat.png)

| Warmwasser | Abtauen | Aus |
|---|---|---|
| ![Warmwasser](images/dhw.png) | ![Abtauen](images/defrost.png) | ![Aus](images/idle.png) |

Auch im hellen Design:

<img src="images/light.png" width="420" alt="Helles Design">

### Was die Karte zeigt

- **Außeneinheit** mit Lüfter (dreht schneller, je stärker der Verdichter moduliert), Verdichter in % als Balken links (wie der Eis-Balken, mit Markierung für die Solldrehzahl), Verdampfer, Luft-Eintritt und COP live.
- **Verbindungsleitungen** außen ↔ innen mit **TC3 (Vorlauf von der Außeneinheit)** und **TC0 (Rücklauf)**; **TC1** sitzt hinter dem Heizstab, direkt vor VW1.
- **Inneneinheit** mit Heizstab (glüht, wenn er läuft), Umschaltventil **VW1**, **Pufferspeicher** mit T0, Primärpumpe **PC0** und Heizkreispumpe **PC1**.
- **Warmwasserspeicher** mit Temperatur und Soll; mit optionalem zweiten Fühler unten zusätzlich ein Farbverlauf zwischen beiden Werten. Beim Laden glüht die Wendel.
- **Heizkreis** mit Vor-/Rücklauf, Heizkörper oben warm, unten kalt, warme Luft darüber; Raumtemperatur, Raum- und Vorlauf-Soll.
- **Betriebsarten**: Heizen (VW1 → Puffer), Warmwasser (VW1 → Speicher), Abtauen (Außeneinheit vereist, Primärkreis läuft rückwärts), Aus.
- **PV / Akku / Netz** (optional) mit Stromfluss zur Außeneinheit, oben Strom, Wärme, COP und Außentemperatur, unten frei wählbare Kacheln.

Die Leitungen sind so geführt, dass sich nichts kreuzt: Der Warmwasser-Rücklauf läuft unter dem Heizkreis hindurch zurück.

Reines SVG + CSS ohne externe Bibliotheken, Hell- und Dunkelmodus, `prefers-reduced-motion` wird beachtet.

### Installation

<!-- ha-marketplace:exclude-start -->
[![Im Marketplace deines Home Assistant öffnen](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=pumabaer&repository=HA-Heatpump-Flow-Card&category=plugin)

**Marketplace / HACS:** über den Knopf oben, oder `https://github.com/pumabaer/ha-heatpump-flow-card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.
Solange die Karte nicht im Katalog steht, braucht der Marketplace eine Verbindung zu GitHub.

**Manuell:** `dist/heatpump-duo-card.js` nach `/config/www/` kopieren und als Dashboard-Ressource (`/local/heatpump-duo-card.js`, *JavaScript-Modul*) eintragen.
<!-- ha-marketplace:exclude-end -->

### Konfiguration

Die Karte lässt sich im Dashboard-Editor über die Oberfläche einrichten: Optionen, Entitäten (in Gruppen, jeweils mit dem EMS-ESP-Standard als Hinweis) und Kacheln. YAML funktioniert weiterhin.

Ohne Angaben werden die Standard-Entitäten von EMS-ESP verwendet. Eigene Entitäten überschreiben sie einzeln:

```yaml
type: custom:heatpump-duo-card
title: Wärmepumpe
buffer_volume: 120                        # optional, nur für die Beschriftung
entities:
  power: sensor.warmepumpe_strom          # gemessener Strom (W oder kW)
  hc_flow: sensor.heizkreis_vorlauf
  hc_return: sensor.heizkreis_rucklauf
  pv: sensor.pv_leistung
  battery: sensor.akku_leistung
  grid: sensor.netz_leistung
tiles:
  - entity: sensor.wp_cop_heizen_heute
    name: COP Heizen heute
    unit: ""
    decimals: 2
  - entity: sensor.wp_strom_heute
    name: Strom heute
```

#### Optionen

| Option | Bedeutung |
|---|---|
| `title` | Überschrift (Standard: „Wärmepumpe“) |
| `buffer_volume` | Puffergröße in Litern für die Beschriftung (optional) |
| `entities` | Entitäten, siehe unten – nur Abweichungen vom EMS-ESP-Standard angeben |
| `tiles` | Kacheln unter dem Schema: `entity`, `name`, `unit`, `decimals` |
| `labels` | `true` zeigt die Namen an Fühlern, Pumpen und Ventil (TC1, PC0, VW1 …) und die Pufferbeschriftung (Standard: aus) |
| `flow_speed` | Tempo der animierten Punkte als Faktor: `0.5` = halb so schnell, `2` = doppelt so schnell (Standard: 1) |
| `refrigerant` | `false` blendet den Kältekreis aus (Standard: anzeigen, wenn die Fühler vorhanden sind) |

PV, Akku und Netz erscheinen nur, wenn die jeweilige Entität eingetragen ist.
Angezeigt wird jeweils der Anteil, der in die Wärmepumpe geht (`power`): zuerst aus PV, dann aus dem Akku, der Rest aus dem Netz. So passt die Summe immer zu „Strom“, auch wenn die Sensoren das ganze Haus messen.

#### Vereisung (optional)

Wer einen Sensor für den Vereisungsgrad hat (0–100 %, z. B. selbst berechnet aus Verdampfer- und Lufttemperatur), trägt ihn als `icing` ein.
Dann bekommt die Außeneinheit eine Eis-Skala neben dem Lüfter, der Lüfter beschlägt mit steigendem Wert und es erscheinen nach und nach Eiskristalle.
Ab 85 % pulsiert die Skala – die nächste Abtauung steht an.

![Vereisung 20 %, 47 %, 91 % und Abtauen](images/icing.png)

#### Kältekreis (optional)

Liefert die Wärmepumpe Fühler aus dem Kältekreis (bei EMS-ESP z. B. TR1–TR6, PH1, PL1), erscheint unter dem Hydraulikschema ein eigener Kältekreis:
Verdichter → Heißgas (TR6) → Verflüssiger (PH1) → flüssig (TR3) → Expansionsventil → Eintritt Verdampfer (TR4) → Verdampfer (PL1) → Sauggas (TR5) → Verdichter.
In der Mitte stehen Überhitzung (TR5 − PL1), Unterkühlung (PH1 − TR3) und die Kondensatwanne (TA4), am Expansionsventil der Temperaturhub (PH1 − PL1).
Der Kältekreis erscheint, sobald mindestens zwei dieser Fühler vorhanden sind; mit `refrigerant: false` lässt er sich abschalten.

![Kältekreis](images/refrigerant.png)

#### Entitäten

| Schlüssel | Bedeutung | EMS-ESP-Standard |
|---|---|---|
| `status` | Betriebsart als Text | `sensor.boiler_compressor_activity` |
| `power` / `heat_output` | elektrische / thermische Leistung | `sensor.boiler_compressor_current_power` / `sensor.boiler_compressor_power_output` |
| `compressor` | Verdichterdrehzahl % | `sensor.boiler_compressor_speed` |
| `compressor_target` | Verdichter-Solldrehzahl % (Markierung am Balken) | `sensor.boiler_compressor_target_speed` |
| `pump_primary` | Primärpumpe PC0 (% oder an/aus) | `sensor.boiler_circulation_pump_speed` |
| `pump_hc` | Heizkreispumpe PC1 | `binary_sensor.boiler_pc1` |
| `valve_dhw` | Umschaltventil VW1 auf Warmwasser | `binary_sensor.boiler_dhw_3_way_valve_active` |
| `tc1` / `tc0` | Vorlauf nach Heizstab (Inneneinheit) / Rücklauf zur Außeneinheit | `sensor.boiler_heat_carrier_forward_tc1` / `sensor.boiler_heat_carrier_return_tc0` |
| `tc3` / `evap` | Vorlauf von der Außeneinheit (Verflüssiger) / Verdampfer | `sensor.boiler_condenser_temperature_tc3` / `sensor.boiler_low_pressure_side_temperature_pl1` |
| `t0` | Pufferausgang (oben am Puffer, Richtung PC1) | `sensor.boiler_current_flow_temperature` |
| `hc_flow` / `hc_return` / `hc_target` | Heizkreis Vor-/Rücklauf (Anlegefühler am Rohr, optional), Vorlauf-Soll | `sensor.boiler_current_flow_temperature` / – / `number.boiler_selected_flow_temperature` |
| `dhw_temp` / `dhw_temp_bottom` / `dhw_target` | Speicher (oben) / Speicher unten (optional) / Soll | `sensor.boiler_dhw_current_intern_temperature` / – / `number.boiler_dhw_selected_temperature` |
| `room_temp` / `room_target` | Raumtemperatur / Soll | `sensor.thermostat_hc1_current_room_temperature` / `number.thermostat_hc1_selected_room_temperature` |
| `outside` / `air_inlet` | Außentemperatur / Luft-Eintritt | `sensor.boiler_outside_temperature` / `sensor.boiler_air_inlet_temperature_tl2` |
| `aux_heater` | Heizstab % | `sensor.boiler_aux_heater_level` |
| `tr6` / `tr3` | Heißgas nach Verdichter / Kältemittel flüssig nach Verflüssiger | `sensor.boiler_compressor_outlet_temperature_tr6` / `sensor.boiler_refrigerant_temperature_liquid_side_condenser_output_tr3` |
| `tr4` / `tr5` | Eintritt Verdampfer / Sauggas vor Verdichter | `sensor.boiler_evaporator_inlet_temperature_tr4` / `sensor.boiler_compressor_inlet_temperature_tr5` |
| `tr1` / `ph1` / `ta4` | Verdichtertemperatur / Hochdruck (Sättigung) / Kondensatwanne | `sensor.boiler_compressor_temperature_tr1` / `sensor.boiler_high_pressure_side_temperature_ph1` / `sensor.boiler_drain_pan_temp_ta4` |
| `icing` | Vereisungsgrad der Außeneinheit in % (0–100, optional) | – |
| `pv` / `battery` / `grid` | Leistungen der Stromquellen | – |

Tippen auf das Schema öffnet den Status, Tippen auf eine Kachel die jeweilige Entität.

Nach einem Update behält der Browser oft noch die alte Version. Ist die Karte über den Marketplace installiert, sehen Administratoren dann einen Hinweis auf der Karte mit beiden Versionen und einem Knopf zum Neuladen.

### Versionen

Die Versionsnummer folgt dem Schema von Home Assistant: **Jahr.Monat.Patch**,
z. B. `2026.12.0` für die erste Version im Dezember 2026 und `2026.12.1` für eine
Korrektur im selben Monat. Jede Version ist ein GitHub-Release; die Änderungen stehen
in den Release-Notizen.

### Lizenz

[MIT](LICENSE)

### Danke

Ein großes Dankeschön an **[Sturmi77](https://github.com/Sturmi77)** für die
[Heatpump Hydraulic Card](https://github.com/Sturmi77/heatpump-hydraulic-card). Sie war die Vorlage und Inspiration für diese Karte –
insbesondere die Zuordnung der EMS-ESP-Entitäten hat sich dort viel Mühe gemacht. Wer die volle Hydraulik mit allen Varianten
(Puffer, mehrere Heizkreise, Sole, viele Hersteller-Presets) braucht, ist mit dem Original bestens bedient.
