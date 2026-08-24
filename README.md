<div align="center">
<img src="docs/hero.svg" alt="Valuator — value assessment for freelancers" width="100%" />
# 🧮 Valuator
**Value assessment & rate negotiation calculator for freelancers & makers — free, private, offline-first.**
**Calculadora de valor e negociação de taxas para freelancers e makers — grátis, privada, offline.**
[![CI](https://github.com/chr-z/valuator/actions/workflows/ci.yml/badge.svg)](https://github.com/chr-z/valuator/actions/workflows/ci.yml)
[![Deploy](https://github.com/chr-z/valuator/actions/workflows/pages.yml/badge.svg)](https://github.com/chr-z/valuator/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-14b8a6.svg)](LICENSE)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20PT--BR-blueviolet)](#internationalization--internacionaliza%C3%A7%C3%A3o)
[![No deps](https://img.shields.io/badge/runtime%20deps-0-37d67a)](package.json)
[![PWA](https://img.shields.io/badge/PWA-installable-9cf)](manifest.json)
</div>

🔗 **Live demo →** [chr-z.github.io/valuator](https://chr-z.github.io/valuator/) · no signup, works offline after first load

---

Underpricing is the #1 mistake freelancers make. Valuator fixes that in under a minute: enter your materials and hours once, get a **defensible rate** backed by two proven methods — **cost-plus** (your costs + a healthy margin) and **minimum rate** (hitting your target monthly income). A **psychological pricing** panel shows charm endings and rounded prices. Everything runs in your browser. No account, no server, no telemetry — your pricing strategy is nobody's business but yours.

> 🇧🇷 Sabe aquele preço "no feeling" que depois dá prejuízo? O Valuator calcula custo real, a taxa mínima para sua meta e mostra preços psicológicos. Interface em português ou inglês, moeda em R$, US$, €, £, ¥ ou ₹.

## ✨ Features

| | |
|---|---|
| 🧮 **Rate proposal engine** | Materials + labor + overhead → total cost; margin applied correctly as `price = cost / (1 − margin)`, not the classic ×1.5 guess |
| ⚖️ **Minimum rate for target** | Determine the hourly rate needed to hit your target monthly income, with overhead recovery |
| 🪄 **Psychological endings** | One click converts `144.00` into `143.99`-style retail prices |
| 💱 **Six currencies** | USD, EUR, GBP, BRL, JPY, INR with proper locale formatting via `Intl` |
| 🌎 **EN / PT-BR interface** | Header switcher, persisted choice, plain JSON dictionaries — add a language by adding one file |
| 💾 **Scenario library** | Save every calculation, export/import everything as JSON, delete what's stale |
| 📲 **Installable PWA** | Manifest + service worker with stale-while-revalidate caching: opens offline, installs on phone/desktop |
| 🛡️ **Private by design** | Zero runtime dependencies, zero network calls, zero cookies, zero telemetry |
| ♿ **Accessible** | Keyboard-navigable sections with ARIA roles, focus-visible rings, reduced-motion support |

## 🧠 How the math works (the senior-engineer part)

Most pricing calculators do `cost × 1.5` and call it a day — that confuses **margin** with **markup**. Valuator gets it right:

```text
productionCost = materials + hours × hourlyRate
totalCost      = productionCost × (1 + overhead%)
suggestedPrice = totalCost / (1 − margin%)        ← margin on PRICE, not on cost
profit         = suggestedPrice − totalCost
minimumRate    = (targetMonthly + materials + overhead) / (hoursPerWeek × weeksPerMonth)
```

Every formula is covered by **8+ unit tests** running on Node's built-in test runner in CI.

## 🚀 Quick start

1. Open the [live demo](https://chr-z.github.io/valuator/)
2. Pick your currency & language in the header
3. **Rate proposal**: enter materials, hours, hourly rate, overhead % and target margin → get your rate
4. **Minimum rate**: enter target monthly income and hours per week → get your minimum hourly rate
5. Hit **Save scenario**, compare later, export JSON whenever you want
6. Use **Psychological pricing** for charm endings and rounded prices

## 🖼️ Screenshots

> Coming soon — meanwhile the [demo](https://chr-z.github.io/valuator/) loads in under 2 seconds, even on a phone.

## 💰 Pricing

| | Free | |
|---|---|---|
| Rate proposal calculator | ✅ unlimited | |
| Minimum rate for target | ✅ unlimited | |
| Psychological pricing | ✅ unlimited | |
| Saved scenarios + JSON export | ✅ unlimited | |
| Currencies & languages | ✅ all 6 / both | |
| Ads, accounts, tracking | ❌ never | **$0 forever** |

A Pro tier (advanced reports, multi-currency preset management) may arrive post-v2 — see roadmap.

## 🗺️ Roadmap

- [x] v1 — rate proposal, minimum rate, psychological pricing, i18n, PWA
- [ ] PDF price sheet export
- [ ] Multi-currency preset management
- [ ] More locales (ES, DE) — community welcome
- [ ] API embed for external websites

## 🧑‍💻 For developers

```bash
git clone https://github.com/chr-z/valuator && cd valuator
node --test tests/*.test.js     # run the business-logic suite (zero deps)
python -m http.server 8080      # or any static server → http://localhost:8080
```

### Project layout

```
js/core.js    pure pricing functions (fully tested, DOM-free)
js/app.js     UI wiring only
js/i18n.js    dictionary loader + header switcher
locales/      en.json, pt-BR.json — add a language by adding a file
tests/        node:test suite over core.js
```

## Internationalization / Internacionalização

Interface available in **English** and **Português (BR)**. The switcher lives in the header; the choice persists in `localStorage`. Dictionaries are plain JSON under [`locales/`](locales/).

## License

[MIT](LICENSE) © Built by [@chr-z](https://github.com/chr-z)