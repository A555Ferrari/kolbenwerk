# Kolbenwerk

**English** | [Deutsch](README.de.md)

**Understand, build and tune engines. Free, in the browser, with sound.**

Kolbenwerk is an engine simulator for learning. You build an engine, turn the settings and see what happens right away: power, torque, knock, heat, sound. Then you send it racing against real cars.

**[Try it in your browser](https://a555ferrari.github.io/kolbenwerk/)**, nothing to install. The app itself is in German.

![Workshop: a twin-turbo V12 at the rev limiter](docs/werkstatt-dark.jpg)

## Why it exists

I wanted to learn about engines, turbos and tuning, and I didn't feel like paying for a Mac app that only sells a subscription. I had almost no background knowledge. So there is no wall of formulas here, just a flow: **try first, then understand.**

Everything is free, no account, no ads. You can copy it, change it and pass it on (MIT licence).

## What you take away

Every setting has an explanation with its effect. After a few hours of playing you know, for example:

| Setting | What it does |
|---|---|
| **Displacement, bore, stroke** | More displacement gives more torque. A long stroke makes the engine sluggish, a short one lets it rev. |
| **Compression** | Higher means more efficiency, but the engine starts to knock. |
| **Camshaft (duration, LSA)** | Determines the rev range in which the engine breathes. Big cam: strong up top, weak down low, rough idle. |
| **Ignition timing** | Too early knocks, too late gives power away. |
| **Mixture (lambda)** | Rich cools and protects, lean is hot and dangerous. |
| **Turbo and boost** | More air means more power, but also more pressure, heat and knock. Spool-up and intercooler belong to it. |
| **Fuel** | Petrol, E85 and methanol: more knock resistance allows more boost. |
| **Exhaust and muffler** | Changes sound and back pressure. |

On top of that there are **21 guided learning steps**, unlocked stages and **warnings** that tell you *why* an engine breaks: piston speed, cylinder pressure, knock, mixture too lean.

## What it looks like

| | |
|---|---|
| ![Learn](docs/lernen-dark.jpg) | ![Garage](docs/garage-dark.jpg) |
| **Learn, step by step** | **Garage with ready-made engines** |
| ![Formula 1](docs/formel1-dark.jpg) | ![Racing](docs/rennen-dark.jpg) |
| **Formula 1: a V10 at 17,000 rpm** | **Racing against real cars** |
| ![Workshop, light](docs/werkstatt-light.jpg) | ![Racing, light](docs/rennen-light.jpg) |
| **Light or dark, following your device** | **Racing in light mode** |

## Features

- **Learn:** step by step, with tasks and explanations for every slider
- **Workshop:** all sliders free, with power curve and influence log
- **Garage:** templates (street engines up to monster V12), save engines, share and import them by **code**
- **Formula 1:** V10, V12 and other racing engines from different eras
- **Racing:** acceleration runs with manual shifting (0–100, 0–200, 0–300, ¼ mile, top speed), pick opponents from the leaderboard
- **Live sound:** the engine sound is computed in the browser (exhaust waves, intake, knock, turbo whistle, pops)

## Getting started

Open `index.html` in a browser. That's all it takes. On a phone with sound: tap once so the browser allows audio.

Build it yourself:

```
python3 build.py     # assembles index.html from src/
```

Tests:

```
npm install          # installs Playwright for the end-to-end tests
npm test             # model/physics regression (Node, no browser)
npm run test:e2e     # race flow in the browser (Playwright)
```

## Honestly: the limits

This is a **simplified model** (mean-value model), not a flow or combustion simulation. The trends are right and good for learning. The numbers, however, are **not engineering data**. Do not build a real engine with it. The opponent values are rounded factory and test figures. Up to 100 km/h grip is the limit, so more power barely helps there.

## Contributing

Bugs, ideas and better models are welcome. The source lives in `src/`:

- `model.js`: physics and race model
- `dsp.js`: sound model
- `content.js`: lessons, explanations, templates
- `app.js`, `race.js`, `page.html`: interface

Built with the help of Claude (Anthropic).

## Licence

[MIT](LICENSE): free to use, including commercially. The licence text must be included.
