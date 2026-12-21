<img src="images/icon.png" alt="Heatpump Duo Card" width="96" align="right">

# Heatpump Duo Card

Animiertes Hydraulikschema für Wärmepumpen mit **Außen- und Inneneinheit** (z. B. Buderus/Bosch über EMS-ESP).
Zeigt die Verbindungsleitungen mit ihren Fühlern, die Bauteile der Inneneinheit, den Warmwasserspeicher mit Heizwendel,
den Heizkreis und den Kältekreis – mit fließendem Wasser, drehendem Lüfter und Temperaturfarben.

![Heizen](images/heat.png)

| Warmwasser | Abtauen | Aus |
|---|---|---|
| ![Warmwasser](images/dhw.png) | ![Abtauen](images/defrost.png) | ![Aus](images/idle.png) |

Auch im hellen Design:

<img src="images/light.png" width="420" alt="Helles Design">

## Was die Karte zeigt

- **Außeneinheit** mit Lüfter (dreht schneller, je stärker der Verdichter moduliert), Verdichter in %, Verdampfer/TC3, Luft-Eintritt und COP live.
- **Verbindungsleitungen** außen ↔ innen mit **TC1 (Vorlauf)** und **TC0 (Rücklauf)**.
- **Inneneinheit** mit Heizstab (glüht, wenn er läuft), Umschaltventil **VW1**, **Pufferspeicher** mit T0, Primärpumpe **PC0** und Heizkreispumpe **PC1**.
- **Warmwasserspeicher** mit Temperatur und Soll; mit optionalem zweiten Fühler unten zusätzlich ein Farbverlauf zwischen beiden Werten. Beim Laden glüht die Wendel.
- **Heizkreis** mit Vor-/Rücklauf, Heizkörper oben warm, unten kalt, warme Luft darüber; Raumtemperatur, Raum- und Vorlauf-Soll.
- **Betriebsarten**: Heizen (VW1 → Puffer), Warmwasser (VW1 → Speicher), Abtauen (Außeneinheit vereist, Primärkreis läuft rückwärts), Aus.
- **PV / Akku / Netz** (optional) mit Stromfluss zur Außeneinheit, oben Strom, Wärme, COP und Außentemperatur, unten frei wählbare Kacheln.

Die Leitungen sind so geführt, dass sich nichts kreuzt: Der Warmwasser-Rücklauf läuft unter dem Heizkreis hindurch zurück.

Reines SVG + CSS ohne externe Bibliotheken, Hell- und Dunkelmodus, `prefers-reduced-motion` wird beachtet.

## Installation

**Marketplace / HACS:** `https://github.com/pumabaer/ha-heatpump-flow-card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.

**Manuell:** `dist/heatpump-duo-card.js` nach `/config/www/` kopieren und als Dashboard-Ressource (`/local/heatpump-duo-card.js`, *JavaScript-Modul*) eintragen.

## Konfiguration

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

### Optionen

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

### Vereisung (optional)

Wer einen Sensor für den Vereisungsgrad hat (0–100 %, z. B. selbst berechnet aus Verdampfer- und Lufttemperatur), trägt ihn als `icing` ein.
Dann bekommt die Außeneinheit eine Eis-Skala neben dem Lüfter, der Lüfter beschlägt mit steigendem Wert und es erscheinen nach und nach Eiskristalle.
Ab 85 % pulsiert die Skala – die nächste Abtauung steht an.

![Vereisung 20 %, 47 %, 91 % und Abtauen](images/icing.png)

### Kältekreis (optional)

Liefert die Wärmepumpe Fühler aus dem Kältekreis (bei EMS-ESP z. B. TR1–TR6, PH1, PL1), erscheint unter dem Hydraulikschema ein eigener Kältekreis:
Verdichter → Heißgas (TR6) → Verflüssiger (PH1) → flüssig (TR3) → Expansionsventil → Eintritt Verdampfer (TR4) → Verdampfer (PL1) → Sauggas (TR5) → Verdichter.
In der Mitte stehen Überhitzung (TR5 − PL1), Unterkühlung (PH1 − TR3) und die Kondensatwanne (TA4), am Expansionsventil der Temperaturhub (PH1 − PL1).
Der Kältekreis erscheint, sobald mindestens zwei dieser Fühler vorhanden sind; mit `refrigerant: false` lässt er sich abschalten.

![Kältekreis](images/refrigerant.png)

### Entitäten

| Schlüssel | Bedeutung | EMS-ESP-Standard |
|---|---|---|
| `status` | Betriebsart als Text | `sensor.boiler_compressor_activity` |
| `power` / `heat_output` | elektrische / thermische Leistung | `sensor.boiler_compressor_current_power` / `sensor.boiler_compressor_power_output` |
| `compressor` | Verdichterdrehzahl % | `sensor.boiler_compressor_speed` |
| `pump_primary` | Primärpumpe PC0 (% oder an/aus) | `sensor.boiler_circulation_pump_speed` |
| `pump_hc` | Heizkreispumpe PC1 | `binary_sensor.boiler_pc1` |
| `valve_dhw` | Umschaltventil VW1 auf Warmwasser | `binary_sensor.boiler_dhw_3_way_valve_active` |
| `tc1` / `tc0` | Vorlauf nach Heizstab (Inneneinheit) / Rücklauf zur Außeneinheit | `sensor.boiler_heat_carrier_forward_tc1` / `sensor.boiler_heat_carrier_return_tc0` |
| `tc3` / `evap` | Vorlauf von der Außeneinheit (Verflüssiger) / Verdampfer | `sensor.boiler_condenser_temperature_tc3` / `sensor.boiler_low_pressure_side_temperature_pl1` |
| `t0` | Vorlauf an Puffer / hydraulischer Weiche | `sensor.boiler_current_flow_temperature` |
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

## Danke

Ein großes Dankeschön an **[Sturmi77](https://github.com/Sturmi77)** für die
[Heatpump Hydraulic Card](https://github.com/Sturmi77/heatpump-hydraulic-card). Sie war die Vorlage und Inspiration für diese Karte –
insbesondere die Zuordnung der EMS-ESP-Entitäten hat sich dort viel Mühe gemacht. Wer die volle Hydraulik mit allen Varianten
(Puffer, mehrere Heizkreise, Sole, viele Hersteller-Presets) braucht, ist mit dem Original bestens bedient.
