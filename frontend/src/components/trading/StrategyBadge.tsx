import React from 'react'
import { Send, Bot, Clock, UserCheck, ShieldCheck, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export interface StrategyBadgeProps {
  strategy?: string | null
  className?: string
  showIcon?: boolean
}

interface ParsedStrategyItem {
  raw: string
  source: 'telegram' | 'algo' | 'system' | 'manual'
  actionTag?: 'SL' | 'TGT' | 'SL / TGT'
  displayName: string
  shortCode: string
  lotTag?: string
  channelName?: string
  category?: string
  description?: string
  engine?: string
}

function getShortCode(name: string): { code: string; lotTag?: string } {
  let lotTag: string | undefined = undefined

  // Extract lot or quantity annotations like (18 lots) or (2340 qty)
  const lotMatch = name.match(/\((\d+)\s*(?:lots?|L)\)/i) || name.match(/\((\d+)\s*(?:qty|shares?|Q)\)/i)
  if (lotMatch) {
    const num = parseInt(lotMatch[1], 10)
    lotTag = `${num}${name.toLowerCase().includes('lot') ? 'L' : 'Q'}`
  }

  const clean = name.replace(/\s*\([^)]*\)/g, '').trim().toUpperCase()

  if (clean.includes('SOVEREIGN_CASH_CIRCUIT') || clean.includes('SOVEREIGN CASH CIRCUIT') || clean.includes('CASH CIRCUIT')) {
    return { code: 'SCCH', lotTag }
  }
  if (clean.includes('SOVEREIGN_ALPHA') || clean.includes('SOVEREIGN ALPHA')) {
    return { code: 'SOV-ALPHA', lotTag }
  }
  if (clean.includes('TG INDEXSCALP') || clean.includes('TG_INDEXSCALP') || clean.includes('TELEGRAM INDEX') || clean.includes('INDEXSCALP')) {
    return { code: 'TG-SCALP', lotTag }
  }
  if (clean.includes('OVERNIGHT BTST') || clean.includes('OVERNIGHT_BTST') || clean.includes('BTST')) {
    return { code: 'BTST', lotTag }
  }
  if (clean.includes('FNO_SECTORROTATION') || clean.includes('SECTOR ROTATION') || clean.includes('SECTOR_ROT')) {
    return { code: 'SEC-ROT', lotTag }
  }
  if (clean.includes('GOAT_OPTION_SELLER') || clean.includes('GOAT')) {
    return { code: 'GOAT-SELL', lotTag }
  }
  if (clean.includes('AUTO_SQUARE_OFF') || clean.includes('AUTO SQUARE') || clean.includes('EOD_')) {
    return { code: 'AUTO-SQ', lotTag }
  }
  if (clean.includes('AUTOSENTINEL') || clean.includes('QUANT_AUTOSENTINEL')) {
    return { code: 'SENTINEL', lotTag }
  }
  if (clean.includes('UI EXIT') || clean.includes('MANUAL')) {
    return { code: 'MANUAL', lotTag }
  }

  // Generic acronym derivation: Take uppercase first letters or clean snippet
  const words = clean.split(/[\s_]+/).filter(Boolean)
  if (words.length > 1) {
    const acronym = words.map(w => w[0]).join('').slice(0, 5)
    return { code: acronym, lotTag }
  }

  return { code: clean.slice(0, 8), lotTag }
}

