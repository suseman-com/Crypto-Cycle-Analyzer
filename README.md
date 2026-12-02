# Crypto Cycle Intelligence

**Crypto Cycle Intelligence** (repo: `Crypto-Cycle-Analyzer`) — an institutional-grade pre-investment risk and cycle dashboard for people making real allocation decisions, not screenshots of green candles.

**Live:** https://crypto-cycle.suseman.workers.dev

A single-page, zero-build, dependency-free terminal-style dashboard: pick assets, size a position, and get a weighted risk score, unlock pressure, holder concentration, funding sentiment, cycle-relative performance and a DCA-vs-lump-sum backtest — before the money moves.

![Dashboard preview](docs/preview.png)

---

## Quick start

```bash
# any static server works — the app has no build step and no runtime dependencies
python3 -m http.server 8080 --bind 0.0.0.0
# → http://localhost:8080
```

or `npm start` (same thing), then open the printed URL.

Everything runs in the browser: `index.html`, `styles.css` and five plain scripts. No bundler, no framework, no `npm install` required to use it.

---

## What it does

### Top control bar
- **Multi-select asset search** — 30 assets across L1 / L2 / DeFi / Oracle / AI / Infra / Meme, with keyboard navigation (`/` to focus, `↑ ↓` to move, `Enter` to add, `Esc` to close). No pre-loaded examples: the universe starts empty and you build it.
- **Removable chips** for the current selection (up to 8 assets).
- **Investment size** with quick presets, **time horizon** (6M / 12M / 24M / 36M / full cycle) and **risk tolerance** (Conservative / Moderate / Aggressive), which shifts the risk bands, the position cap and the suggested size.

### Market price strip
Directly under the control bar: the **current price of every asset you selected**, in one horizontal rail — symbol, exact price (`$96,250.00`, `$0.00000680` for micro-caps), the 24h change with direction (▲/▼, `—` when the provider returns none) and a market-cap tooltip. The right-hand cap names the price source — `LIVE · COINGECKO`, `SNAPSHOT · 4m` or `MODEL PRICES` — with the same colour semantics as the header pill (green / blue / amber). The strip is hidden until you build a universe, and prices come from the same cached snapshot, so it paints instantly on a re-open.

### Left — portfolio performance & cycle analysis
| Module | What it answers |
| --- | --- |
| Portfolio summary | Initial capital → peak value → current value, with absolute and percentage returns and distance from peak |
| Equity curve | Daily equal-weight basket path with cycle-phase shading |
| Key metrics | CAGR, annualised volatility, max drawdown, cycle relative strength vs BTC |
| Bull vs bear table | Per-asset average return in every completed bull and bear phase, plus payoff asymmetry |
| Cycle matrix | Per-phase returns (Bull / Distribution / Bear / Accumulation) across cycle 1 (2016–18), cycle 2 (2019–22) and cycle 3 (2023–26), heat-coloured, with `ALL` aggregation |
| Price history | Multi-line log chart normalised to 100 at window start, with cycle bands, boundary markers and a hover crosshair |

### Center — on-chain & unlock risk
- **Combined risk score** — 0–100 composite on a gauge, with per-component bars and the live arithmetic behind the score.
- **Holder concentration** — top-10 / top-50 supply share, whale-risk level, retail float estimate.
- **Perpetual funding** — current 8h rate, annualised rate, 180-day history and a sentiment read (neutral → mild long bias → elevated leverage → extreme greed / negative).
- **Unlock calendar** — 12-month timeline sized by unlock percentage, next-event countdown, event list by holder class (team / investors / ecosystem / foundation / airdrop).
- **Cumulative overhang & liquidity** — 3 / 6 / 12-month supply increase, unlock value, days-of-volume absorption, turnover, depth vs. your order size and estimated exit slippage.

### Right — strategy impact & decision support
- **DCA vs lump sum** on real price history: final value, average cost basis vs today, max drawdown of each strategy, drawdown protection and opportunity cost. Windows: current horizon, through the 2022 bear, through the 2018 bear.
- **DCA through previous bear markets** — same capital, monthly tranches through the drawdown vs a single entry at the cycle top.
- **Six-gate pre-investment checklist** → combined risk, concentration, funding, altcoin cycle behaviour, DCA effectiveness, and an overall recommendation (**Favorable / Proceed with Caution / High Risk — Avoid or Reduce Size**) with a suggested position size, max position cap and review date.

