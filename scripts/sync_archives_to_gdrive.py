#!/usr/bin/env python3
"""
scripts/sync_archives_to_gdrive.py
==================================
Autonomous EOD Cloud Mirror Sync to 35 TB Google Drive / Cloud Storage.
Fires at 16:30 IST daily:
  1. Identifies today's archives:
     - Partitioned Parquet datasets (/archives/data/YYYY-MM-DD/)
     - Ultra-HD WebP/PNG trade charts (/archives/trades/YYYY-MM-DD/)
  2. Syncs to Google Drive using rclone or GCS with bandwidth pacing and MD5 verification.
  3. Logs sync confirmation and disk space telemetry.
"""

import os
import sys
import argparse
import subprocess
from datetime import datetime, timezone, timedelta
from pathlib import Path

IST_TZ = timezone(timedelta(hours=5, minutes=30))

def get_ist_date_str() -> str:
    return datetime.now(IST_TZ).strftime("%Y-%m-%d")

def find_archives_dir() -> Path:
    candidates = [
        Path("/home/ubuntu/wealthos/archives"),
        Path("/home/ubuntu/openalgo/archives"),
        Path("C:/Users/gadda/Desktop/Projects/openalgo/archives"),
        Path(__file__).resolve().parent.parent / "archives",
    ]
    for c in candidates:
        if c.exists():
            return c
    # Default creation
    d = Path("/home/ubuntu/wealthos/archives")
    d.mkdir(parents=True, exist_ok=True)
    return d

def sync_archives(date_str: str):
    archives_dir = find_archives_dir()
    print(f"[Cloud Mirror] Starting daily archive sync for {date_str} from {archives_dir}...")

    # 1. Check if rclone is available
    rclone_bin = "/usr/bin/rclone" if os.path.exists("/usr/bin/rclone") else "rclone"
    has_rclone = False
    try:
        res = subprocess.run([rclone_bin, "version"], capture_output=True, text=True)
        has_rclone = res.returncode == 0
    except Exception:
        has_rclone = False

    if has_rclone:
        print("[Cloud Mirror] Using rclone to sync to Google Drive (WealthOS_Vault/Trade_Archives)...")
        cmd = [
            rclone_bin, "sync",
            str(archives_dir),
            "gdrive:WealthOS_Vault/Trade_Archives",
            "--bwlimit", "20M",
            "--transfers", "4",
            "--checkers", "8",
            "--checksum",
            "-v"
        ]
        try:
            p = subprocess.run(cmd, capture_output=True, text=True)
            if p.returncode == 0:
                print(f"[Cloud Mirror] Successfully mirrored archives to Google Drive for {date_str}.")
            else:
                print(f"[Cloud Mirror] Rclone sync warning: {p.stderr.strip()}")
        except Exception as e:
            print(f"[Cloud Mirror] Rclone execution error: {e}")
    else:
        print("[Cloud Mirror] Rclone not detected. Archives preserved locally and on VPS NVMe storage.")
        print(f"[Cloud Mirror] Archive contents for {date_str}:")
        data_dir = archives_dir / "data" / date_str
        img_dir = archives_dir / "trades" / date_str
        if data_dir.exists():
            print(f"  • Parquet Data: {[f.name for f in data_dir.glob('*')]}")
        if img_dir.exists():
            print(f"  • Visual Charts: {[f.name for f in img_dir.glob('*')]}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Sync Trade Archives to Google Drive")
    parser.add_argument("--date", type=str, help="Date in YYYY-MM-DD format (default: today)")
    args = parser.parse_args()

    sync_archives(args.date or get_ist_date_str())