function getStrategyMeta(name: string, source: 'telegram' | 'algo' | 'system' | 'manual') {
  const upper = name.toUpperCase()

  if (source === 'telegram') {
    let channelName = 'Telegram Trading Desk'
    let category = 'Intraday Community Signal'
    let description = 'Real-time trading signal parsed and executed from Telegram feed'

    // 1. Dynamic Extraction for any Telegram_<channel_name> pattern
    if (upper.includes('TELEGRAM_')) {
      const rawChannel = name
        .replace(/^(SL_|TGT_|EXIT_)?Telegram_/i, '')
        .replace(/\s*\([^)]*\)/g, '')
        .trim()
      channelName = formatDisplayName(rawChannel) || 'Telegram Channel'
      category = 'Telegram Community Signal'
      description = `Real-time trade signal received from Telegram channel ${channelName}`
    } else if (upper.includes('STOCK_INDEX') || upper.includes('GROUP_NO_2')) {
      channelName = 'Stock Index (Group #2)'
      category = 'Index Momentum Calls'
      description = 'Intraday index directional momentum signals from Stock Index Group'
    } else if (upper.includes('NEXT_MOVE') || upper.includes('PROFESSOR') || upper.includes('NISM')) {
      channelName = 'Next Move By Professor (NISM Certified)'
      category = 'SEBI / NISM Research Analyst'
      description = 'Verified research analyst channel signals and index trade setups'
    } else if (upper.includes('INDEXSCALP') || upper.includes('TG_INDEX') || upper.includes('TG-SCALP') || upper.includes('TG_SCALP')) {
      // Check if subchannel tag exists in the string
      const sub = name.replace(/^(SL_|TGT_|EXIT_)?(TG_IndexScalp|TG_SCALP|INDEXSCALP)_?/i, '').trim()
      if (sub && sub.length > 1) {
        channelName = formatDisplayName(sub)
      } else {
        channelName = 'Telegram Index Scalp (@index-gamma)'
      }
      category = '1m / 5m Momentum Scalp'
      description = 'High-frequency index scalp signals captured from Telegram trading desk'
    } else {
      channelName = formatDisplayName(name.replace(/^(SL_|TGT_|EXIT_)?(TG_|Telegram_)?/i, '')) || 'Telegram Desk'
    }

    return {
      engine: 'Telegram Community Signal',
      channelName,
      category,
      description,
    }
  }

  if (source === 'system') {
    let category = 'Automated Risk Gate'
    let description = 'Automated risk management rule protecting portfolio capital'

    if (upper.includes('AUTO_SQUARE_OFF') || upper.includes('EOD_')) {
      category = 'Mandatory Risk Exit'
      description = 'Enforces zero overnight carry risk by flattening intraday MIS orders before market close'
    } else if (upper.includes('AUTOSENTINEL') || upper.includes('SENTINEL')) {
      category = 'Server-Side Trailing Bracket'
      description = 'Dynamic trailing stop-loss and profit target execution protecting open gains'
    } else if (upper.includes('RESCUE')) {
      category = 'Emergency Volatility Cut'
      description = 'Automated hedge or square-off protecting against unhedged tail-risk exposure'
    }

    return {
      engine: 'Risk Sentinel Guardian',
      channelName: undefined,
      category,
      description,
    }
  }

  if (source === 'manual') {
    return {
      engine: 'Trader Cockpit UI',
      channelName: undefined,
      category: 'Discretionary Action',
      description: 'Manual order placement or emergency square-off initiated directly by the trader',
    }
  }

  // Sovereign Quant Algorithms
  let engine = 'Sovereign Quant Engine'
  let category = 'Systematic Trading Strategy'
  let description = 'Autonomous algorithmic trading strategy running on WealthOS'

  if (upper.includes('CASH_CIRCUIT') || upper.includes('CIRCUIT_HUNTER')) {
    engine = 'Sovereign Cash Engine'
    category = 'Upper Circuit Breakout Hunter'
    description = 'Autonomous breakout model hunting 5% - 20% upper circuit momentum in high-volume cash equities'
  } else if (upper.includes('SOVEREIGN_ALPHA') || upper.includes('SOVEREIGN ALPHA')) {
    engine = 'Sovereign Quant Core'
    category = 'Multi-Factor Trend Following'
    description = 'Core quantitative engine running multi-factor momentum and volatility expansion models'
  } else if (upper.includes('FLATORB') || upper.includes('FLAT_ORB') || upper.includes('ORB')) {
    engine = 'Sovereign Cash Engine'
    category = 'Opening Range Breakout (ORB)'
    description = 'Trades opening range breakouts during the 09:15 - 10:30 volatility surge with ATR expansion gates'
  } else if (upper.includes('SNAPBACK')) {
    engine = 'Sovereign Cash Engine'
    category = 'Statistical Mean Reversion'
    description = 'Mean-reverting scalp capitalizing on intraday exhaustion and orderbook absorption'
  } else if (upper.includes('SECTORROTATION') || upper.includes('SECTOR_ROTATION')) {
    engine = 'Institutional Derivatives Engine'
    category = 'Sector Breadth & Relative Strength'
    description = 'Rotates capital into market-leading F&O sectors with institutional volume momentum'
  } else if (upper.includes('GOAT')) {
    engine = 'Delta-Neutral Volatility Engine'
    category = 'Option Selling & Theta Decay'
    description = 'Non-directional options selling strategy capturing premium decay with dynamic delta hedges'
  } else if (upper.includes('BTST') || upper.includes('OVERNIGHT')) {
    engine = 'Swing Portfolio Desk'
    category = 'Buy Today Sell Tomorrow (BTST)'
    description = 'Captures overnight gap-up momentum in stocks closing near high of day on strong volume'
  } else if (upper.includes('MACRO')) {
    engine = 'Macro Execution Engine'
    category = 'High-Frequency Order Flow'
    description = 'Sub-second execution reacting to macroeconomic releases and orderbook imbalances'
  }

  return {
    engine,
    channelName: undefined,
    category,
    description,
  }
}

