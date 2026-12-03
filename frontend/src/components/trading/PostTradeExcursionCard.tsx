import React, { useMemo, useState, useEffect } from 'react'
import type { Position } from '@/types/trading'
import { candleCache, getCandleCacheKey, type Candle } from '@/lib/candleCache'
import { scalpingApi } from '@/api/scalping'
import { Badge } from '@/components/ui/badge'
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PostTradeExcursionCardProps {
  position: Position
  candles?: Candle[]
}

const formatInr = (val: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val)
}

export const PostTradeExcursionCard: React.FC<PostTradeExcursionCardProps> = ({
  position,
  candles: passedCandles,
}) => {
  const entryPrice = position.entry_price || position.average_price || 0
  const exitPrice = position.exit_price || 0
  const ltp = position.ltp || exitPrice
  const closedQty = position.closed_qty || Math.abs(position.quantity) || 1
  const realizedPnl = position.pnl || position.today_realized_pnl || 0
  const realizedReturnPct = position.realized_pnl_percent || position.pnlpercent || 0
  const leftOnTable = position.left_on_table || 0
  const counterfactualPnl = position.counterfactual_pnl || 0
  const isLeftOnTable = leftOnTable > 0
  const isCapitalPreserved = leftOnTable < 0
  const isWinner = realizedPnl >= 0

  const cacheKey = getCandleCacheKey(position.exchange, position.symbol, '1m')
  const [internalCandles, setInternalCandles] = useState<Candle[]>([])

  // Self-hydrate 1m candles if parent hasn't passed them yet
  useEffect(() => {
    if (passedCandles && passedCandles.length > 0) {
      setInternalCandles(passedCandles)
      return
    }

    const checkCache = () => {
      const cached = candleCache.get(cacheKey)
      if (cached && cached.length > 0) {
        setInternalCandles(cached)
        return true
      }
      return false
    }

    if (checkCache()) return

    // Poll memory cache for 3s while chart is fetching
    let attempts = 0
    const timer = setInterval(() => {
      attempts++
      if (checkCache() || attempts > 15) {
        clearInterval(timer)
        if (attempts > 15 && (!internalCandles || internalCandles.length === 0)) {
          if (position.symbol && position.exchange) {
            scalpingApi.getHistory(position.symbol, position.exchange, '1m').then(resp => {
              if (resp && resp.status === 'success' && Array.isArray(resp.candles) && resp.candles.length > 0) {
                setInternalCandles(resp.candles)
              }
            }).catch(() => {})
          }
        }
      }
    }, 200)

    return () => clearInterval(timer)
  }, [passedCandles, cacheKey, position.symbol, position.exchange])

  const activeCandles = (passedCandles && passedCandles.length > 0) ? passedCandles : internalCandles

  // Compute minute-by-minute MTM and Drawdown series from real 1m candles
  const {
    mtmPoints,
    maxMtm,
    minMtm,
    maxDrawdown,
    peakTime,
    troughTime,
    entryIdx,
    exitIdx,
  } = useMemo(() => {
    if (activeCandles.length > 0 && entryPrice > 0) {
      const isShort = position.quantity < 0 || position.entry_order_type === 'SELL'

      // Robust time matching for entry & exit
      const getNearestIndex = (targetTs?: number | null, timeStr?: string | null): number => {
        if (!activeCandles.length) return -1
        if (timeStr && timeStr.includes(':')) {
          const parts = timeStr.trim().split(':').map(p => parseInt(p, 10))
          if (!isNaN(parts[0]) && !isNaN(parts[1])) {
            const targetSecondsInDay = parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0)
            let nearestIdx = 0
            let minDiff = Infinity
            for (let i = 0; i < activeCandles.length; i++) {
              const d = new Date(activeCandles[i].time * 1000)
              const candleSecsInDay = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds()
              const diff = Math.abs(candleSecsInDay - targetSecondsInDay)
              if (diff < minDiff) {
                minDiff = diff
                nearestIdx = i
              }
            }
            return nearestIdx
          }
        }
        if (targetTs) {
          const offsetCompensatedTs = (activeCandles.length > 0 && targetTs < activeCandles[0].time - 7200)
            ? targetTs + 19800
            : targetTs
          let nearestIdx = 0
          let minDiff = Math.abs(activeCandles[0].time - offsetCompensatedTs)
          for (let i = 1; i < activeCandles.length; i++) {
            const diff = Math.abs(activeCandles[i].time - offsetCompensatedTs)
            if (diff < minDiff) {
              minDiff = diff
              nearestIdx = i
            }
          }
          return nearestIdx
        }
        return -1
      }

      const eIdx = Math.max(0, getNearestIndex(position.entry_timestamp, position.entry_time))
      const rawXIdx = getNearestIndex(position.exit_timestamp, position.exit_time)
      const xIdx = rawXIdx >= 0 ? rawXIdx : activeCandles.length - 1

      let maxVal = -Infinity
      let minVal = Infinity
      let peakT = ''
      let troughT = ''
      let runningPeak = 0
      let maxDd = 0

      const points = activeCandles.map((c, idx) => {
        const timeDate = new Date(c.time * 1000)
        const timeStr = `${String(timeDate.getUTCHours()).padStart(2, '0')}:${String(timeDate.getUTCMinutes()).padStart(2, '0')}`

        let pnl = 0
        if (idx < eIdx) {
          // Pre-entry: not yet in position
          pnl = 0
        } else {
          // In trade or post-exit counterfactual trajectory
          pnl = isShort
            ? (entryPrice - c.close) * closedQty
            : (c.close - entryPrice) * closedQty
        }

        if (idx >= eIdx) {
          if (pnl > maxVal) {
            maxVal = pnl
            peakT = timeStr
          }
          if (pnl < minVal) {
            minVal = pnl
            troughT = timeStr
          }
          if (pnl > runningPeak) {
            runningPeak = pnl
          }
        }

        const dd = idx >= eIdx ? pnl - runningPeak : 0 // <= 0
        if (Math.abs(dd) > maxDd) {
          maxDd = Math.abs(dd)
        }

        return {
          time: timeStr,
          timestamp: c.time,
          pnl,
          drawdown: dd,
          close: c.close,
          isPreEntry: idx < eIdx,
          isPostExit: idx > xIdx,
        }
      })

      return {
        mtmPoints: points,
        maxMtm: maxVal === -Infinity ? realizedPnl : maxVal,
        minMtm: minVal === Infinity ? Math.min(0, realizedPnl) : minVal,
        maxDrawdown: maxDd,
        peakTime: peakT || position.exit_time || '',
        troughTime: troughT || position.entry_time || '',
        entryIdx: eIdx,
        exitIdx: xIdx,
      }
    }

    // Default fallback while candles are hydrating
    const defaultPoints = [
      { time: '09:15', timestamp: 0, pnl: 0, drawdown: 0, close: entryPrice, isPreEntry: true, isPostExit: false },
      { time: position.entry_time || '09:20', timestamp: 1, pnl: 0, drawdown: 0, close: entryPrice, isPreEntry: false, isPostExit: false },
      { time: position.exit_time || '10:25', timestamp: 2, pnl: realizedPnl, drawdown: realizedPnl < 0 ? realizedPnl : 0, close: exitPrice, isPreEntry: false, isPostExit: false },
      { time: '15:30', timestamp: 3, pnl: counterfactualPnl, drawdown: counterfactualPnl < 0 ? counterfactualPnl : 0, close: ltp, isPreEntry: false, isPostExit: true },
    ]
    return {
      mtmPoints: defaultPoints,
      maxMtm: Math.max(0, realizedPnl, counterfactualPnl),
      minMtm: Math.min(0, realizedPnl, counterfactualPnl),
      maxDrawdown: Math.max(0, -realizedPnl, -counterfactualPnl),
      peakTime: position.exit_time || '',
      troughTime: position.entry_time || '',
      entryIdx: 1,
      exitIdx: 2,
    }
  }, [activeCandles, entryPrice, exitPrice, ltp, closedQty, realizedPnl, counterfactualPnl, position.entry_timestamp, position.exit_timestamp, position.entry_time, position.exit_time, position.quantity, position.entry_order_type])

  // Dual Pane SVG Canvas Geometry Matching Image 2
  const svgWidth = 370
  const svgHeight = 145
  const mtmTop = 8
  const mtmHeight = 72
  const ddTop = 96
  const ddHeight = 34
  const padX = 10
  const rightScaleW = 52
  const innerW = svgWidth - padX - rightScaleW

  const {
    mtmPathD,
    mtmAreaD,
    mtmZeroY,
    mtmPeakY,
    lastMtmY,
    lastMtmVal,
    ddPathD,
    ddAreaD,
    ddZeroY,
    ddFloorY,
    entryX,
    exitX,
  } = useMemo(() => {
    if (!mtmPoints || mtmPoints.length < 2) {
      return {
        mtmPathD: '',
        mtmAreaD: '',
        mtmZeroY: mtmTop + mtmHeight / 2,
        mtmPeakY: mtmTop,
        lastMtmY: mtmTop + mtmHeight / 2,
        lastMtmVal: 0,
        ddPathD: '',
        ddAreaD: '',
        ddZeroY: ddTop,
        ddFloorY: ddTop + ddHeight,
        entryX: padX,
        exitX: padX + innerW,
      }
    }

    const n = mtmPoints.length
    const getX = (idx: number) => padX + (idx / (n - 1)) * innerW

    // Pane 1: MTM Scaling
    const maxP = Math.max(maxMtm, 50)
    const minP = Math.min(minMtm, -50)
    const mtmRange = maxP - minP || 1
    const getMtmY = (v: number) => mtmTop + mtmHeight - ((v - minP) / mtmRange) * mtmHeight

    const mtmZero = getMtmY(0)
    const mtmPeak = getMtmY(maxMtm)
    const lastPnl = mtmPoints[n - 1].pnl
    const lastY = getMtmY(lastPnl)

    let mtmPath = `M ${getX(0)} ${getMtmY(mtmPoints[0].pnl)}`
    for (let i = 1; i < n; i++) {
      mtmPath += ` L ${getX(i)} ${getMtmY(mtmPoints[i].pnl)}`
    }

    const mtmArea = `${mtmPath} L ${getX(n - 1)} ${mtmZero} L ${getX(0)} ${mtmZero} Z`

    // Pane 2: Drawdown Scaling (0 to -maxDrawdown)
    const ddFloorVal = -Math.max(maxDrawdown, 50)
    const getDdY = (v: number) => ddTop + (Math.abs(v) / Math.abs(ddFloorVal)) * ddHeight

    const ddZero = ddTop
    const ddFloor = getDdY(-maxDrawdown)
    let ddPath = `M ${getX(0)} ${getDdY(mtmPoints[0].drawdown)}`
    for (let i = 1; i < n; i++) {
      ddPath += ` L ${getX(i)} ${getDdY(mtmPoints[i].drawdown)}`
    }
    const ddArea = `${ddPath} L ${getX(n - 1)} ${ddZero} L ${getX(0)} ${ddZero} Z`

    const eX = getX(Math.max(0, Math.min(entryIdx, n - 1)))
    const xX = getX(Math.max(0, Math.min(exitIdx, n - 1)))

    return {
      mtmPathD: mtmPath,
      mtmAreaD: mtmArea,
      mtmZeroY: mtmZero,
      mtmPeakY: mtmPeak,
      lastMtmY: lastY,
      lastMtmVal: lastPnl,
      ddPathD: ddPath,
      ddAreaD: ddArea,
      ddZeroY: ddZero,
      ddFloorY: ddFloor,
      entryX: eX,
      exitX: xX,
    }
  }, [mtmPoints, maxMtm, minMtm, maxDrawdown, entryIdx, exitIdx, innerW, mtmHeight, ddHeight])

  return (
    <div
      data-autopsy-excursion="true"
      data-symbol={position.symbol}
      data-realized-mtm={Number(realizedPnl || 0).toFixed(2)}
      data-max-mfe={Number(maxMtm || 0).toFixed(2)}
      data-mfe-time={peakTime || ''}
      data-min-mae={Number(minMtm || 0).toFixed(2)}
      data-mae-time={troughTime || ''}
      data-max-dd={Number(maxDrawdown || 0).toFixed(2)}
      data-left-on-table={Number(leftOnTable || 0).toFixed(2)}
      data-counterfactual-pnl={Number(counterfactualPnl || 0).toFixed(2)}
      className="p-4 rounded-lg bg-content/40 border border-border/60 flex flex-col justify-between hover:border-border transition-colors h-full"
    >
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-2 pb-1 border-b border-border/40">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Intraday MTM &amp; Drawdown
            </span>
            {activeCandles.length > 0 && (
              <span className="text-[10px] font-mono text-muted-foreground/70">
                ({activeCandles.length} 1m bars)
              </span>
            )}
          </div>
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] font-mono font-bold px-1.5 py-0 border',
              isLeftOnTable
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                : isCapitalPreserved
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-muted text-muted-foreground border-border'
            )}
          >
            {isLeftOnTable
              ? 'LEFTOVER RUN'
              : isCapitalPreserved
                ? 'CAPITAL PRESERVED'
                : 'PEAK LOCKED'}
          </Badge>
        </div>

        {/* 4 Compact Metric Tiles Matching Daily PnL Tracker */}
        <div className="grid grid-cols-2 gap-2 my-2">
          <div className="p-2 rounded bg-muted/30 border border-border/50">
            <div className="text-[10px] font-medium text-muted-foreground flex items-center justify-between">
              <span>Realized MTM</span>
              {realizedPnl >= 0 ? (
                <ArrowUpRight className="w-3 h-3 text-emerald-400" />
              ) : (
                <ArrowDownRight className="w-3 h-3 text-rose-400" />
              )}
            </div>
            <div className={cn('text-sm font-bold font-mono tracking-tight mt-0.5', realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
              {realizedPnl >= 0 ? '+' : ''}{formatInr(realizedPnl)}
            </div>
            <div className="text-[9px] font-mono text-muted-foreground/70">
              {realizedReturnPct >= 0 ? '+' : ''}{realizedReturnPct.toFixed(2)}% ROI
            </div>
          </div>

          <div className="p-2 rounded bg-muted/30 border border-border/50">
            <div className="text-[10px] font-medium text-muted-foreground flex items-center justify-between">
              <span>Max MTM (MFE)</span>
              <TrendingUp className="w-3 h-3 text-emerald-400" />
            </div>
            <div className="text-sm font-bold font-mono tracking-tight text-emerald-400 mt-0.5">
              +{formatInr(Math.max(0, maxMtm))}
            </div>
            <div className="text-[9px] font-mono text-muted-foreground/70 truncate">
              {peakTime ? `at ${peakTime}` : 'Session Peak'}
            </div>
          </div>

          <div className="p-2 rounded bg-muted/30 border border-border/50">
            <div className="text-[10px] font-medium text-muted-foreground flex items-center justify-between">
              <span>Min MTM (MAE)</span>
              <TrendingDown className="w-3 h-3 text-rose-400" />
            </div>
            <div className={cn('text-sm font-bold font-mono tracking-tight mt-0.5', minMtm < 0 ? 'text-rose-400' : 'text-muted-foreground')}>
              {formatInr(minMtm)}
            </div>
            <div className="text-[9px] font-mono text-muted-foreground/70 truncate">
              {troughTime ? `at ${troughTime}` : 'Adverse Trough'}
            </div>
          </div>

          <div className="p-2 rounded bg-muted/30 border border-border/50">
            <div className="text-[10px] font-medium text-muted-foreground flex items-center justify-between">
              <span>Max Drawdown</span>
              <span className="text-[8px] font-mono text-amber-400 font-bold px-1 rounded bg-amber-500/10 border border-amber-500/20">
                PEAK-TROUGH
              </span>
            </div>
            <div className="text-sm font-bold font-mono tracking-tight text-amber-400 mt-0.5">
              {formatInr(maxDrawdown)}
            </div>
            <div className="text-[9px] font-mono text-muted-foreground/70">
              Excursion Spread
            </div>
          </div>
        </div>

        {/* Dual-Pane High-Fidelity Intraday PnL & Drawdown Curve (Real 1m Data) */}
        <div className="relative w-full rounded bg-muted/20 border border-border/40 p-2 my-2">
          {/* Chart Subtitle & Swatches Matching Image 2 */}
          <div className="flex items-center justify-between text-[10px] font-mono mb-1.5 px-0.5">
            <span className="font-semibold text-foreground tracking-tight">
              Intraday PnL Curve
            </span>
            <div className="flex items-center gap-2.5 text-[9px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="inline-flex h-2.5 w-2.5 overflow-hidden rounded-full shrink-0">
                  <span className="h-full w-1/2 bg-emerald-400" />
                  <span className="h-full w-1/2 bg-rose-500" />
                </span>
                MTM PnL
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                Drawdown
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-[135px] overflow-visible">
            <defs>
              <linearGradient id="mtmGreen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="mtmRed" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.30" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="ddAmber" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.32" />
              </linearGradient>
            </defs>

            {/* PANE 1: MTM PnL Curve */}
            {/* Zero Break-Even Line */}
            <line
              x1={padX}
              y1={mtmZeroY}
              x2={padX + innerW}
              y2={mtmZeroY}
              stroke="rgba(255, 255, 255, 0.18)"
              strokeDasharray="2 2"
              strokeWidth="1"
            />
            <text
              x={padX + innerW + 4}
              y={mtmZeroY + 3}
              fontSize="7.5"
              fontFamily="monospace"
              fill="rgba(255, 255, 255, 0.45)"
              textAnchor="start"
            >
              ₹0.00
            </text>

            {/* Peak MTM Level */}
            {maxMtm > 50 && (
              <>
                <line
                  x1={padX}
                  y1={mtmPeakY}
                  x2={padX + innerW}
                  y2={mtmPeakY}
                  stroke="rgba(16, 185, 129, 0.25)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padX + innerW + 4}
                  y={mtmPeakY + 3}
                  fontSize="7"
                  fontFamily="monospace"
                  fill="#10b981"
                  textAnchor="start"
                >
                  +{formatInr(maxMtm)}
                </text>
              </>
            )}

            {/* MTM Area Shading */}
            {mtmAreaD && (
              <path
                d={mtmAreaD}
                fill={lastMtmVal >= 0 ? 'url(#mtmGreen)' : 'url(#mtmRed)'}
              />
            )}

            {/* MTM Line Stroke (Connecting All Authentic 1m Points) */}
            {mtmPathD && (
              <path
                d={mtmPathD}
                fill="none"
                stroke={lastMtmVal >= 0 ? '#10b981' : '#ef4444'}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Current MTM End Pill Tag */}
            {mtmPoints.length > 0 && (
              <g transform={`translate(${padX + innerW + 2}, ${Math.max(mtmTop, Math.min(mtmTop + mtmHeight - 10, lastMtmY - 5))})`}>
                <rect
                  width="44"
                  height="11"
                  rx="2"
                  fill={lastMtmVal >= 0 ? '#10b981' : '#ef4444'}
                />
                <text
                  x="22"
                  y="8"
                  fontSize="6.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                  fill="#ffffff"
                  textAnchor="middle"
                >
                  {lastMtmVal >= 0 ? '+' : ''}{Math.round(lastMtmVal)}
                </text>
              </g>
            )}

            {/* Entry & Exit Vertical Indicator Guides */}
            {entryIdx > 0 && (
              <line
                x1={entryX}
                y1={mtmTop}
                x2={entryX}
                y2={mtmTop + mtmHeight}
                stroke="#10b981"
                strokeDasharray="2 2"
                strokeWidth="1"
                opacity="0.6"
              />
            )}
            {exitIdx > 0 && (
              <line
                x1={exitX}
                y1={mtmTop}
                x2={exitX}
                y2={mtmTop + mtmHeight}
                stroke="#ef4444"
                strokeDasharray="2 2"
                strokeWidth="1"
                opacity="0.6"
              />
            )}

            {/* Pane Divider */}
            <line
              x1={padX}
              y1={ddZeroY}
              x2={padX + innerW}
              y2={ddZeroY}
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth="1"
            />
            <text
              x={padX + innerW + 4}
              y={ddZeroY + 3}
              fontSize="7"
              fontFamily="monospace"
              fill="rgba(255, 255, 255, 0.4)"
              textAnchor="start"
            >
              0.00
            </text>

            {/* PANE 2: Drawdown Band (Yellow/Amber Area Matching Image 2) */}
            {ddAreaD && (
              <path
                d={ddAreaD}
                fill="url(#ddAmber)"
              />
            )}
            {ddPathD && (
              <path
                d={ddPathD}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Max Drawdown Level Line & Tag */}
            {maxDrawdown > 50 && (
              <>
                <line
                  x1={padX}
                  y1={ddFloorY}
                  x2={padX + innerW}
                  y2={ddFloorY}
                  stroke="rgba(245, 158, 11, 0.3)"
                  strokeDasharray="2 2"
                  strokeWidth="1"
                />
                <g transform={`translate(${padX + innerW + 2}, ${Math.max(ddTop, Math.min(ddTop + ddHeight - 10, ddFloorY - 5))})`}>
                  <rect
                    width="44"
                    height="10"
                    rx="2"
                    fill="#f59e0b"
                  />
                  <text
                    x="22"
                    y="7.5"
                    fontSize="6"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill="#000000"
                    textAnchor="middle"
                  >
                    -{Math.round(maxDrawdown)}
                  </text>
                </g>
              </>
            )}

            {/* Bottom X-Axis Time Marks (Matching Intraday Session) */}
            {mtmPoints.length > 0 && (
              <>
                <text
                  x={padX}
                  y={svgHeight - 1}
                  fontSize="7.5"
                  fontFamily="monospace"
                  fill="rgba(255, 255, 255, 0.45)"
                  textAnchor="start"
                >
                  {mtmPoints[0].time}
                </text>
                <text
                  x={padX + innerW * 0.33}
                  y={svgHeight - 1}
                  fontSize="7.5"
                  fontFamily="monospace"
                  fill="rgba(255, 255, 255, 0.45)"
                  textAnchor="middle"
                >
                  {mtmPoints[Math.floor(mtmPoints.length * 0.33)]?.time || '11:00'}
                </text>
                <text
                  x={padX + innerW * 0.66}
                  y={svgHeight - 1}
                  fontSize="7.5"
                  fontFamily="monospace"
                  fill="rgba(255, 255, 255, 0.45)"
                  textAnchor="middle"
                >
                  {mtmPoints[Math.floor(mtmPoints.length * 0.66)]?.time || '13:30'}
                </text>
                <text
                  x={padX + innerW}
                  y={svgHeight - 1}
                  fontSize="7.5"
                  fontFamily="monospace"
                  fill="rgba(255, 255, 255, 0.45)"
                  textAnchor="end"
                >
                  {mtmPoints[mtmPoints.length - 1].time}
                </text>
              </>
            )}
          </svg>
        </div>

        {/* Reconciled Telemetry & Counterfactual Drift */}
        <div className="mt-2 pt-2 border-t border-border/70 space-y-1.5 text-xs font-mono">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Exit vs Live LTP</span>
            <span className="font-semibold text-foreground">
              ₹{exitPrice.toFixed(2)} → ₹{ltp.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Price Drift / Share</span>
            <span className={cn('font-bold', isLeftOnTable ? 'text-amber-400' : 'text-emerald-400')}>
              {ltp >= exitPrice ? '+' : ''}₹{(ltp - exitPrice).toFixed(2)} ({exitPrice > 0 ? `${(((ltp - exitPrice) / exitPrice) * 100).toFixed(1)}%` : '0%'})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">P&amp;L If Still Held</span>
            <span className={cn('font-bold', counterfactualPnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
              {counterfactualPnl >= 0 ? '+' : ''}{formatInr(counterfactualPnl)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Execution Verdict</span>
            <span className="font-semibold text-foreground font-sans text-right truncate max-w-[150px]">
              {isWinner ? 'Profit Objective Locked' : 'Capital Preserved on Cut'}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 pt-2 text-xs text-muted-foreground flex items-center justify-between font-sans border-t border-border/30">
        <span className="flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Real-time benchmark tracking</span>
        </span>
        <span className="text-[10px] font-mono text-muted-foreground/70">
          Continuous MTM
        </span>
      </div>
    </div>
  )
}
