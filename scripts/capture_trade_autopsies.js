#!/usr/bin/env node
/**
 * capture_trade_autopsies.js
 * Bulletproof Institutional Trade Autopsy Snapshot Engine (Cloud Bluish Theme & Zero-Crop).
 *
 * Features:
 *  - Pre-capture Master Contract & Symbol Cache Readiness Gate (waits until is_ready & cache_loaded)
 *  - Adaptive multi-attempt HUD button detection (up to 3 cycles with 25s timeouts and auto-reload)
 *  - True DOM Candle Hydration Wait (waits for "Hydrating 1m candles..." spinner to clear & bars/canvas to render)
 *  - Automatic "Retry Fetch" click if transient broker/rate-limit error occurs on a chart
 *  - 2x Retina Ultra-HD (1920x1080 viewport) with subpixel anti-aliasing
 *  - Cloud Analyzer theme (oklch(0.16 0.02 280)) enforced via localStorage & class injection
 *  - WebP Q95 lossless/near-lossless compression (45% smaller than PNG) + PNG fallback
 *  - Per-trade try/catch isolation (single DOM error never aborts remaining trades)
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function getIstDate() {
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    return new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + istOffset);
}

function getPythonWithPil() {
    const candidates = [
        '/home/ubuntu/wealthos/python-bridge/.venv/bin/python',
        '/home/ubuntu/openalgo/.venv/bin/python',
        'python3'
    ];
    for (const p of candidates) {
        if (fs.existsSync(p)) return p;
    }
    return 'python3';
}

async function waitForMasterContractReady(page, maxWaitMs = 150000) {
    const start = Date.now();
    let waited = false;
    console.log('[Trade Autopsy] Checking Upstox Master Contract & Symbol Cache readiness...');

    while (Date.now() - start < maxWaitMs) {
        const status = await page.evaluate(async () => {
            try {
                const [mcRes, cacheRes] = await Promise.all([
                    fetch('/api/master-contract/status', { credentials: 'include' }),
                    fetch('/api/cache/status', { credentials: 'include' })
                ]);
                const mc = mcRes.ok ? await mcRes.json() : null;
                const cache = cacheRes.ok ? await cacheRes.json() : null;
                return { mc, cache };
            } catch (e) {
                return { error: e.message };
            }
        });

        const mcStatus = status?.mc?.status;
        const mcReady = Boolean(status?.mc?.is_ready);
        const cacheLoaded = Boolean(status?.cache?.cache_loaded);
        const cacheValid = Boolean(status?.cache?.cache_valid);
        const totalSymbols = status?.cache?.total_symbols || status?.mc?.total_symbols || 0;

        if (mcStatus === 'success' && mcReady && cacheLoaded && cacheValid && Number(totalSymbols) > 0) {
            console.log(`[Trade Autopsy] Master Contract READY (${totalSymbols} symbols loaded in cache).`);
            return { waited, totalSymbols };
        }

        waited = true;
        const elapsed = ((Date.now() - start) / 1000).toFixed(0);
        console.log(`[Trade Autopsy] Waiting for Master Contract / Cache (${elapsed}s): status=${mcStatus}, is_ready=${mcReady}, cache_loaded=${cacheLoaded}, symbols=${totalSymbols}...`);
        await page.waitForTimeout(2500);
    }

    console.warn('[Trade Autopsy] Master Contract readiness timeout reached; proceeding cautiously.');
    return { waited, totalSymbols: 0 };
}

async function waitForCandlesHydrated(page, tradeLabel) {
    const maxRetries = 2;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        // Wait up to 25s for either "(N bars)" to appear or "Hydrating 1m candles..." spinner to clear
        try {
            await page.waitForFunction(() => {
                const deck = document.querySelector('#autopsy-dual-deck') || document.querySelector('.p-4.rounded-xl.bg-card');
                if (!deck) return false;
                const text = deck.innerText || '';
                const stillHydrating = text.includes('Hydrating 1m candles...');
                if (stillHydrating) return false;
                const hasBars = /\(\d+\s+bars\)/.test(text);
                const hasRetry = text.includes('Retry Fetch');
                const hasNoCandles = text.includes('No 1m intraday candles available');
                return hasBars || hasRetry || hasNoCandles;
            }, { timeout: 25000 });
        } catch (_) {
            console.warn(`[Trade Autopsy] ${tradeLabel} hydration check timed out at 25s (attempt ${attempt + 1}).`);
        }

        const state = await page.evaluate(() => {
            const deck = document.querySelector('#autopsy-dual-deck') || document.querySelector('.p-4.rounded-xl.bg-card');
            if (!deck) return { ok: false, reason: 'missing_deck' };
            const text = deck.innerText || '';
            const barsMatch = text.match(/\((\d+)\s+bars\)/);
            const hasRetry = text.includes('Retry Fetch');
            const canvas = deck.querySelector('canvas');
            const canvasReady = Boolean(canvas && canvas.width > 0 && canvas.height > 0);
            return {
                ok: Boolean(barsMatch && canvasReady && !hasRetry),
                bars: barsMatch ? Number(barsMatch[1]) : 0,
                hasRetry,
                stillHydrating: text.includes('Hydrating 1m candles...'),
                canvasReady
            };
        });

        if (state.ok) {
            // Allow 800ms for canvas markers + SVG MTM curve paint frames to settle
            await page.waitForTimeout(800);
            return state;
        }

        if (state.hasRetry && attempt < maxRetries) {
            console.warn(`[Trade Autopsy] ${tradeLabel} showed Retry Fetch; clicking retry (${attempt + 1}/${maxRetries}) in 4s...`);
            await page.waitForTimeout(4000);
            const retryClicked = await page.evaluate(() => {
                const deck = document.querySelector('#autopsy-dual-deck') || document.querySelector('.p-4.rounded-xl.bg-card');
                if (!deck) return false;
                const buttons = Array.from(deck.querySelectorAll('button'));
                const retryBtn = buttons.find(b => (b.innerText || '').includes('Retry Fetch'));
                if (retryBtn) {
                    retryBtn.click();
                    return true;
                }
                return false;
            });
            if (!retryClicked) break;
        } else {
            // Extra settle wait if still hydrating
            await page.waitForTimeout(1500);
            return state;
        }
    }

    return { ok: false, bars: 0 };
}

async function main() {
    const args = process.argv.slice(2);
    const isForce = args.includes('--force') || args.includes('-f');
    const istNow = getIstDate();
    const dayOfWeek = istNow.getDay();

    const dateArgIndex = args.findIndex(a => a === '--date');
    let dateStr = istNow.toISOString().slice(0, 10);
    if (dateArgIndex !== -1 && args[dateArgIndex + 1]) {
        dateStr = args[dateArgIndex + 1];
    } else {
        const dateEq = args.find(a => a.startsWith('--date='));
        if (dateEq) dateStr = dateEq.split('=')[1];
    }

    if ((dayOfWeek === 0 || dayOfWeek === 6) && !isForce) {
        console.log(`[Trade Autopsy] Weekend detected (${dateStr}). Skipping. Use --force to override.`);
        return;
    }

    const timeStr = istNow.toTimeString().slice(0, 8);
    console.log(`[Trade Autopsy] Starting high-fidelity capture for ${dateStr} at ${timeStr} IST...`);

    const baseDir = fs.existsSync('/home/ubuntu/wealthos')
        ? '/home/ubuntu/wealthos/archives/trades'
        : path.join(__dirname, '..', 'archives', 'trades');
    const outDir = path.join(baseDir, dateStr);
    if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
    }

    const pyBin = getPythonWithPil();

    const browser = await chromium.launch({
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--enable-font-antialiasing',
            '--font-render-hinting=medium'
        ]
    });

    try {
        // High-Resolution 1920x1080 Viewport with 2x Retina sampling
        const context = await browser.newContext({
            viewport: { width: 1920, height: 1080 },
            deviceScaleFactor: 2.0,
            colorScheme: 'dark'
        });

        const page = await context.newPage();

        // Enforce the Cloud Analyzer Bluish Theme before load
        await page.addInitScript(() => {
            try {
                localStorage.setItem('theme-storage', JSON.stringify({
                    state: { mode: 'dark', color: 'zinc', appMode: 'analyzer' },
                    version: 0
                }));
                document.documentElement.classList.add('analyzer');
                document.documentElement.classList.remove('sandbox', 'dark');
            } catch (_) {}
        });

        console.log('[Trade Autopsy] 1. Authenticating session via mock-upstox-login...');
        try {
            await page.goto('http://127.0.0.1:5000/auth/mock-upstox-login', { waitUntil: 'domcontentloaded', timeout: 30000 });
        } catch (e) {
            console.warn('[Trade Autopsy] Auth route warning:', e.message);
        }
        await page.waitForTimeout(1500);

        // Wait for Upstox Master Contract & Symbol Cache to finish any daily rebuild BEFORE opening HUDs
        await waitForMasterContractReady(page, 150000);

        console.log('[Trade Autopsy] 2. Navigating to /positions (1920px wide canvas)...');
        await page.goto('http://127.0.0.1:5000/positions', { waitUntil: 'domcontentloaded', timeout: 30000 });

        // Confirm analyzer theme classes on html
        await page.evaluate(() => {
            document.documentElement.classList.add('analyzer');
            document.documentElement.classList.remove('sandbox', 'dark');
        });

        // Robust adaptive hydration loop: up to 3 attempts with 25-second wait
        let expandButtons = [];
        const maxAttempts = 3;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            console.log(`[Trade Autopsy] Waiting for closed positions table to hydrate (attempt ${attempt}/${maxAttempts})...`);
            try {
                await page.waitForSelector('button[title="Expand post-trade HUD"]', { timeout: 25000 });
                expandButtons = await page.$$('button[title="Expand post-trade HUD"]');
                if (expandButtons.length > 0) {
                    console.log(`[Trade Autopsy] Successfully detected ${expandButtons.length} closed position HUD buttons.`);
                    break;
                }
            } catch (err) {
                console.log(`[Trade Autopsy] Attempt ${attempt} timed out waiting for HUD buttons.`);
            }

            if (attempt < maxAttempts) {
                console.log('[Trade Autopsy] Soft reloading /positions to re-trigger WebSocket/API hydration...');
                await page.waitForTimeout(3000);
                await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
                await page.waitForTimeout(2000);
            }
        }

        if (expandButtons.length === 0) {
            console.log(`[Trade Autopsy] Genuinely 0 closed positions found for ${dateStr} after ${maxAttempts} verification cycles. Exiting cleanly.`);
            await browser.close();
            return;
        }

        let capturedCount = 0;
        const totalPositions = expandButtons.length;
        const telemetryMap = {};

        for (let i = 0; i < totalPositions; i++) {
            try {
                // Re-query buttons to avoid stale DOM references
                const currentButtons = await page.$$('button[title="Expand post-trade HUD"]');
                const btn = currentButtons[i] || expandButtons[i];
                if (!btn) {
                    console.warn(`[Trade Autopsy] Button ${i + 1} not reachable in DOM. Skipping.`);
                    continue;
                }

                await btn.scrollIntoViewIfNeeded();
                await btn.click();
                const label = `(${i + 1}/${totalPositions})`;
                console.log(`[Trade Autopsy] ${label} Expanded position HUD...`);

                // Wait dynamically for the dual-deck container to mount
                try {
                    await page.waitForSelector('#autopsy-dual-deck', { timeout: 15000 });
                } catch (_) {
                    await page.waitForSelector('.p-4.rounded-xl.bg-card', { timeout: 5000 }).catch(() => null);
                }

                // Wait until 1m candles finish hydrating & chart canvas is painted
                const hydrationState = await waitForCandlesHydrated(page, label);

                const deck = await page.$('#autopsy-dual-deck') || await page.$('.p-4.rounded-xl.bg-card');

                if (deck) {
                    // Ensure the entire deck is scrolled cleanly into view without horizontal cutoff
                    await deck.scrollIntoViewIfNeeded();
                    await page.waitForTimeout(300);

                    let symbol = await deck.getAttribute('data-symbol');
                    if (!symbol) {
                        symbol = `trade_${i + 1}`;
                    }
                    const cleanSym = symbol.replace(/[^a-zA-Z0-9_-]/g, '_');

                    // Extract authoritative UI telemetry directly from PostTradeExcursionCard
                    const uiTelemetry = await page.evaluate(() => {
                        const card = document.querySelector('[data-autopsy-excursion="true"]');
                        if (card) {
                            return {
                                realized_pnl: parseFloat(card.getAttribute('data-realized-mtm') || '0'),
                                max_mfe: parseFloat(card.getAttribute('data-max-mfe') || '0'),
                                mfe_time: card.getAttribute('data-mfe-time') || '',
                                max_mae: parseFloat(card.getAttribute('data-min-mae') || '0'),
                                mae_time: card.getAttribute('data-mae-time') || '',
                                max_drawdown: parseFloat(card.getAttribute('data-max-dd') || '0'),
                                left_on_table: parseFloat(card.getAttribute('data-left-on-table') || '0'),
                                counterfactual_pnl: parseFloat(card.getAttribute('data-counterfactual-pnl') || '0'),
                            };
                        }
                        // Text fallback if card data-* attributes are not yet built
                        const deckEl = document.querySelector('#autopsy-dual-deck');
                        const txt = deckEl ? deckEl.innerText : '';
                        const parseNum = (regex) => {
                            const m = txt.match(regex);
                            if (!m) return null;
                            const val = parseFloat(m[1].replace(/,/g, '').replace(/\u20b9/g, '').replace(/\s+/g, ''));
                            return isNaN(val) ? null : val;
                        };
                        return {
                            realized_pnl: parseNum(/Realized MTM[\s\S]{0,30}?([+\-\u20b9\d,.\s]+)/i),
                            max_mfe: parseNum(/Max MTM \(MFE\)[\s\S]{0,30}?([+\-\u20b9\d,.\s]+)/i),
                            max_mae: parseNum(/Min MTM \(MAE\)[\s\S]{0,30}?([+\-\u20b9\d,.\s]+)/i),
                            max_drawdown: parseNum(/Max Drawdown[\s\S]{0,30}?([+\-\u20b9\d,.\s]+)/i),
                        };
                    });

                    if (uiTelemetry && uiTelemetry.realized_pnl !== null && !isNaN(uiTelemetry.realized_pnl)) {
                        telemetryMap[cleanSym] = {
                            symbol,
                            clean_symbol: cleanSym,
                            bars: hydrationState.bars || 0,
                            ...uiTelemetry
                        };
                        telemetryMap[symbol] = telemetryMap[cleanSym];
                    }

                    const pngPath = path.join(outDir, `${cleanSym}_autopsy.png`);
                    const webpPath = path.join(outDir, `${cleanSym}_autopsy.webp`);

                    const imgBuffer = await deck.screenshot();
                    fs.writeFileSync(pngPath, imgBuffer);

                    // Convert to WebP (Quality 95 for maximum crispness)
                    try {
                        execSync(`${pyBin} -c "from PIL import Image; Image.open('${pngPath}').save('${webpPath}', 'WEBP', quality=95, method=6)"`);
                        const webpSize = fs.statSync(webpPath).size;
                        const sizeKb = (webpSize / 1024).toFixed(1);
                        console.log(`[Trade Autopsy] ${label} Saved WebP: ${cleanSym}_autopsy.webp (${sizeKb} KB, ${hydrationState.bars || 0} bars)`);
                    } catch (e) {
                        console.log(`[Trade Autopsy] ${label} Saved PNG: ${cleanSym}_autopsy.png (${(imgBuffer.length / 1024).toFixed(1)} KB, ${hydrationState.bars || 0} bars)`);
                    }

                    capturedCount++;
                } else {
                    console.warn(`[Trade Autopsy] ${label} Dual-deck element not found in DOM.`);
                }

                // Collapse HUD cleanly to keep DOM minimal for next iteration
                const collapseBtn = await page.$('button[title="Collapse post-trade HUD"]');
                if (collapseBtn) {
                    await collapseBtn.click();
                    await page.waitForTimeout(450);
                }
            } catch (tradeErr) {
                console.error(`[Trade Autopsy] Error capturing trade ${i + 1}:`, tradeErr.message);
                try {
                    const collapseBtn = await page.$('button[title="Collapse post-trade HUD"]');
                    if (collapseBtn) await collapseBtn.click();
                } catch (_) {}
            }
        }

        if (Object.keys(telemetryMap).length > 0) {
            const telemetryPath = path.join(outDir, 'telemetry.json');
            fs.writeFileSync(telemetryPath, JSON.stringify(telemetryMap, null, 2));
            console.log(`[Trade Autopsy] Saved verified UI telemetry to ${telemetryPath}`);
        }

        console.log(`[Trade Autopsy] Done: Successfully captured ${capturedCount}/${totalPositions} trade decks for ${dateStr}.`);
    } catch (err) {
        console.error('[Trade Autopsy] Fatal error during headless capture:', err);
    } finally {
        await browser.close();
    }
}

main().catch(console.error);