function formatDisplayName(name: string): string {
  let cleaned = name
    .replace(/^Telegram_/i, '')
    .replace(/^Cash_Strategy\d*_/i, '')
    .replace(/^FNO_(Headless_)?/i, '')
    .replace(/___/g, ' • ')
    .replace(/__/g, ' ')
    .replace(/group_no_(\d+)/gi, 'Group #$1')
    .replace(/_/g, ' ')
    .trim()

  // Format common acronyms and words
  cleaned = cleaned
    .replace(/\bNism\b/gi, 'NISM')
    .replace(/\bOrb\b/gi, 'ORB')
    .replace(/\bSl\b/gi, 'SL')
    .replace(/\bTgt\b/gi, 'TGT')
    .replace(/\bFno\b/gi, 'F&O')
    .replace(/\bTg\b/gi, 'TG')

  return cleaned || name
}

export function parseStrategy(rawStr: string): ParsedStrategyItem[] {
  if (!rawStr || !rawStr.trim()) return []

  const parts = rawStr.split(',').map((s) => s.trim()).filter(Boolean)

  // Compound check: e.g. SL_Telegram_XYZ and TGT_Telegram_XYZ
  if (parts.length === 2) {
    const hasSl = parts.some((p) => p.startsWith('SL_'))
    const hasTgt = parts.some((p) => p.startsWith('TGT_'))
    const cleanNames = parts.map((p) => p.replace(/^(SL_|TGT_)/, ''))
    if (hasSl && hasTgt && cleanNames[0] === cleanNames[1]) {
      const lowerClean = cleanNames[0].toLowerCase()
      const isTg = lowerClean.includes('telegram') || lowerClean.startsWith('tg_') || lowerClean.includes('indexscalp')
      const { code, lotTag } = getShortCode(cleanNames[0])
      const meta = getStrategyMeta(cleanNames[0], isTg ? 'telegram' : 'algo')
      return [
        {
          raw: rawStr,
          source: isTg ? 'telegram' : 'algo',
          actionTag: 'SL / TGT',
          displayName: formatDisplayName(cleanNames[0]),
          shortCode: code,
          lotTag,
          channelName: meta.channelName,
          category: meta.category,
          description: meta.description,
          engine: meta.engine,
        },
      ]
    }
  }

  return parts.map((part) => {
    let source: 'telegram' | 'algo' | 'system' | 'manual' = 'algo'
    let actionTag: 'SL' | 'TGT' | undefined = undefined

    let inner = part
    if (inner.startsWith('SL_')) {
      actionTag = 'SL'
      inner = inner.substring(3)
    } else if (inner.startsWith('TGT_')) {
      actionTag = 'TGT'
      inner = inner.substring(4)
    } else if (inner.startsWith('EXIT_')) {
      actionTag = 'SL'
      inner = inner.substring(5)
    }

    const lowerInner = inner.toLowerCase()
    if (lowerInner.includes('telegram') || lowerInner.startsWith('tg_') || lowerInner.includes('tg-scalp') || lowerInner.includes('indexscalp')) {
      source = 'telegram'
    } else if (
      inner.includes('AUTO_SQUARE_OFF') ||
      inner.includes('EOD_') ||
      inner.includes('SANDBOX_') ||
      inner.includes('AUTOSENTINEL') ||
      inner.includes('RESCUE')
    ) {
      source = 'system'
    } else if (inner.includes('UI Exit') || inner.includes('Manual')) {
      source = 'manual'
    }

    const { code, lotTag } = getShortCode(inner)
    const meta = getStrategyMeta(inner, source)

    return {
      raw: part,
      source,
      actionTag,
      displayName: formatDisplayName(inner),
      shortCode: code,
      lotTag,
      channelName: meta.channelName,
      category: meta.category,
      description: meta.description,
      engine: meta.engine,
    }
  })
}

