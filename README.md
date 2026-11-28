# crypto-terminal-analyzer

A modernized, Bloomberg-inspired financial terminal for cryptocurrency portfolio analysis and paper trading execution against a simulated random-walk market. Built with React, Tailwind CSS, TypeScript, and Vite.

Live Demo: https://crypto-terminal-analyzer.vercel.app  
Repository: https://github.com/mmy-lana/crypto-terminal-analyzer

---

## Overview

`crypto-terminal-analyzer` delivers high-density financial analytics and simulated order execution without the cognitive overload of legacy terminals. It combines a simulated random-walk market feed (the app makes zero network calls — the simulation *is* the exchange), synthetic L2 order book depth, automated escrow margin management, and mathematical risk attribution into a unified, responsive interface.

> **Disclaimer:** Simulated data. Educational only — not financial advice.

---

## Key Capabilities

### 1. Paper Trading & Matching Engine
* Market and Limit order execution with automated slippage (0.05%) and commission modeling (0.10% taker / 0.05% maker).
* Active limit order collateral escrow (`reservedCash`), ensuring buy orders cannot over-commit unencumbered capital.
* Sub-satoshi precision handling down to `1e-11` units, eliminating position inventory dust deletion on partial exits.
* Safe full liquidation preset (`100%`) with precision alignment to prevent false insufficient balance rejections.

### 2. Quantitative Portfolio Analytics
* Real-time mark-to-market portfolio revaluation against the simulated tick stream.
* Mathematical risk metrics derived by replaying settled execution ledgers:
  * Annualized Sharpe Ratio (365-day calendar basis with float residue variance gating).
  * Peak-to-Trough Maximum Drawdown curve.
  * Return Volatility (Standard Deviation of daily return intervals).
  * Profit Factor and Win/Loss distribution.
  * Pearson correlation matrix across sampled 24-hour return series.
  * Capital allocation breakdown.

### 3. Institutional Terminal UX & Usability
* High-density monospace typography (`ui-monospace`) with tabular numeric alignment (`tabular-nums`).
* Full keyboard workstation navigation (`1-4`, `B`, `S`, `/`, `ESC`).
* Educational `InfoTip` popovers and a dedicated Beginner Guide modal explaining financial indicators to non-traders.
* CRT aesthetic toggle (scanlines, vignette, phosphor sweep) for classic terminal atmosphere or clean modern readability.
* Strict mobile-first responsiveness (360px, 390px, 430px, 768px, 1024px+) with sticky table freeze panes and honest, measured touch targets: primary controls are ≥44 px high (order presets 61–89×44 px, ledger filter chips 39×44 px); dense data rows remain 32 px high by design (e.g. watchlist rows 238×32 px).
* CSV ledger export with formula-injection neutralization following OWASP CSV-injection guidance (prefix-escaping of `=`, `+`, `-`, `@`, tab and carriage-return triggers) — one well-tested control, not a blanket OWASP compliance claim.

---

## Keyboard Shortcuts

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| `1` | Workspace: Monitor | Switches desktop/mobile view to Market Watch and Order Book. |
| `2` | Workspace: Trade | Focuses Order Ticket, L2 Depth ladder, and Working Orders. |
| `3` | Workspace: Analytics | Loads Portfolio Risk Console, Drawdown, and Correlation Matrix. |
| `4` | Workspace: Ledger | Opens Settled Executions Ledger and System Event Log. |
| `B` | Arm Buy | Selects BUY side on the order ticket and focuses Amount input. |
| `S` | Arm Sell | Selects SELL side on the order ticket and focuses Amount input. |
| `/` or `F1` | Command Palette | Launches quick-command launcher modal (`BUY BTC 0.5`, `LIMIT SELL ETH 3500 1`). |
| `ESC` | Dismiss / Abort | Closes modals, command palette, or active tooltips. |

---

## Technical Stack

* Runtime & Framework: React 19, TypeScript 7
* Build & Tooling: Vite 8
* Styling & Tokens: Tailwind CSS (v4) with CSS `@theme` architecture
* Storage & Persistence: Reactive `localStorage` pipeline with strict schema migration and quota recovery
* Testing & QA: Vitest, React Testing Library, JSDOM
* Package Manager: pnpm

---

## Project Structure

```text
src/
├── __tests__/           # Whole-app audit suites, run under Vitest + jsdom (accessibility, layout, trade flow, render budget)
├── components/
│   ├── primitives/      # Atomic UI units (ActionButton, TerminalInput, MetricCell, InfoTip)
│   ├── compound/        # Compound widgets (OrderBookWidget, DepthVisualizer, CommandPalette)
│   └── domain/          # Financial domain panels (ExecutionTerminal, HoldingsTable, Ledger)
├── context/             # TerminalContext (state coordinator, single-writer schema mirror)
├── hooks/               # useTerminalStorage, useOrderBook, useMediaQuery
├── layouts/             # TerminalLayout (responsive workstation shell), MobileNavOverlay
├── services/            # marketFeed (real-time random-walk simulation, L2 order book generator)
└── utils/               # finance math, matching engine, formatters, error copy
```

---

## Getting Started

### Prerequisites
* Node.js `^22.12.0 || ^24.0.0 || >=26.0.0` (22.12+, 24.x, or 26+ — enforced via the `engines` field in `package.json`; older Node 20.x cannot run the Vite 8 / TypeScript 7 toolchain)
* pnpm (`corepack enable && corepack prepare pnpm@latest --activate`)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/mmy-lana/crypto-terminal-analyzer.git
cd crypto-terminal-analyzer
```

2. Install dependencies:
```bash
pnpm install
```

3. Start development server:
```bash
pnpm run dev
```

4. Run verification and test suites:
```bash
pnpm run typecheck
pnpm test
```

5. Build for production:
```bash
pnpm run build
```

---

## Verification & Hardening Standards

The codebase has undergone defensive auditing and passes tests covering:
* Honest, measured touch-target sizing (measured in-browser): order presets 61–89×44 px, ledger filter chips 39×44 px, dense watchlist rows 238×32 px. Every interactive control meets WCAG 2.2 SC 2.5.8 (Target Size Minimum, 24 px); the 44×44 px figure (WCAG 2.1 SC 2.5.5, Target Size (Enhanced), AAA) applies to primary controls only — dense data rows are 32 px high by design.
* Memory leak prevention and `ResizeObserver` lifecycle disposers on Canvas depth graphs.
* Division-by-zero resilience across all financial equations.
* Concurrent React state updater purity with zero asynchronous side-effects during render.
* Sanitized incident tracking tokens replacing raw stack trace disclosure in production.

---

## License

MIT License. Open-source for educational, personal, and professional portfolio inspection.
