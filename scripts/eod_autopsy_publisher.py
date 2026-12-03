#!/usr/bin/env python3
"""
scripts/eod_autopsy_publisher.py
================================
Automated End-of-Day (15:35 IST) Trade Autopsy Telegram Publisher.
Reads closed trade autopsies from DuckDB (trade_autopsies.duckdb),
formats an executive performance scorecard, dispatches all trade Ultra-HD WebP
charts with 3-second rate-limit pacing and automatic HTTP 429 retry, and attaches
a full daily ZIP archive to Telegram Topic #22.

Target:
  - Chat ID: -1004326362283
  - Topic ID: 22 (Daily PnL Reports)
  - Bot Token: 8830074154:AAFDwAFWuGQXEfPG2Nh5Oe0YGog25qebg4Q
"""

import os
import sys
import time
import argparse
import glob
import zipfile
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Dict, Any, Optional

import duckdb
import requests

TELEGRAM_BOT_TOKEN = "8830074154:AAFDwAFWuGQXEfPG2Nh5Oe0YGog25qebg4Q"
TELEGRAM_CHAT_ID = "-1004326362283"
TELEGRAM_TOPIC_ID = 22

IST_TZ = timezone(timedelta(hours=5, minutes=30))

def get_ist_date_str() -> str:
    return datetime.now(IST_TZ).strftime("%Y-%m-%d")

def find_duckdb() -> Optional[Path]:
    candidates = [
        Path("/home/ubuntu/wealthos/python-bridge/data/trade_autopsies.duckdb"),
        Path("/home/ubuntu/wealthos/data/trade_autopsies.duckdb"),
        Path("C:/Users/gadda/Desktop/Projects/1. Wealth Dashboard v2/python-bridge/data/trade_autopsies.duckdb"),
        Path(__file__).resolve().parent.parent / "python-bridge" / "data" / "trade_autopsies.duckdb",
        Path(__file__).resolve().parent.parent / "data" / "trade_autopsies.duckdb",
    ]
    for c in candidates:
        if c.exists():
            return c
    return None

def send_telegram_message(caption: str, max_retries: int = 3) -> bool:
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "message_thread_id": TELEGRAM_TOPIC_ID,
        "text": caption,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    for attempt in range(max_retries):
        try:
            resp = requests.post(url, json=payload, timeout=20)
            if resp.status_code == 200:
                return True
            elif resp.status_code == 429:
                retry_after = resp.json().get("parameters", {}).get("retry_after", 5)
                print(f"[Telegram] Rate limited (HTTP 429). Sleeping {retry_after + 2}s before retry...")
                time.sleep(retry_after + 2)
            else:
                print(f"[Telegram] Failed message (HTTP {resp.status_code}): {resp.text}")
                time.sleep(2)
        except Exception as e:
            print(f"[Telegram] Exception sending message (attempt {attempt + 1}): {e}")
            time.sleep(2)
    return False

def send_telegram_photo(photo_path: str, caption: str, max_retries: int = 3) -> bool:
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendPhoto"
    data = {
        "chat_id": TELEGRAM_CHAT_ID,
        "message_thread_id": TELEGRAM_TOPIC_ID,
        "caption": caption,
        "parse_mode": "HTML",
    }
    for attempt in range(max_retries):
        try:
            with open(photo_path, "rb") as f:
                files = {"photo": f}
                resp = requests.post(url, data=data, files=files, timeout=35)
                if resp.status_code == 200:
                    return True
                elif resp.status_code == 429:
                    retry_after = resp.json().get("parameters", {}).get("retry_after", 5)
                    print(f"[Telegram] Rate limited (HTTP 429). Sleeping {retry_after + 2}s before retry...")
                    time.sleep(retry_after + 2)
                else:
                    print(f"[Telegram] Failed photo (HTTP {resp.status_code}): {resp.text}")
                    time.sleep(2)
        except Exception as e:
            print(f"[Telegram] Exception sending photo {photo_path} (attempt {attempt + 1}): {e}")
            time.sleep(2)
    return False

