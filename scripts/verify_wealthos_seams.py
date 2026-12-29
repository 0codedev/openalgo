#!/usr/bin/env python3
"""
Automated Zero-Loss Seam Verifier for 0codedev/openalgo.

Run after every `git merge upstream/main` to confirm 100% of WealthOS custom
features, extension modules, backend hooks, and seams remain intact.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

CHECKS = [
    # (relative_path, list_of_required_substrings)
    ("wealthos_ext/__init__.py", ["def register_wealthos("]),
    ("wealthos_ext/auth_blueprint.py", ["/mock-upstox-login", "_load_upstox_analytics_token"]),
    ("wealthos_ext/route_guards.py", ["def install_route_guards(", "/auth/mock-upstox-login", "/charts"]),
    ("app.py", ["register_wealthos(app)"]),
    ("blueprints/auth.py", ["UDAPI1221", "remember_me"]),
    ("blueprints/pnltracker.py", ["/pnltracker/api/send-telegram"]),
    ("broker/upstox/database/master_contract_db.py", ["replace_symtoken_atomic"]),
    ("database/sandbox_db.py", ["strategy"]),
    ("sandbox/catch_up_processor.py", ["catch_up"]),
    ("sandbox/position_manager.py", ["invested_value", "traded_value"]),
    ("frontend/package.json", ["lightweight-charts", "openalgo-charts"]),
    ("frontend/src/wealthos/positions/WealthOSPositionsDesk.tsx", ["ManageProtectionDialog", "PostTradeIntelligenceDrawer", "StrategyBadge", "openalgo_positions_hide_closed", "openalgo_dismissed_positions"]),
    ("frontend/src/wealthos/sandbox/WealthOSSandboxViews.tsx", ["WealthOSSandboxDailyView", "WealthOSSandboxPositionsView", "openChart"]),
    ("frontend/src/wealthos/charts/useOptionUrlHydration.ts", ["useOptionUrlHydration", "SENSEX", "BFO"]),
    ("frontend/src/wealthos/orders/OrderStrategyCell.tsx", ["OrderStrategyCell"]),
    ("frontend/src/wealthos/strategy/WealthOSFleetBanner.tsx", ["wealthos-sudhanshu.xyz/paper-trading"]),
    ("frontend/src/pages/Positions.tsx", ["WealthOSPositionsDesk", "PositionsV3"]),
    ("frontend/src/pages/Trading.tsx", ["useOptionUrlHydration"]),
    ("frontend/src/pages/OrderBook.tsx", ["OrderStrategyCell"]),
    ("frontend/src/pages/SandboxPnL.tsx", ["WealthOSSandboxDailyView", "handleDeleteDaily"]),
    ("frontend/src/pages/PnLTracker.tsx", ["sendScreenshotToTelegram", "Ultra-HD WebP"]),
    ("frontend/src/pages/strategy/List.tsx", ["WealthOSFleetBanner"]),
    ("frontend/src/pages/Login.tsx", ["Remember this device", "rememberMe"]),
    ("frontend/src/stores/themeStore.ts", ["Unlock full Light/Dark + color themes"]),
    ("frontend/src/components/layout/AccountControls.tsx", ["onClick={toggleMode}"]),
    ("frontend/src/wealthos/theme/wealthosThemes.ts", ["dracula", "teal", "obsidian", "midnight", "syncBrowserThemeColor"]),
    ("frontend/src/wealthos/theme/SurfaceThemePicker.tsx", ["SurfaceThemePicker"]),
    ("frontend/public/manifest.webmanifest", ['"display": "standalone"', "#0a0a0c"]),
    ("frontend/index.html", ["manifest.webmanifest", "viewport-fit=cover"]),
    ("frontend/src/components/trading/PostTradeExcursionCard.tsx", ['data-autopsy-excursion="true"']),
    ("frontend/src/components/trading/PostTradeTrajectoryChart.tsx", ["lightweight-charts"]),
]

def main() -> int:
    failed = []
    for rel, needles in CHECKS:
        path = ROOT / rel
        if not path.is_file():
            failed.append(f"MISSING FILE: {rel}")
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        if "<<<<<<< " in text or ">>>>>>> " in text:
            failed.append(f"CONFLICT MARKER: {rel}")
        for needle in needles:
            if needle not in text:
                failed.append(f"MISSING SEAM [{needle}] in {rel}")

    if failed:
        print("WEALTHOS SEAM VERIFICATION FAILED:")
        for item in failed:
            print(f"  - {item}")
        return 1

    print(f"WEALTHOS SEAM VERIFICATION PASSED ({len(CHECKS)}/{len(CHECKS)} checks OK)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
