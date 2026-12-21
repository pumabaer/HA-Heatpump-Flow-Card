# Heatpump Iso Card

Isometrische, animierte Lovelace-Karte für Wärmepumpen in Home Assistant.
Außeneinheit, 3-Wege-Ventil, Warmwasserspeicher, Heizkörper und Haus in einer 2,5D-Ansicht – mit fließendem Wasser,
drehendem Lüfter und Temperaturfarben.

![Heizen](images/heat.png)

| Warmwasser | Abtauen | Hell |
|---|---|---|
| ![Warmwasser](images/dhw.png) | ![Abtauen](images/defrost.png) | ![Hell](images/light.png) |

## Was die Karte zeigt

- **Wasser in den Rohren** fließt sichtbar; die Geschwindigkeit folgt der Pumpe. Vorlauf in warmen, Rücklauf in kalten Farben, abhängig von der Temperatur.
- **3-Wege-Ventil** schaltet sichtbar zwischen Heizkreis und Warmwasser; nur der aktive Weg ist animiert.
- **Lüfter** der Außeneinheit dreht schneller, je stärker der Verdichter moduliert.
- **Abtauen**: Außeneinheit vereist, Lüfter steht, der Kreislauf läuft rückwärts.
- **Warmwasserspeicher** mit Temperaturschichtung; beim Laden glüht die Heizwendel und es steigen Blasen auf.
- **Heizkörper** mit Farbverlauf Vorlauf → Rücklauf und warmer Luft darüber, **Haus** mit Raumtemperatur und Soll.
- **PV / Akku / Netz** mit Stromfluss zur Wärmepumpe.
- Kopfzeile mit Strom, Wärme, COP jetzt und Außentemperatur, darunter frei wählbare Kacheln.

Läuft ohne Build-Schritt und ohne externe Bibliotheken (reines SVG + CSS), Hell- und Dunkelmodus, `prefers-reduced-motion` wird beachtet.

## Installation

**Marketplace / HACS:** Repository `https://github.com/pumabaer/ha-heatpump-flow-card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.

**Manuell:** `dist/heatpump-iso-card.js` nach `/config/www/` kopieren und als Dashboard-Ressource (`/local/heatpump-iso-card.js`, Typ *JavaScript-Modul*) eintragen.

## Konfiguration

Minimal (EMS-ESP, Buderus/Bosch mit Standard-Entitätsnamen):

```yaml
type: custom:heatpump-iso-card
preset: emsesp
```

Mit eigenen Entitäten und Kacheln:

```yaml
type: custom:heatpump-iso-card
preset: emsesp
title: Wärmepumpe
entities:
  power: sensor.warmepumpe_gesamt          # gemessener Strom (W oder kW)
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

| Option | Beschreibung | Standard |
|---|---|---|
| `preset` | `emsesp` oder `none` | `emsesp` |
| `title` | Überschrift, `""` blendet sie aus | „Wärmepumpe“ |
| `language` | `de` oder `en` | `de` |
| `entities` | Entitäten (siehe unten), überschreiben das Preset | – |
| `status_map` | eigene Schlüsselwörter je Modus, z. B. `{ dhw: ["WW"], defrost: ["Abtau"] }` | – |
| `tiles` | Liste mit `entity`, `name`, optional `unit`, `decimals` | – |

### Entitäten

| Schlüssel | Bedeutung | EMS-ESP-Standard |
|---|---|---|
| `status` | Betriebsart als Text (Heizen, Warmwasser, Abtauen …) | `sensor.boiler_compressor_activity` |
| `power` | elektrische Leistung | `sensor.boiler_compressor_current_power` |
| `heat_output` | Wärmeleistung | `sensor.boiler_compressor_power_output` |
| `compressor` | Verdichterdrehzahl in % | `sensor.boiler_compressor_speed` |
| `pump` | Pumpe in % oder an/aus | `sensor.boiler_circulation_pump_speed` |
| `valve_dhw` | 3-Wege-Ventil auf Warmwasser | `binary_sensor.boiler_dhw_3_way_valve_active` |
| `flow` / `return` | Vor-/Rücklauf der Wärmepumpe | `sensor.boiler_heat_carrier_forward_tc1` / `…_return_tc0` |
| `hc_flow` / `hc_return` | Vor-/Rücklauf Heizkreis | `sensor.boiler_current_flow_temperature` / `sensor.boiler_return_temperature` |
| `hc_target` | Soll-Vorlauf | `number.boiler_selected_flow_temperature` |
| `dhw_temp` / `dhw_temp_bottom` | Speicher oben / unten | `sensor.boiler_dhw_current_intern_temperature` / – |
| `dhw_target` | Warmwasser-Soll | `number.boiler_dhw_selected_temperature` |
| `room_temp` / `room_target` | Raumtemperatur / Soll | `sensor.thermostat_hc1_current_room_temperature` / `number.thermostat_hc1_selected_room_temperature` |
| `outside` | Außentemperatur | `sensor.boiler_outside_temperature` |
| `air_inlet` | Lufteintritt | `sensor.boiler_air_inlet_temperature_tl2` |
| `aux_heater` | Heizstab in % | `sensor.boiler_aux_heater_level` |
| `pv` / `battery` / `grid` | Leistungen für die Stromquellen | – |

Tippen auf die Karte öffnet den Verlauf des Status, Tippen auf eine Kachel den der jeweiligen Entität.

## Danke

Ein großes Dankeschön an **[Sturmi77](https://github.com/Sturmi77)** für die
[Heatpump Hydraulic Card](https://github.com/Sturmi77/heatpump-hydraulic-card). Sie war die Vorlage und Inspiration für diese Karte –
insbesondere die Zuordnung der EMS-ESP-Entitäten hat sich dort viel Mühe gemacht. Wer die volle Hydraulik mit allen Varianten
(Puffer, mehrere Heizkreise, Sole, viele Hersteller-Presets) braucht, ist mit dem Original bestens bedient.