def send_telegram_document(doc_path: str, caption: str, max_retries: int = 3) -> bool:
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendDocument"
    data = {
        "chat_id": TELEGRAM_CHAT_ID,
        "message_thread_id": TELEGRAM_TOPIC_ID,
        "caption": caption,
        "parse_mode": "HTML",
    }
    for attempt in range(max_retries):
        try:
            with open(doc_path, "rb") as f:
                files = {"document": f}
                resp = requests.post(url, data=data, files=files, timeout=60)
                if resp.status_code == 200:
                    return True
                elif resp.status_code == 429:
                    retry_after = resp.json().get("parameters", {}).get("retry_after", 5)
                    print(f"[Telegram] Rate limited on document. Sleeping {retry_after + 2}s...")
                    time.sleep(retry_after + 2)
                else:
                    print(f"[Telegram] Failed document (HTTP {resp.status_code}): {resp.text}")
                    time.sleep(2)
        except Exception as e:
            print(f"[Telegram] Exception sending document {doc_path} (attempt {attempt + 1}): {e}")
            time.sleep(2)
    return False

def build_daily_zip(chart_files: List[str], date_str: str) -> Optional[str]:
    if not chart_files:
        return None
    parent_dir = Path(chart_files[0]).parent
    zip_path = parent_dir / f"trades_{date_str}_autopsies.zip"
    try:
        with zipfile.ZipFile(str(zip_path), "w", zipfile.ZIP_DEFLATED) as zf:
            for f in chart_files:
                zf.write(f, arcname=Path(f).name)
        zip_size = zip_path.stat().st_size
        print(f"[EOD Publisher] Built daily ZIP archive: {zip_path} ({zip_size} bytes)")
        return str(zip_path)
    except Exception as e:
        print(f"[EOD Publisher] Warning: Failed to build zip archive: {e}")
        return None

def fmt_inr(val: float, plus: bool = False) -> str:
    """Format INR currency cleanly with sign strictly BEFORE the rupee symbol (-₹3,379.00)."""
    v = float(val or 0.0)
    if v < 0:
        return f"-₹{abs(v):,.2f}"
    sign = "+" if plus else ""
    return f"{sign}₹{v:,.2f}"