### Low-float screener (SCREENER button, `?view=screener`)
A full-screen screen for thin-float assets, opened from the header or the fifth mobile tab. Nothing is painted until you open it, and the whole view is deep-linkable.

- **Universe filter** — default **circulating supply < 50%** of total supply; a 65% mode admits older cycle-2 assets and `ALL FLOATS` shows the whole universe. Market-cap buckets: **micro (<$1B) · low cap ($1–5B) · mid cap ($5–20B) · large cap (>$20B)**, each chip showing how many assets pass the current float filter.
- **Sort by market cap by default**; every column header re-sorts (market cap, float, cycle-3 return, 90-day return, next unlock, score) and clicking the same header flips the direction.
- **Performance in every cycle to date** — C1 2016–18, C2 2019–22, C3 2023–26 columns; assets listed after a cycle began stay blank rather than being back-filled. A leaderboard strip names the best asset per cycle (and over 90 days) inside the current filter.
- **Unlock schedule** — next event date, supply %, USD value, plus 90-day and 12-month overhang in the expanded row.
- **Fundamentals** — category, age, market cap, fully diluted value, free float, top-10 concentration, funding (8h and APR), cycle beta, volume/market-cap and the combined risk score for the selected risk profile.
- **Price-history snapshot** — listing, cycle-3 open, cycle-3 high, all-time high, now, drawdown from the cycle high, 90-day / 1-year / since-listing returns, and a full-history sparkline; every row also carries a compact sparkline in the table.
- **Score** — 35% cycle performance (percentile across the universe) + 30% float scarcity + 20% unlock safety + 15% holder distribution. A screening aid, not a rating; the formula is printed at the bottom of the screen.
- **Add to analysis** in the expanded row pushes the asset into the main terminal.

Keyboard: `Esc` closes the layer. Share links carry `view=screener` plus `lf`, `cap` and `sc`, so a colleague opens the exact screen you were looking at.

### Mobile UI
Phones get a purpose-built single-column app, not a shrunken desktop canvas (`html[data-ui="mobile"]`, decided by physical screen size + pointer/hover media queries + UA — `innerWidth` is useless here because the 1180 px desktop layout widens the layout viewport):

- **Single-column flow** — one decision panel at a time (Portfolio · Risk · Strategy), full-width cards, no horizontal clipping. Hidden panels are not painted, and every chart re-measures when you switch, so nothing renders at desktop widths.
- **Friendly reach** — a fixed five-item bottom navigation in the thumb zone (Portfolio / Risk / Strategy / Screener / Setup) with 52 px targets, safe-area padding for the home indicator, and a compact sticky header.
- **Setup bottom sheet** — search, investment size, horizon, risk tolerance and the language switch live in a draggable-feeling sheet with a grab handle, scrim, 46 px inputs (16 px text so iOS does not zoom), preset chips and one full-width "Show results" action.
- **Native gestures & states** — horizontal swipe between the three panels, `:active` press feedback on every control, momentum scrolling, snap-scrolling price ticker, `overscroll-behavior` containment, tap-highlight suppression, and the methodology drawer re-shaped into a bottom sheet.
- **Readable re-flow** — portfolio summary becomes one row per figure with the value right-aligned, the risk gauge stacks above its verdict, metric grids go 2×2, tables scroll sideways instead of squeezing, and the insight bar stacks.
- A **desktop-mode card** appears first (see below) but the mobile app works whether you dismiss it or not.

### Desktop-mode notice
The terminal itself is still laid out for ≥1180 px, so handhelds are offered a card first:

- **"The full terminal is built for desktop"** with the reason and the two ways to get it — iOS Safari `aA → Request Desktop Website`, Android Chrome `⋮ → Desktop site`.
- One primary action, **Continue in mobile view**; that choice is remembered for 30 days (`cci.mobile.notice.v1`) and the card can be reopened any time from **Setup → Switch to desktop mode**.
- A pre-paint script in `<head>` decides before the first frame, so the card renders at true device width and the dashboard never flashes underneath.
- Desktop windows squeezed below 720 px get the same advice.

### Installable app (PWA)
The terminal installs like a native app — no store, no wrapper:

- `manifest.webmanifest` runs **standalone** on the terminal background (`#0B0F19`), with 192/512 px icons, a maskable icon for Android's adaptive shapes, an Apple touch icon and three launcher shortcuts straight to **Portfolio / Risk / Strategy** (`/?tab=left|center|right`).
- An **Install** button appears in the header (and in the Setup sheet on phones) only once the browser fires `beforeinstallprompt` — no dead affordance on browsers that cannot install.
- `sw.js` keeps the shell warm: navigations are **network-first** (a fresh deploy always wins), hashed `?v=` assets are **cache-first** (instant re-open), icons and the manifest are **stale-while-revalidate**. The service worker only registers on https or localhost, so local previews never cache a stale shell.
- Bump `CACHE` in `sw.js` to retire an old shell.

### Share links & saved portfolios
Every setup is in the URL, so a link *is* a saved portfolio:

- `?t=BTC,ETH,SOL&c=250000&h=24&r=aggressive&l=th&tab=center` — tokens (≤8, validated against the universe), investment size, horizon, risk tolerance, language and the open mobile tab. Defaults are omitted, and the URL is rewritten with `history.replaceState` on every change, so a bookmark or a reload lands exactly where you were.
- **Share** (header, and Setup → Share) hands the link to the system sheet on phones, else copies it to the clipboard, else falls back to a hidden-textarea copy. The toast confirms that the link carries tokens, size, horizon and risk.
- Unknown symbols or values in a link are dropped instead of breaking the view.

### Pull-to-refresh & haptics
- Pulling down at the top of a phone screen reveals a ring; past **72 px** the label flips to *Release to refresh*, and releasing re-prices the strip, spinning the gauge needle. *Pull to refresh* / *Refreshing…* / *Prices updated* are translated.
- Haptics (`navigator.vibrate`, silent where unsupported) fire on tab switches, opening a sheet, adding a token, crossing the refresh threshold and completing a refresh.

### Column rails (layout control)
Every decision column has a slim header rail with two controls:

- **Fold** — collapses the column into a 58 px vertical rail (title rotated, rest of the grid reclaims the space). State is remembered in `localStorage` under `cci.layout.v1`, so a re-open keeps your layout.
- **Expand** — blows the column up to a full-viewport focus mode; the other two columns step aside, charts re-measure and re-render at the wider width, and a labelled **3-COLUMN VIEW** button (or `Esc`) returns you to the deck.

All controls are real `<button>`s with `aria-expanded` / `aria-pressed` and tooltips, so they work from the keyboard.

### Bottom bar
Behavioural warning ("strong performance in a bull market does not equal investment skill"), combined risk overview with sparkline, live behavioural-bias alerts (recency, FOMO, anchoring, loss aversion, concentration bias, survivorship bias, unlock blindness, overconfidence), and the disclaimer.

### Footer strip (very bottom of the page)
The front page carries no data-provenance block at all any more: the **data-source statement** lives inside the Methodology drawer, at the top of its *Data provenance* section (highlighted note + a live badge that reflects the current source: `LIVE · PUBLIC API`, `SNAPSHOT · PUBLIC API` or `PUBLIC API · MODEL FALLBACK`). The drawer repeats the provider list (Solana RPC, Helius, Alchemy, CoinGecko, Birdeye, TokenUnlocks, on-chain vesting contracts, perpetual funding-rate feeds), the fallback explanation, the snapshot cache table and the build hash.

The only thing left at the bottom of the page is the credit: **designed and maintained by suseman team · developers behind `$T0XHOOD`**.

---

## The risk model

```
Combined Risk Score = 0.40 × Unlock Risk
                    + 0.35 × Concentration Risk
                    + 0.25 × Funding Risk
```

| Component | Formula |
| --- | --- |
| Unlock Risk | `(Unlock Amount ÷ Circulating Supply × 100) × (30 ÷ Days Until Unlock) × Volatility Multiplier (1.0–2.0)` |
| Concentration Risk | `Top-10 Holder % × 1.5` (capped 0–100) |
| Funding Risk | `|Funding Rate| × 100 × Direction Multiplier` (positive funding is penalised harder) |

Score bands — `< 20` low (green), `20–40` medium (amber), `> 40` high (red) for the Moderate profile; the Conservative and Aggressive profiles shift the bands to `15/35` and `26/48`.

**Normalisers are disclosed in-app** (Methodology drawer): unlock score ×8, funding score ×1,700 per 1% of 8-hour funding (so 0.01% ≈ 11% APR ≈ 17/100). Every component is normalised to 0–100 *before* weighting, so the composite is comparable across assets.

