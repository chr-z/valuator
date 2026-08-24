# 💜 Valuator

<p align="center">
  <img src="docs/hero.svg" alt="Valuator — know your number before they name one" width="100%">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#the-math">The math</a> ·
  <a href="#pricing">Pricing</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <a href="https://github.com/chr-z/valuator/actions/workflows/ci.yml"><img src="https://github.com/chr-z/valuator/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-purple.svg" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/PWA-offline--first-7c3aed" alt="PWA offline-first">
  <img src="https://img.shields.io/badge/deps-zero-brightgreen" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/i18n-EN%20%7C%20pt--BR-blue" alt="i18n EN / pt-BR">
</p>

**Valuator** is a rate coach for freelancers and makers. Type what a job costs you — materials, minutes, overhead — and get the number that protects your margin: a break-even floor, a price at your target margin, an anchored value range and a charm ending that actually sells.

No signup, no server, no tracking. Your numbers live in your browser and sync nowhere.

## Why

Most freelancers guess. They take a number a client names first, or they copy a competitor, or they multiply hours by whatever rate they charged two years ago. Valuator flips the order: **you compute your floor first**, then decide if the job is worth it — before the call, not during it.

## Features

- **Cost floor engine** — materials + labour + overhead → the absolute minimum you can charge without losing money.
- **Margin pricing done right** — margin on *price*, not markup on cost. The classic `cost × 1.4` trap quietly costs you thousands; Valuator computes `cost ÷ (1 − margin)` and shows the difference.
- **Target income solver** — work backwards from "I want $6k/month take-home" to an hourly minimum that survives overhead.
- **Value anchors** — median market price × perceived-value multiplier for premium positioning.
- **Charm endings** — `.90/.95/.99` psychological pricing in cents-exact math, never floating-point drift.
- **Verdict chip** — instant read on whether a margin is tight, fair, healthy… or below cost (never quote it).
- **Saved scenarios + JSON export/import** — keep every quote you've run; migrate between devices with one file.
- **Offline-first PWA** — installable, works on a plane, in a client's basement, anywhere.
- **Global-first i18n** — English + Português (BR) with a header selector, 5 display currencies via `Intl`, ISO dates everywhere.

## The math

| Engine | Formula | Guardrail |
|---|---|---|
| Break-even floor | `(materials + minutes/60 × rate) × (1 + overhead%)` | clamped 0–100% |
| Price at margin | `floor ÷ (1 − margin%)` | ceil — never dips below true cost |
| Minimum hourly rate | `target ÷ ((1 + overhead%) × h/month)` | ceil to the cent |
| Value anchor | `median × multiplier` | multiplier > 0 |
| Charm ending | largest `.90/.95/.99` strictly below price | integer cents only |

All money math runs in **integer cents**. The suite covers edge cases: float noise (`0.1 + 0.2`), boundary charm endings, 100%-margin impossibility, negative inputs.

## Run locally

```bash
git clone https://github.com/chr-z/valuator.git
cd valuator
npx serve .          # any static server works
# tests
npm test             # node --test, zero deps
```

Or just open the demo — everything is client-side.

## Pricing (planned)

| | Free | Pro |
|---|---|---|
| Cost floor & margin pricing | ✔ | ✔ |
| Target income solver | ✔ | ✔ |
| Saved scenarios | 10 | unlimited + named |
| Quote PDF export | — | ✔ |
| Multi-scenario comparison | — | ✔ |
| Price | **$0** | **R$19/mo** |

Valuator ships fully functional and free. Pro tier lands when there's demand — no paywalls on core math, ever.

## Roadmap

- [x] v1 — floor / target / anchor engines, i18n EN+pt-BR, PWA, JSON export
- [ ] Quote sheet generator (printable, branded)
- [ ] Scenario comparison table ("what does 35% vs 50% margin buy me?")
- [ ] Rate benchmark presets by role & region
- [ ] Client-facing share links (read-only, still serverless)

## Tech

Vanilla ES modules, zero runtime dependencies. `node:test` suite (27 tests). CI runs tests + secret-scan + locale-parity validation on every push; GitHub Pages deploys straight from `main`.

## Contributing

Bug reports and PRs welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

---

Built by [@chr-z](https://github.com/chr-z) · part of the ForgeKit Labs collection of free tools for independent workers.
