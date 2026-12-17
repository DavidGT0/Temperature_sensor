# Newspaper Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the dashboard as a "newspaper weather page" with a day/night theme, keeping the backend and all data logic unchanged.

**Architecture:** Pure helpers (sentence, trend, theme, route) live in plain `.js` modules tested with `node --test`. React components are split per page block. Colors are CSS custom properties switched by `data-theme` on `<html>`; Recharts gets resolved hex colors from a JS palette (SVG presentation attributes don't take `var()`).

**Tech Stack:** React 19, Vite 8, Recharts 3, @fontsource (Frank Ruhl Libre, Heebo), node:test.

**Spec:** `docs/superpowers/specs/2026-12-17-newspaper-redesign-design.md`

## Global Constraints
- Day palette: paper `#f2ede3`, ink `#141414`, muted `#4a4740`, spot `#b3261e`. Night: paper `#16140f`, ink `#ebe5d6`, muted `#a59d8c`, spot `#ef6b61`.
- Fonts: Frank Ruhl Libre (400/700/900) for headlines, numbers, body; Heebo (400/500/700) for small labels. Self-hosted via @fontsource.
- No cards, no emoji in UI, no backend changes. All UI text in Hebrew; use maqaf (`ב־0.9`), never hyphen-minus, before numbers.
- Touch targets ≥ 44px; text contrast ≥ 4.5:1; real buttons; `aria-pressed` on switch options.
- Theme choice values: `auto` | `day` | `night`, stored in localStorage key `iot-theme`, default `auto`.
- Routes by hash: `#alerts`, `#settings`; anything else is home.

## Review Focus
- Sensor offline: lead must say the readings are old (not "עכשיו"), meta line in spot color.
- No reading in the last 24h / empty DB: almanac and sentence must not crash or print `undefined`.
- Trend with no reading ~1h ago (gap, fresh boot): sentence omits the trend clause.
- Custom range with missing/reversed dates: chart shows the prompt, not a request.
- Theme `auto` must follow a live OS change (matchMedia listener) and no flash of the wrong theme on load.

---

### Task 1: Pure helpers + frontend test script

**Files:**
- Create: `frontend/src/report.js`, `frontend/src/theme.js`, `frontend/src/route.js`
- Create: `frontend/test/report.test.js`, `frontend/test/theme.test.js`, `frontend/test/route.test.js`
- Modify: `frontend/package.json` (script `"test": "node --test test/*.test.js"`), `.github/workflows/ci.yml` (frontend job runs `npm test`)

**Interfaces (Produces):**
- `trendFromReadings(readings: {timestamp,temperature,humidity}[], latest, minutes = 60, toleranceMin = 20) -> {temp: number|null, hum: number|null}` — diff vs the reading closest to `latest.timestamp - minutes`, rounded to 0.1; nulls if none within tolerance.
- `leadSentence({ latest, trend, stats, online, minutesAgo }) -> string|null`
- `outOfRange(value, min, max) -> boolean`
- `resolveTheme(choice, prefersDark) -> 'day'|'night'`, `PALETTE = { day: {...}, night: {...} }` with keys `paper, ink, muted, rule, spot`.
- `parseRoute(hash) -> 'home'|'alerts'|'settings'`

- [ ] Step 1: Write tests. Key assertions:
  - trend: readings every 10 min, latest 24.5 / 41.3, hour-ago 23.6 / 42.5 → `{temp: 0.9, hum: -1.2}`; no reading within tolerance → `{temp: null, hum: null}`.
  - sentence (stats tempMax 24.7, tempMin 20.9, humMin 41.3, humMax 52): trend +0.9/-1.2, temp 24.5, hum 41.3 → `'חם יותר ב־0.9 מעלות מאשר לפני שעה, וקרוב לשיא של היממה. הלחות ירדה ל־41.3%, הנמוכה ביותר ביממה.'`
  - sentence with trend nulls, temp at max → `'הטמפרטורה בשיא של היממה. הלחות 41.3%, הנמוכה ביותר ביממה.'`
  - |temp trend| < 0.2 → clause `'הטמפרטורה יציבה בשעה האחרונה'`; no latest → `null`.
  - resolveTheme: `('auto', true) → 'night'`, `('day', true) → 'day'`.
  - parseRoute: `'#alerts' → 'alerts'`, `'#x' → 'home'`, `'' → 'home'`.
- [ ] Step 2: `npm test` → FAIL (modules missing).
- [ ] Step 3: Implement the three modules.
- [ ] Step 4: `npm test` → PASS.
- [ ] Step 5: Commit.

### Task 2: Theme plumbing + fonts + base CSS

**Files:** Modify `frontend/index.html` (inline pre-paint script sets `data-theme` from `iot-theme` + `prefers-color-scheme`; `theme-color` meta), `frontend/public/manifest.webmanifest` (colors → `#f2ede3`), `frontend/src/main.jsx` (font imports), `frontend/src/hooks.js` (add `useTheme()` → `{choice, theme, setChoice}`; updates `data-theme` and `theme-color`, listens to matchMedia when `auto`; add `useRoute()` via `hashchange`), rewrite `frontend/src/App.css`.

- [ ] Install `@fontsource/frank-ruhl-libre @fontsource/heebo`; build passes; commit.

### Task 3: Home page components

**Files:** Create `Masthead.jsx`, `Flash.jsx`, `Lead.jsx`, `Almanac.jsx`, `SlideSwitch.jsx`, `Keys.jsx`; rewrite `SensorChart.jsx`; rewrite `App.jsx`. Delete `Navbar.jsx`, `Toasts.jsx`, `StatusCards.jsx`, `Extremes.jsx`, `FilterSelector.jsx`.

- `useHistory(filterType, start, end, enabled = true)`; App always loads the 24h history for the almanac/trend and reuses it for the chart when the filter is `day`.
- `SlideSwitch({ label, options: {value,label}[], value, onChange })` — sliding knob (refined: thin rule border, paper-tone track), reduced-motion disables the slide.
- Chart: two hidden Y axes, temp solid ink, humidity dotted, ReferenceDots for שיא/שפל/עכשיו, spot-colored threshold lines, custom tooltip, no Brush.
- [ ] lint + build pass; check in browser against demo backend (day and night, 390px and 1280px); commit.

### Task 4: Inner pages

**Files:** Create `AlertsPage.jsx` (active alerts with "ראיתי" + log), `SettingsPage.jsx` (theme choice via SlideSwitch, login, thresholds, push, install, logout — logic moved from `SettingsPanel.jsx`); delete `SettingsPanel.jsx`, `AlertBanner.jsx`, `AlertHistory.jsx`.

- [ ] lint + build + browser check (login, save thresholds, ack, back button returns home); commit.
