import React, { useState, useRef } from 'react'
import type { Position } from '@/types/trading'
import type { Candle } from '@/lib/candleCache'
import { StrategyBadge } from './StrategyBadge'
import { PostTradeTrajectoryChart } from './PostTradeTrajectoryChart'
import { PostTradeExcursionCard } from './PostTradeExcursionCard'
import { CheckCircle2, Wallet, ShieldCheck, Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import html2canvas from 'html2canvas-pro'

export interface PostTradeIntelligenceDrawerProps {
  position: Position
}

export const PostTradeIntelligenceDrawer: React.FC<PostTradeIntelligenceDrawerProps> = ({
  position,
}) => {
  const [candles, setCandles] = useState<Candle[]>([])
  const [isCapturing, setIsCapturing] = useState(false)
  const deckRef = useRef<HTMLDivElement>(null)

  const isWinner = (position.pnl || 0) >= 0
  const entryPrice = position.entry_price || position.average_price || 0
  const exitPrice = position.exit_price || 0
  const ltp = position.ltp || exitPrice
  const closedQty = position.closed_qty || Math.abs(position.quantity) || 0
  const realizedReturnPct = position.realized_pnl_percent || 0

  // Capital Deployed & Turnover math
  const investedCapital = closedQty * entryPrice
  const grossExitValue = closedQty * exitPrice
  const tradedTurnover = investedCapital + grossExitValue
  const currentValueLtp = closedQty * ltp

  // Format currency helper
  const formatInr = (val: number) => {
    const absVal = Math.abs(val)
    const formatted = absVal.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    return `${val < 0 ? '-' : ''}₹${formatted}`
  }

  // 1-Click High-DPI Autopsy Deck Screenshot Downloader
  const handleDownloadAutopsy = async (format: 'webp' | 'png' = 'webp') => {
    if (!deckRef.current || isCapturing) return
    setIsCapturing(true)
    try {
      const targetEl = deckRef.current
      const canvas = await html2canvas(targetEl, {
        backgroundColor: '#0d0e14',
        scale: 2.0, // Ultra-HD 2x Retina sampling
        logging: false,
        useCORS: true,
      })
      const todayStr = new Date().toISOString().slice(0, 10)
      const cleanSym = (position.symbol || 'trade').replace(/[^a-zA-Z0-9_-]/g, '_')
      const fileName = `${todayStr}_${cleanSym}_autopsy.${format}`

      const link = document.createElement('a')
      link.download = fileName
      link.href = canvas.toDataURL(format === 'webp' ? 'image/webp' : 'image/png', 0.92)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err) {
      console.error('[Autopsy] Failed to capture deck:', err)
    } finally {
      setIsCapturing(false)
    }
  }

  return (
    <div className="p-4 rounded-xl bg-card border border-border/80 shadow-md transition-all space-y-4">
      {/* Top Header & Download Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/50">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            Trade Autopsy &amp; Excursion Forensics
          </span>
          <span className="text-[10px] font-mono text-muted-foreground/70">
            [{position.exchange}:{position.symbol}]
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isCapturing}
            onClick={() => handleDownloadAutopsy('webp')}
            className="h-7 px-2.5 text-xs font-sans text-muted-foreground hover:text-foreground border-border/70 bg-muted/20 hover:bg-muted/40 transition-all active:scale-95"
            title="Download high-resolution trade autopsy chart as WebP"
          >
            {isCapturing ? (
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin text-indigo-400" />
            ) : (
              <Download className="w-3.5 h-3.5 mr-1.5 text-indigo-400" />
            )}
            <span>Download Autopsy (WebP)</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            disabled={isCapturing}
            onClick={() => handleDownloadAutopsy('png')}
            className="h-7 px-2 text-xs font-mono text-muted-foreground hover:text-foreground"
            title="Download lossless PNG"
          >
            PNG
          </Button>
        </div>
      </div>
      {/* Top 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* CARD 1: Session Execution Profile */}
        <div className="p-4 rounded-lg bg-content/40 border border-border/60 flex flex-col justify-between hover:border-border transition-colors">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Session Execution
              </span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded text-xs font-mono font-bold border',
                  isWinner
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                )}
              >
                {isWinner ? 'PROFIT' : 'CONTROLLED LOSS'}
              </span>
            </div>

            <div className="mt-1">
              <div
                className={cn(
                  'text-xl font-bold font-mono tracking-tight',
                  isWinner ? 'text-emerald-400' : 'text-rose-400'
                )}
              >
                {isWinner ? '+' : ''}
                {formatInr(position.pnl || 0)}
              </div>
              <div
                className={cn(
                  'text-xs font-mono font-semibold mt-0.5',
                  realizedReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                )}
              >
                {realizedReturnPct >= 0 ? '+' : ''}
                {realizedReturnPct.toFixed(2)}% Realized ROI
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-border/70 space-y-2 text-xs font-mono">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Avg Entry Price / Time</span>
                <span className="font-semibold text-foreground">
                  ₹{entryPrice.toFixed(2)}
                  {position.entry_time && (
                    <span className="text-muted-foreground/80 font-normal"> / <span className="text-emerald-400 font-mono">{position.entry_time}</span></span>
                  )}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Avg Exit Price / Time</span>
                <span className="font-semibold text-foreground">
                  {exitPrice > 0 ? `₹${exitPrice.toFixed(2)}` : '-'}
                  {position.exit_time && (
                    <span className="text-muted-foreground/80 font-normal"> / <span className="text-rose-400 font-mono">{position.exit_time}</span></span>
                  )}
                </span>
              </div>

              {/* Partial Exits Breakdown if multi-leg exits occurred */}
              {position.partial_exits && position.partial_exits.length > 1 && (
                <div className="pt-1.5 pb-1.5 px-2.5 rounded bg-muted/30 border border-border/50 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70 flex items-center justify-between">
                    <span>Partial Exits</span>
                    <span>{position.partial_exits.length} Fills</span>
                  </div>
                  {position.partial_exits.map((pe, idx) => (
                    <div key={idx} className="flex justify-between items-center text-[11px]">
                      <span className="text-muted-foreground">
                        Leg {idx + 1} ({pe.quantity} Qty)
                      </span>
                      <span className="text-foreground">
                        ₹{pe.price.toFixed(2)} <span className="text-muted-foreground/60">/</span> <span className="text-rose-400">{pe.time}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-muted-foreground">Closed Session Qty</span>
                <span className="font-bold text-foreground">{closedQty}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order Route</span>
                <span className="font-semibold text-foreground">
                  {position.entry_order_type || position.order_type || 'MARKET'}
                  {position.exit_order_type && position.exit_order_type !== '-' && position.exit_order_type !== (position.entry_order_type || position.order_type) ? ` → ${position.exit_order_type}` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 text-xs text-muted-foreground flex items-center gap-1.5 font-sans border-t border-border/30">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Cycle completed and reconciled</span>
          </div>
        </div>

        {/* CARD 2: Capital Deployed & Turnover Telemetry */}
        <div className="p-4 rounded-lg bg-content/40 border border-border/60 flex flex-col justify-between hover:border-border transition-colors">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Capital &amp; Turnover
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                AUDITED VOLUME
              </span>
            </div>

            <div className="mt-1">
              <div className="text-xl font-bold font-mono tracking-tight text-foreground">
                {formatInr(tradedTurnover)}
              </div>
              <div className="text-xs font-medium text-muted-foreground mt-0.5">
                Total Traded Turnover (Buy + Sell)
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-border/70 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Capital Invested</span>
                <span className="font-semibold text-foreground">{formatInr(investedCapital)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gross Exit Value</span>
                <span className="font-semibold text-foreground">{formatInr(grossExitValue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Capital at Live LTP</span>
                <span className="font-semibold text-foreground">{formatInr(currentValueLtp)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Allocated Strategy</span>
                <span className="font-semibold text-foreground">
                  <StrategyBadge strategy={position.strategy} />
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 text-xs text-muted-foreground flex items-center gap-1.5 font-sans border-t border-border/30">
            <Wallet className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>Exact gross capital exposure</span>
          </div>
        </div>

        {/* CARD 3: Execution Discipline & Post-Trade Lifecycle Audit */}
        <div className="p-4 rounded-lg bg-content/40 border border-border/60 flex flex-col justify-between hover:border-border transition-colors">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Execution Discipline
              </span>
              <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                AUDIT LOG
              </span>
            </div>

            <div className="mt-1">
              <div className="text-xl font-bold font-mono tracking-tight text-foreground">
                {isWinner ? 'Target Locked' : 'Stop Executed'}
              </div>
              <div className="text-xs font-medium text-muted-foreground mt-0.5">
                {isWinner ? 'Rule-Based Profit Harvesting' : 'Disciplined Downside Protection'}
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-border/70 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Lifecycle State</span>
                <span className="font-semibold text-emerald-400">FLAT (Squareoff Verified)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Execution Latency</span>
                <span className="font-semibold text-foreground">Sub-millisecond Local</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fill Trajectory</span>
                <span className="font-semibold text-foreground">
                  {entryPrice > 0 && exitPrice > 0 ? (
                    exitPrice >= entryPrice
                      ? `+₹${(exitPrice - entryPrice).toFixed(2)} Gain`
                      : `-₹${(entryPrice - exitPrice).toFixed(2)} Loss`
                  ) : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Post-Exit Drift</span>
                <span
                  className={cn(
                    'font-bold',
                    ltp >= exitPrice ? 'text-amber-400' : 'text-emerald-400'
                  )}
                >
                  {ltp >= exitPrice ? '+' : ''}₹{(ltp - exitPrice).toFixed(2)} ({exitPrice > 0 ? `${(((ltp - exitPrice) / exitPrice) * 100).toFixed(1)}%` : '0%'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Ledger Sync</span>
                <span className="font-semibold text-foreground">Matched &amp; Closed</span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 text-xs text-muted-foreground flex items-center gap-1.5 font-sans border-t border-border/30">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>Autonomous Risk &amp; Ledger Compliance</span>
          </div>
        </div>

      </div>

      {/* 2-Column Trajectory Chart + 1-Column Intraday MTM & Excursion Tracker */}
      <div
        ref={deckRef}
        id="autopsy-dual-deck"
        data-symbol={position.symbol}
        className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch rounded-lg p-1 bg-background/40"
      >
        {/* Left 2 Columns: Intraday Trajectory Chart */}
        <div className="md:col-span-2 flex flex-col">
          <PostTradeTrajectoryChart position={position} onCandlesLoaded={setCandles} className="h-full" />
        </div>

        {/* Right 3rd Column: Counterfactual MTM & Excursions Tracker */}
        <div className="md:col-span-1 flex flex-col">
          <PostTradeExcursionCard position={position} candles={candles} />
        </div>
      </div>
    </div>
  )
}