def publish_eod_autopsies(target_date: Optional[str] = None, send_all: bool = True):
    date_str = target_date or get_ist_date_str()
    print(f"[EOD Publisher] Preparing trade autopsy dispatch for {date_str} (send_all={send_all})...")

    # Locate generated WebP / PNG charts & UI telemetry.json in archives
    search_dirs = [
        Path(f"/home/ubuntu/wealthos/archives/trades/{date_str}"),
        Path(f"C:/Users/gadda/Desktop/Projects/openalgo/archives/trades/{date_str}"),
        Path("archives/trades") / date_str,
        Path(__file__).resolve().parent.parent / "archives" / "trades" / date_str,
    ]

    chart_files = []
    archive_dir: Optional[Path] = None
    for sdir in search_dirs:
        if sdir.exists():
            chart_files = sorted(glob.glob(str(sdir / "*_autopsy.webp")))
            if not chart_files:
                chart_files = sorted(glob.glob(str(sdir / "*_autopsy.png")))
            if chart_files:
                archive_dir = sdir
                break

    ui_telemetry: Dict[str, Any] = {}
    if archive_dir and (archive_dir / "telemetry.json").exists():
        try:
            import json
            ui_telemetry = json.loads((archive_dir / "telemetry.json").read_text(encoding="utf-8"))
            print(f"[EOD Publisher] Loaded verified UI telemetry for {len(ui_telemetry)} keys from telemetry.json.")
        except Exception as e:
            print(f"[EOD Publisher] Warning: Could not load telemetry.json: {e}")

    duckdb_path = find_duckdb()
    if not duckdb_path:
        print("[EOD Publisher] trade_autopsies.duckdb not found. Skipping.")
        return

    conn = duckdb.connect(str(duckdb_path), read_only=True)
    df = conn.execute("SELECT * FROM trade_autopsies WHERE trade_date = ?", [date_str]).df()
    conn.close()

    if df.empty and not ui_telemetry:
        print(f"[EOD Publisher] No trade autopsies found in DuckDB or telemetry.json for {date_str}.")
        return

    # Reconcile DuckDB rows with authoritative UI telemetry when available
    rows_by_sym: Dict[str, Dict[str, Any]] = {}
    if not df.empty:
        for _, r in df.iterrows():
            raw_sym = str(r["symbol"])
            clean_sym = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in raw_sym)
            rec = dict(r)
            tel = ui_telemetry.get(clean_sym) or ui_telemetry.get(raw_sym)
            if isinstance(tel, dict):
                if tel.get("realized_pnl") is not None:
                    rec["realized_pnl"] = float(tel["realized_pnl"])
                if tel.get("max_mfe") is not None:
                    rec["max_mfe"] = float(tel["max_mfe"])
                if tel.get("mfe_time"):
                    rec["mfe_time"] = tel["mfe_time"]
                if tel.get("max_mae") is not None:
                    rec["max_mae"] = float(tel["max_mae"])
                if tel.get("mae_time"):
                    rec["mae_time"] = tel["mae_time"]
                if tel.get("max_drawdown") is not None:
                    rec["max_drawdown"] = float(tel["max_drawdown"])
            rows_by_sym[clean_sym] = rec
            rows_by_sym[raw_sym] = rec

    all_records = list({v["symbol"]: v for v in rows_by_sym.values()}.values()) if rows_by_sym else list({v["symbol"]: v for v in ui_telemetry.values()}.values())
    total_trades = len(all_records)
    winners = [r for r in all_records if float(r.get("realized_pnl", 0)) >= 0]
    losers = [r for r in all_records if float(r.get("realized_pnl", 0)) < 0]
    total_pnl = sum(float(r.get("realized_pnl", 0)) for r in all_records)
    win_rate = (len(winners) / total_trades * 100.0) if total_trades > 0 else 0.0

    total_left_on_table = sum(float(r.get("left_on_table", 0)) for r in all_records)
    total_capital_preserved = sum(float(r.get("capital_preserved", 0)) for r in all_records)

    best_trade = max(all_records, key=lambda r: float(r.get("realized_pnl", 0)))
    worst_trade = min(all_records, key=lambda r: float(r.get("realized_pnl", 0)))

    pnl_emoji = "🟢" if total_pnl >= 0 else "🔴"

    message = f"""<b>⚡ WEALTHOS TRADE AUTOPSY REPORT : {date_str}</b>
────────────────────────────────
<b>Session Outcome:</b> {pnl_emoji} <b>{fmt_inr(total_pnl, plus=True)}</b>
<b>Win Rate:</b> {win_rate:.1f}% ({len(winners)}W / {len(losers)}L | {total_trades} Closed)

<b>🎯 Execution Discipline:</b>
• <b>Capital Preserved on Cuts:</b> {fmt_inr(total_capital_preserved, plus=True)}
• <b>Uncaptured Left on Table:</b> {fmt_inr(total_left_on_table, plus=False)}

<b>🏆 Top Runner:</b>
• <code>{best_trade['symbol']}</code>: {fmt_inr(best_trade['realized_pnl'], plus=True)}
• Peak MFE: {fmt_inr(best_trade.get('max_mfe', 0), plus=True)} (Exit Efficiency: {float(best_trade.get('exit_efficiency_pct', 0)):.1f}%)

<b>🛡️ Deepest Adverse Excursion:</b>
• <code>{worst_trade['symbol']}</code>: {fmt_inr(worst_trade['realized_pnl'], plus=True)}
• Trough MAE: {fmt_inr(worst_trade.get('max_mae', 0), plus=True)} at {worst_trade.get('mae_time', '')}
────────────────────────────────
<i>Archives & Ultra-HD Charts: /archives/trades/{date_str}/</i>"""

    send_telegram_message(message)
    print(f"[EOD Publisher] Dispatched executive summary to Topic #22.")
    time.sleep(2.0)

    if not chart_files:
        print(f"[EOD Publisher] No visual charts found for {date_str}.")
        return

    trade_info_map = rows_by_sym

    # Sort charts to prioritize best runner first, deepest adverse excursion second, then remainder by realized_pnl
    def get_sort_priority(fpath: str) -> float:
        fn = Path(fpath).name
        sym = fn.replace("_autopsy.webp", "").replace("_autopsy.png", "")
        if sym in (best_trade['symbol'], "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in best_trade['symbol'])):
            return 99999999.0
        if sym in (worst_trade['symbol'], "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in worst_trade['symbol'])):
            return 99999998.0
        row = trade_info_map.get(sym) or ui_telemetry.get(sym)
        if row is not None:
            return float(row.get('realized_pnl', 0))
        return 0.0

    ordered_charts = sorted(chart_files, key=get_sort_priority, reverse=True)
    target_charts = ordered_charts if send_all else ordered_charts[:2]

    print(f"[EOD Publisher] Dispatching {len(target_charts)} trade autopsy charts with 3.0s rate-limit pacing...")

    dispatched = 0
    for idx, img_path in enumerate(target_charts):
        fn = Path(img_path).name
        sym = fn.replace("_autopsy.webp", "").replace("_autopsy.png", "")
        tel = ui_telemetry.get(sym)
        row = trade_info_map.get(sym)
        metrics = tel or row

        if metrics is not None:
            pnl_val = float(metrics.get('realized_pnl', 0))
            mfe_val = float(metrics.get('max_mfe', 0))
            mae_val = float(metrics.get('max_mae', 0))
            dd_val = float(metrics.get('max_drawdown', 0))
            pnl_em = "🟢" if pnl_val >= 0 else "🔴"
            disp_sym = metrics.get('symbol', sym)
            dd_part = f" | <b>DD:</b> {fmt_inr(dd_val, plus=False)}" if dd_val > 0 else ""
            caption = (
                f"📊 <b>Trade Autopsy Dual-Deck:</b> <code>{disp_sym}</code> ({date_str})\n"
                f"<b>P&L:</b> {pnl_em} <b>{fmt_inr(pnl_val, plus=True)}</b> | "
                f"<b>MFE:</b> {fmt_inr(mfe_val, plus=True)} | "
                f"<b>MAE:</b> {fmt_inr(mae_val, plus=True)}{dd_part}"
            )
        else:
            caption = f"📊 <b>Trade Autopsy Dual-Deck:</b> <code>{sym}</code> ({date_str})"

        ok = send_telegram_photo(img_path, caption)
        if ok:
            dispatched += 1
            print(f"[EOD Publisher] ({dispatched}/{len(target_charts)}) Dispatched {fn} to Topic #22.")
        else:
            print(f"[EOD Publisher] Failed to send {fn}.")

        # Enforce institutional 3.0s pacing between images to never exceed Telegram 20 msg/min limit
        if idx < len(target_charts) - 1:
            time.sleep(3.0)

    # Build and dispatch daily ZIP archive containing all charts
    zip_path = build_daily_zip(chart_files, date_str)
    if zip_path and os.path.exists(zip_path):
        time.sleep(2.0)
        zip_caption = (
            f"📦 <b>All Trade Autopsies ZIP Archive ({date_str})</b>\n"
            f"<i>Complete offline high-definition package ({len(chart_files)} trade decks).</i>"
        )
        send_telegram_document(zip_path, zip_caption)
        print(f"[EOD Publisher] Dispatched daily ZIP archive to Topic #22.")

    print(f"[EOD Publisher] Completed EOD trade autopsy dispatch for {date_str}.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="EOD Trade Autopsy Telegram Publisher")
    parser.add_argument("--date", type=str, help="Date in YYYY-MM-DD format (default: today)")
    parser.add_argument("--top-only", action="store_true", help="Send only top 2 trades instead of all")
    args = parser.parse_args()

    publish_eod_autopsies(args.date, send_all=not args.top_only)