export const StrategyBadge: React.FC<StrategyBadgeProps> = ({
  strategy,
  className,
  showIcon = true,
}) => {
  if (!strategy || !strategy.trim() || strategy === '-') {
    return <span className="text-muted-foreground text-xs font-mono">-</span>
  }

  const items = parseStrategy(strategy)
  if (items.length === 0) {
    return <span className="text-muted-foreground text-xs font-mono">-</span>
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {items.map((item, idx) => {
        let badgeStyle =
          'bg-purple-500/10 text-purple-300 border-purple-500/30 hover:bg-purple-500/15'
        let IconComponent = Bot

        if (item.source === 'telegram') {
          badgeStyle =
            'bg-sky-500/10 text-sky-300 border-sky-500/30 hover:bg-sky-500/15'
          IconComponent = Send
        } else if (item.source === 'system') {
          badgeStyle =
            'bg-zinc-500/15 text-zinc-300 border-zinc-500/30 hover:bg-zinc-500/20'
          IconComponent = Clock
        } else if (item.source === 'manual') {
          badgeStyle =
            'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/15'
          IconComponent = UserCheck
        }

        return (
          <Tooltip key={`${item.raw}-${idx}`}>
            <TooltipTrigger asChild>
              <Badge
                variant="outline"
                className={cn(
                  'text-xs font-medium px-2 py-0.5 rounded-md flex items-center gap-1.5 transition-all shadow-xs cursor-pointer select-none max-w-[140px]',
                  badgeStyle
                )}
              >
                {showIcon && (
                  <IconComponent className="h-3 w-3 shrink-0 opacity-80" />
                )}
                {item.actionTag && (
                  <span
                    className={cn(
                      'text-[9px] font-mono px-1 py-0.2 rounded font-bold uppercase tracking-tight shrink-0',
                      item.actionTag === 'SL'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : item.actionTag === 'TGT'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    )}
                  >
                    {item.actionTag}
                  </span>
                )}
                <span className="font-mono font-bold tracking-tight uppercase truncate">
                  {item.shortCode}
                </span>
                {item.lotTag && (
                  <span className="text-[10px] font-mono font-semibold px-1 py-0 bg-background/50 border border-border/60 rounded text-foreground/80 shrink-0">
                    {item.lotTag}
                  </span>
                )}
              </Badge>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              className="text-xs p-3 max-w-xs space-y-2.5 border border-border/80 shadow-2xl bg-popover/95 backdrop-blur-md text-popover-foreground rounded-lg"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-2">
                <div className="flex items-center gap-1.5 font-bold">
                  {item.source === 'telegram' ? (
                    <>
                      <Send className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span className="text-sky-300">Telegram Community Signal</span>
                    </>
                  ) : item.source === 'system' ? (
                    <>
                      <Clock className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span className="text-zinc-300">System Risk Guardian</span>
                    </>
                  ) : item.source === 'manual' ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span className="text-amber-300">Manual Trader Action</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5 text-purple-400 shrink-0" />
                      <span className="text-purple-300">{item.engine || 'Sovereign Algo Engine'}</span>
                    </>
                  )}
                </div>
                <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 border-border/60 bg-muted/40">
                  {item.shortCode}
                </Badge>
              </div>

              {/* Title & Channel / Category Meta */}
              <div className="space-y-1">
                <div className="text-xs font-semibold text-foreground tracking-tight">
                  {item.displayName}
                </div>
                {item.channelName && (
                  <div className="text-[11px] font-mono text-sky-400/95 flex items-center gap-1">
                    <Send className="w-2.5 h-2.5 shrink-0" />
                    <span>Channel: <strong className="text-foreground">{item.channelName}</strong></span>
                  </div>
                )}
                {item.category && (
                  <div className="text-[10px] text-muted-foreground font-mono">
                    Category: <span className="text-foreground/90">{item.category}</span>
                  </div>
                )}
                {item.description && (
                  <div className="text-[10px] text-muted-foreground/80 leading-relaxed font-sans pt-0.5">
                    {item.description}
                  </div>
                )}
              </div>

              {/* Action Leg & Volume Row */}
              {(item.actionTag || item.lotTag) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-border/40 text-[10px] font-mono">
                  {item.actionTag && (
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded font-bold uppercase tracking-tight',
                        item.actionTag === 'SL'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : item.actionTag === 'TGT'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      )}
                    >
                      {item.actionTag === 'SL' ? 'Stop-Loss Leg' : item.actionTag === 'TGT' ? 'Target Leg' : 'SL / TGT Bracket'}
                    </span>
                  )}
                  {item.lotTag && (
                    <span className="px-1.5 py-0.5 rounded bg-muted/40 text-muted-foreground border border-border/50 flex items-center gap-1">
                      <Layers className="w-2.5 h-2.5 text-indigo-400" />
                      <span>Volume: <strong className="text-foreground">{item.lotTag}</strong></span>
                    </span>
                  )}
                </div>
              )}

              {/* Clean Strategy Identifier Footer */}
              <div className="pt-1.5 border-t border-border/40 flex items-center justify-between text-[10px] font-mono text-muted-foreground/70">
                <span>Strategy ID</span>
                <span className="text-[9px] bg-muted/50 px-1.5 py-0.5 rounded border border-border/40 text-muted-foreground max-w-[190px] truncate" title={item.raw}>
                  {item.raw}
                </span>
              </div>
            </TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}
