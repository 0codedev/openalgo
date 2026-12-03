#!/usr/bin/env bash
# ==============================================================================
# WealthOS EOD Trade Autopsy & Archival Master Pipeline
# Fired Mon-Fri at 15:35 IST (10:05 UTC)
# ==============================================================================
set -e

DATE_STR=$(TZ=Asia/Kolkata date +%Y-%m-%d)
TIME_STR=$(TZ=Asia/Kolkata date +%H:%M:%S)
echo "=============================================================================="
echo "[EOD Pipeline] Starting Trade Autopsy Pipeline for $DATE_STR at $TIME_STR IST"
echo "=============================================================================="

# Step 1: Harvest and calculate excursion metrics into DuckDB & Parquet
echo "[EOD Pipeline] Step 1/4: Harvesting closed trades and generating Parquet..."
/home/ubuntu/wealthos/python-bridge/.venv/bin/python /home/ubuntu/wealthos/python-bridge/services/trade_autopsy_service.py >> /home/ubuntu/wealthos/logs/autopsy_harvest.log 2>&1 || echo "[EOD Pipeline] Step 1 non-fatal error"

# Step 2: Headless Playwright capture of Ultra-HD dual-deck images (50s background engine)
echo "[EOD Pipeline] Step 2/4: Capturing Ultra-HD 2x Retina trade decks..."
node /home/ubuntu/openalgo/scripts/capture_trade_autopsies.js >> /home/ubuntu/openalgo/logs/autopsy_capture.log 2>&1 || echo "[EOD Pipeline] Step 2 non-fatal error"

# Step 3: Telegram Topic #22 Scorecard, All Trade Charts (with rate limits) & ZIP Dispatcher
echo "[EOD Pipeline] Step 3/4: Dispatching executive scorecard & charts to Telegram Topic #22..."
/home/ubuntu/wealthos/python-bridge/.venv/bin/python /home/ubuntu/openalgo/scripts/eod_autopsy_publisher.py >> /home/ubuntu/openalgo/logs/autopsy_telegram.log 2>&1 || echo "[EOD Pipeline] Step 3 non-fatal error"

# Step 4: Mirror archives to cloud storage
echo "[EOD Pipeline] Step 4/4: Mirroring archives to cloud vault..."
/home/ubuntu/wealthos/python-bridge/.venv/bin/python /home/ubuntu/openalgo/scripts/sync_archives_to_gdrive.py >> /home/ubuntu/wealthos/logs/autopsy_gdrive.log 2>&1 || echo "[EOD Pipeline] Step 4 non-fatal error"

echo "[EOD Pipeline] Finished Trade Autopsy Pipeline for $DATE_STR at $(TZ=Asia/Kolkata date +%H:%M:%S) IST."
echo "=============================================================================="
