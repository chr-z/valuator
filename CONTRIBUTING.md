# Contributing to Valuator

Thanks for your interest! Valuator is a zero-dependency, client-only PWA.

## Ground rules

1. **No runtime dependencies.** Vanilla ES modules only. Dev deps for tooling are fine if they never ship.
2. **Business logic goes in `js/logic.js`** as pure, DOM-free functions — with `node --test` coverage in `tests/`. Minimum: every new function gets at least 2 tests (happy path + invalid input).
3. **Money math in integer cents.** Never accumulate floats.
4. **All UI strings via `/locales/*.json`** — both `en` and `pt-BR`, keys must stay in parity (CI checks this).
5. **No secrets, no tracking, no external calls** from the app itself.

## Local workflow

```bash
npx serve .        # or any static server
npm test           # node --test tests/
```

Open a PR against `main`. CI runs tests, secret-scan and locale-parity checks.