---

## Data provenance — read this

The data-source statement is shown in the header, and it is honoured literally:

- The app attempts to fetch live prices from **public provider APIs directly in the browser** (CoinGecko's public endpoint is CORS-enabled). When that succeeds the badge reads **LIVE · PUBLIC API**.
- When the endpoint is unreachable — offline, CORS-blocked, geo-blocked, rate-limited — it degrades to a **deterministic analytical model** and says so: the header pill reads `MODEL DATA · FALLBACK` and the data-source badge reads `PUBLIC API · MODEL FALLBACK`. Click the pill to retry.
- The fallback is a **cycle-calibrated model**, not scraped history: halving-anchored phases (2016–18, 2019–22, 2023–26) with per-phase log-drift and volatility, a shared market factor for cross-sectional coherence, mean-reverting noise for realistic daily volatility, a Brownian bridge so phase amplitudes stay calibrated, and discrete shock windows (COVID, May 2021, FTX, Aug 2024, Feb 2025). Each asset is scaled to its quoted price, so live prices and model prices stay consistent with the same cycle shape.
- **The fallback is never presented as live data.** Holder concentration and funding are snapshot values; unlock schedules are `LIVE · provider` only when a provider answered during the build, `CURATED` when the dates come from the hand-maintained overlay, and `MODELLED` otherwise (see below). In live mode prices and market caps are overridden by the API response (see `js/live.js`).

### Snapshot cache — why a re-open is instant

Every successful public-API pull is written to a versioned snapshot in `localStorage` (key `cci.market.snapshot.v1`). On the next open the dashboard:

1. **paints from the snapshot immediately** — no spinner, no network;
2. **skips the request entirely** while the snapshot is younger than the 10-minute TTL and covers every selected asset;
3. after the TTL, **revalidates in the background** and keeps the cached values on screen if the provider is unreachable;
4. tells you which of the three states it is in through the header pill — `LIVE · COINGECKO`, `SNAPSHOT · 4m`, `MODEL DATA · FALLBACK` — and **clicking the pill forces a refresh**.

The snapshot holds prices, market caps and 24h changes only: no keys, no positions, no personal data, and it never leaves the browser. Writes are quota-safe (a failed write degrades to an in-memory store) and a corrupted cache is ignored rather than thrown. Everything is inspectable live in the Methodology drawer (`SOURCE MODE`, `CAPTURED`, `ASSETS CACHED`, `SNAPSHOT SIZE`, `REFRESH TTL`, `STORAGE KEY`).

Sign the app up to any provider you prefer by editing `js/live.js` — the sync layer is a single `fetch`.

### Unlock schedule — live, curated or modelled

Token-unlock schedules are sold by most vendors as a paid add-on, but CoinMarketCap publishes one behind its own site with no key at all — so the calendar has a real, keyless source *and* stays explicitly three-state, **labelled at the point of use**:

| State | Badge | Where the dates come from |
| --- | --- | --- |
| **live** | green `LIVE · <provider>` | a provider answered during the build (`data/unlocks.json`) |
| **curated** | cyan `CURATED` | `data/unlocks.curated.json` — real dates (or a sourced "no vesting") entered by hand, with a `source` per asset |
| **model** | amber `MODELLED` | `buildUnlocks()` in `js/model.js` — a deterministic schedule calibrated to public vesting shapes, not published dates |

Labels are **scoped to the assets on screen**: pick only sourced assets and the badge is `LIVE`/`CURATED`; mix a sourced asset with a modelled one and it reads `MIXED`, with the counts in the tooltip. Each event list is labelled individually, so a half-filled overlay can never pass itself off as fully sourced.

#### Providers

`scripts/unlocks.mjs` runs inside `scripts/build.mjs` and speaks four APIs behind one normaliser:

| Provider | Secret | Endpoint | Plan needed |
| --- | --- | --- | --- |
| **Tokenomist** | `TOKENOMIST_API_KEY` | `GET /v5/unlock/events/{tokenId}` | Pro — $41.40/mo first year (regular $69/mo), 1,000 calls/month, ±1 year of events |
| **CryptoRank** | `CRYPTORANK_API_KEY` | `GET /v3/currencies/{id}/vesting/events` | Pro — $475/mo |
| **CoinMarketCap** *(default when no key)* | — none — | `GET /data-api/v3/token-unlock/listing`, `…/token-unlock/event?cryptoId=` | **free, keyless** |
| **DefiLlama** | `LLAMA_API_KEY` | `GET /api/emission/{slug}` | API plan |

Selection is automatic — the first key present wins in that order, and with no key at all the keyless CoinMarketCap feed is used. `UNLOCK_PROVIDER=tokenomist|cryptorank|coinmarketcap|llama|none` pins it. Keys never reach the browser: the build only ships the normalised snapshot.

#### The free feed, and what it costs you

`api.coinmarketcap.com/data-api/v3/token-unlock/*` is the unauthenticated endpoint that powers [coinmarketcap.com/token-unlocks](https://coinmarketcap.com/token-unlocks/) (≈1,300 assets). It needs no account, sends `credit_count: 0`, and returns real dates, per-allocation amounts and vesting types — so the calendar can be LIVE for free.

Being honest about the trade-off:

- It is a **public web endpoint, not a documented API** — CoinMarketCap can change the schema, rate-limit, or block it at any time. The build treats any failure as "no data" and falls back to curated → modelled, it never guesses.
- Requests are bounded: 3 at a time, 20 s per call, `UNLOCK_BUDGET_MS` (default 90 s) for the whole provider run, so a slow feed can never stall a deploy.
- Events arrive **daily**, so linear emissions are rolled up per calendar month (max 24 months within an ~18-month horizon) before they reach the snapshot; cliffs keep their exact day.
- Attribution: the badge reads `LIVE · CoinMarketCap` and the tooltip names the source. If you ship commercially, read their terms first — the paid Basic API does *not* include unlocks, which is why the free web feed is the only keyless option.

What the overlay currently covers (19 assets, `source` recorded per asset):

| Assets | Entry | Why |
| --- | --- | --- |
| ARB | 4 monthly tranches, 92.65M ARB each, 16 Dec 2026 → 16 Mar 2027 | Arbitrum Foundation distribution: team 26.94 % + investors 17.53 % (4.447B ARB) released monthly on the 16th, final tranche Mar 2027 |
| XRP | 12 monthly escrow releases, 1B XRP on the 1st | Ripple's on-ledger escrow: 1B XRP matures monthly at 00:00 UTC, ~700M is re-escrowed within days (net ≈300M/month). The file records the scheduled release, not the net |
| OP | 5 monthly releases, 5,241,667 OP, Dec 2026 → Apr 2027 | Contractual vesting ended 31 May 2026; the Foundation's Year-5 outlook has 47.6M OP (early contributors) + 15.3M OP (investors) entering circulation across May 2026–Apr 2027. The monthly split is an even interpolation of that published annual figure — stated in `source` — and the governance-dated 200M Ecosystem / 10M Governance tranches are excluded |
| BTC, ETH, BNB, ADA, LINK, ATOM, FET, PEPE, WIF, BONK | `none: true` | no vesting/cliff schedule exists — fair launch, ICO without lockups, or pure issuance |
| NEAR | `none: true` | every genesis allocation hit 100 % on 12 Oct 2025; growth since is validator issuance (2.5 %/yr target) |
| INJ | `none: true` | genesis unlock completed Jan 2024, "fully circulating with no future unlocks"; supply now shrinks via the monthly Community BuyBack burn |
| JUP | `none: true` | DAO "Net-Zero" vote (Feb 2026): Jupuary postponed, team emissions paused indefinitely, Mercurial vesting finished 25 Feb 2026 |
| POL | `none: true` | no cliffed vesting; the only scheduled growth is continuous 2 %/yr on-chain emission (PIP-17 / PIP-26), which is inflation, not an unlock event |

What a build actually ships today (no secrets configured, daily refresh):

| State | Assets |
| --- | --- |
| `LIVE · CoinMarketCap` | ARB, SOL, AVAX, APT, SUI, SEI, RENDER, TIA, ENA, PYTH, JTO, WLD — real dates, sizes and vesting types |
| `CURATED` — real dates | XRP (12 monthly escrow releases), ARB, OP (Foundation Year-5 vesting tail) |
| `CURATED` — sourced "no vesting" | BTC, ETH, BNB, ADA, LINK, ATOM, FET, PEPE, WIF, BONK, NEAR, INJ, JUP, POL, plus **DOGE and DOT**, whose provider rows are block subsidy / staking inflation and are therefore suppressed (`keptCurated` in the snapshot) |
| No source anywhere yet | none of the 30 — every asset now has a provider feed or a documented absence |

Everything else stays **MODELLED** on its own badge — a per-event amount has to be published by the project, not inferred, before it goes in this file.

How the pieces fit:

1. **curated overlay first** — `data/unlocks.curated.json` is merged before anything else, so real dates can be published with no subscription at all. Schema is in the file; each asset carries a `source` that the UI shows in the badge tooltip.
2. **provider second** — provider events override the overlay for the same asset, with one exception: a curated `none: true` (a sourced statement that no vesting schedule exists) outranks provider rows, because vendors model block subsidies and staking inflation as "unlocks". The snapshot records `src: "provider" | "curated"` per asset and lists the suppressed symbols in `keptCurated`, so the label can never drift.
3. **model last** — assets with neither keep the modelled schedule.
4. `js/unlocks.js` loads the snapshot once and `js/model.js` prefers it, so the timeline, the 12-month overhang, the unlock risk component and the screener switch together.
5. `.github/workflows/deploy.yml` refreshes daily at 06:17 UTC, runs `tests/unlocks.mjs` before shipping and fails the build on a malformed snapshot.

```bash
# local check of what a build would produce
node scripts/unlocks.mjs            # → dist/data/unlocks.json + a one-line status
```

**Historical caveat:** the price series, funding, concentration and supply figures are one snapshot or a calibrated model — only prices and (when configured) unlocks are fetched, and the drawer says so row by row.

---

## Bilingual (EN / ไทย)

The `EN | TH` switch re-renders every label, including the checklist rationales, the bias alerts, the recommendation text and the whole methodology drawer. Numerals, tickers and units stay latin for scan-ability, as on a trading desk.

---

## Project structure

```
index.html          shell, static labels (data-i18n hooks), control bar, drawer
styles.css          design system — dark terminal glassmorphism (#0B0F19), 3-column grid
js/i18n.js          EN/TH dictionary + interpolating t() helper
js/tokens.js        asset universe: 30 assets, supply, concentration, funding, unlock profile
js/model.js         analytical engine: price paths, cycles, metrics, unlocks, funding,
                    risk scoring, portfolio, DCA simulation, formatters
js/screener.js      low-float / low-cap / mid-cap screener: float, per-cycle returns,
                    unlock overhang, fundamentals, price-history snapshot, score
js/charts.js        dependency-free SVG charts (multi-line + bands, diverging bars, gauge,
                    unlock timeline, DCA curves, sparklines) and hover/tooltip binding
js/live.js          public-API sync + local snapshot cache (localStorage, 10 min TTL)
js/unlocks.js       unlock feed: loads data/unlocks.json, exposes live / curated / modelled
scripts/unlocks.mjs build-time provider fetch (CoinMarketCap keyless · Tokenomist · CryptoRank · DefiLlama) + curated overlay
data/unlocks.curated.json  hand-maintained real unlock dates (no subscription needed)
data/unlocks.json   generated per build (dist only) — normalised unlock snapshot
js/app.js           state, rendering, event delegation, column rails, drawer
tests/smoke.mjs     jsdom smoke test: boot, 148 render/interaction/snapshot/layout/mobile/PWA/screener/unlock assertions
tests/unlocks.mjs   normaliser unit test: four provider payload shapes, curated overlay, `none` entries, precedence, junk rejection
tests/visual.mjs    optional puppeteer screenshot harness (needs a local chromium + a static
                    server; set PORT=8080 to reuse the preview server instead of :8765)
scripts/build.mjs   assembles the deployable static bundle into dist/
scripts/check-dist.mjs  validates the bundle before deploy
manifest.webmanifest  PWA manifest: standalone, terminal theme, shortcuts to each panel
sw.js               service worker: network-first shell, cache-first hashed assets
icons/              192 / 512 / maskable / apple-touch / favicon PNGs
scripts/icons.mjs   dependency-free PNG writer that regenerates the icon set
wrangler.jsonc      Cloudflare Workers static-assets config
.github/workflows/deploy.yml  CI: build → validate → deploy
```

### Design notes
- Landscape-first, `1180px` minimum width, columns scroll independently so every module stays readable at 1280×800 and above.
- Typography: Inter + JetBrains Mono (tabular numerals) + Noto Sans Thai, with system fallbacks for offline use.
- Colour semantics are strict: green/red only ever mean up/down or low/high risk; amber is "needs attention"; blue is neutral information.
- Charts are hand-rolled SVG — fixed `viewBox`, no canvas, no chart library, ~600 bytes of layout code each, crisp at any zoom.

---

## Deploy (Cloudflare Workers via GitHub Actions)

The site is a static bundle, so it deploys as a Workers **static-assets** Worker — no server script, no container, ~214 kB total.

```bash
npm run build       # → dist/ (index.html, styles.css, js/, _headers)
npm run check:dist  # validates references + artifact hygiene
npm run deploy      # build + wrangler deploy (local, needs a CF login)
```

**One-time setup** — add two repository secrets in *Settings → Secrets and variables → Actions*:

| Secret | Where to get it |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare dashboard → My Profile → API Tokens → template **Edit Cloudflare Workers** |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare dashboard → Workers & Pages → Account ID (right-hand sidebar) |

**Live deployment** — <https://crypto-cycle.suseman.workers.dev> (`crypto-cycle` worker, `suseman` account).

**CI** — `.github/workflows/deploy.yml`:
- runs on every push to `main` that touches site files, and on `workflow_dispatch` (any branch, with an optional build-only dry run)
- preflights the credentials and fails with an actionable message if a secret is missing
- builds `dist/`, runs `check-dist.mjs`, then `wrangler@4 deploy` (pinned major)
- accepts `CLOUDFLARE_API_TOKEN` / `CF_API_TOKEN` / `CLOUDFLARE_TOKEN` / `CF_API_KEY` and `CLOUDFLARE_ACCOUNT_ID` / `CF_ACCOUNT_ID`, resolving secrets from the `CLOUDFLARE` environment or the repository
- runs `wrangler whoami` before deploying (emails redacted) and turns a failed deploy into a readable annotation instead of an opaque `npx exited 1`
- publishes the live URL to the job summary and the `CLOUDFLARE` environment

The Worker name is `crypto-cycle` (`wrangler.jsonc`); first deploy creates `<name>.<account-subdomain>.workers.dev`. `_headers` sets `nosniff`, referrer/permissions policy and the cache policy.

### Cache-busting (why a deploy shows up immediately)

`build.mjs` hashes the whole bundle and rewrites `index.html` so every asset is requested as `js/app.js?v=<hash>` / `styles.css?v=<hash>`, and stamps `<meta name="build" content="<hash>">`. Because the URL changes with the content, `_headers` can serve CSS/JS as `immutable` for a year while `index.html` stays `max-age=0, must-revalidate` — a new release can never be shadowed by a previously cached `app.js`.

`check-dist.mjs` fails the build if any local asset reference lacks the current `?v=` stamp. The running hash is printed in the Methodology drawer as **`build <hash>`**, so you can confirm which release the browser actually has (hard-reload once if an old copy is still cached from before this mechanism existed).

---

## Testing

```bash
npm install          # jsdom only, for the smoke test
npm test             # boots the page in jsdom, asserts render + interaction + numeric ranges
```

The smoke test asserts: no runtime errors, the product title, empty state, all three columns, the data-source statement, chart/gauge/table presence, absence of `NaN`/`Infinity`/`undefined` in the DOM, horizon/risk/capital/sim/cycle/range/log/legend/chip interactions, TH↔EN round-trip, drawer open/close, the footer order (data source last, credits present), the build stamp, the market price strip (hidden when empty, exact price, 24h direction, source label), column fold/focus layout, the mobile notice (silent on desktop, opens with device-width layout, per-platform instructions, dismiss restores the app) and the mobile shell (tab switching, one panel at a time, control bar moving into the setup sheet and back), every asset's series and risk components staying inside their valid ranges, and the snapshot cache: hydrate applies cached prices, a fresh cache skips the network, a failed refresh keeps the cached data on screen, and a corrupted cache degrades safely.

---

## Limitations

- Top-holder wallets are not entity-clustered (exchange cold storage and foundations inflate top-10 percentages — the UI says so).
- Unlock schedules rely on public vesting contracts and can change.
- Funding is a single-venue snapshot, not a cross-venue median.
- Fallback price history is a calibrated model, not an exchange archive.
- No fees, slippage or taxes in the DCA backtest; historical cycle behaviour does not guarantee future returns.

---

**Disclaimer.** For informational and analytical purposes only. Not financial advice.
