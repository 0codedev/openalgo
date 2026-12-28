# WealthOS OpenAlgo Fork Manifest (Zero-Conflict Extension Architecture)

All custom WealthOS code is isolated in standalone directories outside upstream
OpenAlgo core files so future `git merge upstream/main` syncs stay fast and safe.

## Standalone Extension Directories (0 Upstream Conflicts Forever)
- `wealthos_ext/__init__.py` — single `register_wealthos(app)` entry point
- `wealthos_ext/auth_blueprint.py` — `/auth/mock-upstox-login` (env token lookup, smart master contract download/load, session seeding)
- `wealthos_ext/route_guards.py` — Flask `before_request` guards for `/`, `/broker`, and `/trading` -> `/charts` redirect alias
- `frontend/src/wealthos/positions/WealthOSPositionsDesk.tsx` — complete Day 1-8+ Intelligence Desk (Strategy badges, SL/Target badges, `ManageProtectionDialog`, `TO`/`INV` turnover, `Entry -> Exit`, `Hide Closed`, Dismiss/Restore, `PostTradeIntelligenceDrawer`, `PostTradeTrajectoryChart`, `PostTradeExcursionCard` with `data-autopsy-excursion`)
- `frontend/src/wealthos/positions/positionsHelpers.ts` — shared helpers & localStorage keys
- `frontend/src/wealthos/sandbox/WealthOSSandboxViews.tsx` — Daily delete action, clickable chart links, Strategy, `Capital Deployed`, `display_qty`
- `frontend/src/wealthos/charts/useOptionUrlHydration.ts` — `?symbol=...&exchange=...` native option chart URL hydration
- `frontend/src/wealthos/orders/OrderStrategyCell.tsx` — OrderBook Strategy badge cell
- `frontend/src/wealthos/strategy/WealthOSFleetBanner.tsx` — WealthOS Autonomous Fleet link banner
- `frontend/src/components/trading/*` — `PostTradeExcursionCard.tsx`, `PostTradeIntelligenceDrawer.tsx`, `PostTradeTrajectoryChart.tsx`, `ManageProtectionDialog.tsx`, `LivePatternToastHUD.tsx`, `StrategyBadge.tsx`
- `scripts/*` — `capture_trade_autopsies.js`, `eod_autopsy_publisher.py`, `run_eod_autopsy_pipeline.sh`, `sync_archives_to_gdrive.py`, `sync-upstream.ps1`, `verify_wealthos_seams.py`

## Minimal Seams Inside Upstream Files
| Upstream File | Seam |
| :--- | :--- |
| `app.py` | Calls `register_wealthos(app)` |
| `blueprints/auth.py` | Tolerates `UDAPI1221` / empty funds check on resume; preserves `remember_me` |
| `blueprints/react_app.py` | **0 custom lines** (handled via `wealthos_ext/route_guards.py`) |
| `frontend/src/pages/Positions.tsx` | Wrapper switching between `WealthOSPositionsDesk` (default) and Upstream v3 |
| `frontend/src/pages/Trading.tsx` | 1-line `useOptionUrlHydration(...)` hook call |
| `frontend/src/pages/OrderBook.tsx` | 1-line `<OrderStrategyCell strategy={order.strategy} />` seam |
| `frontend/src/pages/SandboxPnL.tsx` | 1-line mounts to `WealthOSSandbox*View` |
| `frontend/src/pages/PnLTracker.tsx` | Ultra-HD WebP/PNG dropdown + `Send to Telegram` button (Topic #22) |
| `frontend/src/pages/strategy/List.tsx` | 1-line `<WealthOSFleetBanner />` |
| `frontend/src/pages/Login.tsx` | `Remember this device` checkbox wired to `remember_me` |
| `frontend/src/stores/themeStore.ts` | Allows dark/light toggle in Analyzer/Sandbox mode |

## Future Upstream Upgrade Checklist
1. `git tag backup/pre-sync-$(Get-Date -Format yyyyMMdd)`
2. `git fetch upstream --tags && git merge upstream/main --no-commit`
3. Keep `frontend/dist` untracked (`git rm -r -f --cached --ignore-unmatch frontend/dist`)
4. Run `python scripts/verify_wealthos_seams.py`
5. Native VPS build (`cd frontend && npm install && NODE_OPTIONS="--max-old-space-size=4096" npx vite build`) -> `chmod -R 755 dist` -> `pm2 reload wealthos-openalgo`
