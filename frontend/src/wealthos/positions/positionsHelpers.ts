import type { Position } from '@/types/trading'

/**
 * WealthOS Seam: Shared helpers and storage keys for Positions Intelligence View,
 * extracted out of upstream Positions.tsx to minimize merge conflicts forever.
 */
export const WEALTHOS_POSITIONS_KEYS = {
  hideClosed: 'openalgo_positions_hide_closed',
  enhancedView: 'openalgo_positions_enhanced_view',
  dismissed: 'openalgo_dismissed_positions',
} as const

export function loadBoolSetting(key: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(key)
    return saved !== null ? saved === 'true' : fallback
  } catch {
    return fallback
  }
}

export function loadDismissedSet(): Set<string> {
  try {
    const saved = localStorage.getItem(WEALTHOS_POSITIONS_KEYS.dismissed)
    return saved ? new Set(JSON.parse(saved)) : new Set()
  } catch {
    return new Set()
  }
}

export function saveDismissedSet(next: Set<string>): void {
  try {
    if (next.size === 0) {
      localStorage.removeItem(WEALTHOS_POSITIONS_KEYS.dismissed)
    } else {
      localStorage.setItem(WEALTHOS_POSITIONS_KEYS.dismissed, JSON.stringify(Array.from(next)))
    }
  } catch {
    // ignore storage quota errors
  }
}

export function calculateWealthOSPnlPercent(position: Position, enhanced: boolean): number {
  if (enhanced && Number(position.quantity) === 0 && position.realized_pnl_percent !== undefined) {
    return Number(position.realized_pnl_percent) || 0
  }
  const avgPrice = Number(position.average_price) || 0
  const qty = Number(position.quantity) || 0
  const pnl = Number(position.pnl) || 0

  if (position.pnlpercent !== undefined && position.pnlpercent !== null && qty !== 0) {
    return Number(position.pnlpercent) || 0
  }
  if (qty !== 0) {
    const investment = Math.abs(qty * avgPrice)
    return investment > 0 ? (pnl / investment) * 100 : 0
  }
  return 0
}

export function formatCompactINR(value: number): string {
  return value >= 100000 ? `${(value / 100000).toFixed(2)}L` : `${(value / 1000).toFixed(1)}k`
}
