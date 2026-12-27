# Kolbenwerk

[English](README.md) | **Deutsch**

**Motoren verstehen, bauen, tunen. Gratis, im Browser, mit Sound.**

Kolbenwerk ist ein Motor-Simulator zum Lernen. Du baust einen Motor, drehst an Einstellungen und siehst sofort, was passiert: Leistung, Drehmoment, Klopfen, Hitze, Sound. Danach schickst du ihn aufs Rennen gegen echte Autos.

**[Direkt im Browser ausprobieren](https://a555ferrari.github.io/kolbenwerk/)**, ohne Installation.

![Werkstatt: ein V12 mit zwei Turbos am Drehzahlbegrenzer](docs/werkstatt-dark.jpg)

## Warum es das gibt

Ich wollte Motoren, Turbo und Tuning lernen und hatte keine Lust, für eine Mac-App zu bezahlen, die nur ein Abo-Modell verkauft. Ich hatte kaum Grundwissen. Also gibt es hier keine Formelwüste, sondern einen Ablauf: **erst ausprobieren, dann verstehen.**

Alles ist frei, ohne Konto, ohne Werbung. Du kannst es kopieren, ändern und weitergeben (MIT-Lizenz).

## Was du daraus mitnimmst

Jede Einstellung hat eine Erklärung mit Auswirkung. Nach ein paar Stunden Spielen weisst du zum Beispiel:

| Einstellung | Was sie bewirkt |
|---|---|
| **Hubraum, Bohrung, Hub** | Mehr Hubraum gibt mehr Drehmoment. Ein langer Hub macht den Motor träge, ein kurzer lässt ihn drehen. |
| **Verdichtung** | Höher heisst mehr Wirkungsgrad, aber der Motor fängt an zu klopfen. |
| **Nockenwelle (Dauer, LSA)** | Bestimmt, in welchem Drehzahlbereich der Motor atmet. Grosse Nocke: oben stark, unten schwach, unruhiger Leerlauf. |
| **Zündzeitpunkt** | Zu früh klopft, zu spät verschenkt Leistung. |
| **Gemisch (Lambda)** | Fett kühlt und schützt, mager ist heiss und gefährlich. |
| **Turbo und Ladedruck** | Mehr Luft gleich mehr Leistung, aber auch mehr Druck, Hitze und Klopfen. Spoolen und Ladeluftkühler gehören dazu. |
| **Kraftstoff** | Benzin, E85 und Methanol: Mehr Klopffestigkeit erlaubt mehr Ladedruck. |
| **Auspuff und Schalldämpfer** | Verändert Sound und Gegendruck. |

Dazu kommen **21 geführte Lernschritte**, freigeschaltete Stufen und **Warnungen**, die dir sagen, *warum* ein Motor kaputtgeht: Kolbengeschwindigkeit, Zylinderdruck, Klopfen, zu mageres Gemisch.

## So sieht es aus

| | |
|---|---|
| ![Lernen](docs/lernen-dark.jpg) | ![Garage](docs/garage-dark.jpg) |
| **Lernen, Schritt für Schritt** | **Garage mit fertigen Motoren** |
| ![Formel 1](docs/formel1-dark.jpg) | ![Rennen](docs/rennen-dark.jpg) |
| **Formel 1: ein V10 bei 17'000 Umdrehungen** | **Rennen gegen echte Autos** |
| ![Werkstatt hell](docs/werkstatt-light.jpg) | ![Rennen hell](docs/rennen-light.jpg) |
| **Hell oder dunkel, je nach Einstellung deines Geräts** | **Auch das Rennen gibt es in hell** |

## Funktionen

- **Lernen:** Schritt für Schritt, mit Aufgaben und Erklärungen zu jedem Regler
- **Werkstatt:** alle Regler frei, mit Leistungskurve und Einfluss-Protokoll
- **Garage:** Vorlagen (Strassenmotoren bis Monster V12), Motoren speichern, per **Code** teilen und importieren
- **Formel 1:** V10, V12 und weitere Rennmotoren aus verschiedenen Epochen
- **Rennen:** Beschleunigungsrennen mit selbst schalten (0–100, 0–200, 0–300, ¼ Meile, Top Speed), Gegner aus der Rangliste wählen
- **Live-Sound:** Der Motorsound wird im Browser berechnet (Abgaswellen, Ansaugung, Klopfen, Turbopfeifen, Knallen)

## Starten

`index.html` im Browser öffnen. Mehr braucht es nicht. Am Handy mit Ton: einmal antippen, damit der Browser Audio freigibt.

Selbst bauen:

```
python3 build.py     # setzt index.html aus src/ zusammen
```

Tests:

```
npm install          # installiert Playwright für die End-to-End-Tests
npm test             # Modell-/Physik-Regression (Node, ohne Browser)
npm run test:e2e     # Rennablauf im Browser (Playwright)
```

## Ehrlich gesagt: die Grenzen

Das ist ein **vereinfachtes Modell** (Mittelwert-Modell), keine Strömungs- oder Verbrennungssimulation. Die Trends stimmen und eignen sich zum Lernen. Die Zahlen sind aber **keine Konstruktionsdaten**. Baue damit keinen echten Motor. Die Gegnerwerte sind gerundete Werksangaben und Testwerte. Bis 100 km/h begrenzt der Grip, deshalb bringt mehr Leistung dort kaum etwas.

## Mitmachen

Fehler, Ideen und bessere Modelle sind willkommen. Der Quellcode liegt in `src/`:

- `model.js`: Physik und Rennmodell
- `dsp.js`: Soundmodell
- `content.js`: Lektionen, Erklärungen, Vorlagen
- `app.js`, `race.js`, `page.html`: Oberfläche

Gebaut mit Hilfe von Claude (Anthropic).

## Lizenz

[MIT](LICENSE): frei nutzbar, auch kommerziell. Der Lizenztext muss mitgeliefert werden.
