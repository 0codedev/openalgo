import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import type { TradingTerminal } from '@/lib/trading/terminal'

/**
 * WealthOS Seam: Hydrates ?symbol=...&exchange=... query parameters directly
 * into the primary chart pane (p0) for 1-click native NSE/BFO option charting.
 */
export function resolveChartExchange(symbol: string, exchangeParam: string | null): string {
  if (exchangeParam) return exchangeParam
  return symbol.includes('SENSEX') ? 'BFO' : 'NFO'
}

export function hydrateTerminalFromUrl(
  terminal: TradingTerminal,
  searchParams?: URLSearchParams
): void {
  const params = searchParams ?? new URLSearchParams(window.location.search)
  const symbolParam = params.get('symbol') || new URLSearchParams(window.location.search).get('symbol')
  if (!symbolParam) return
  const exchangeParam =
    params.get('exchange') || new URLSearchParams(window.location.search).get('exchange')
  void terminal.loadSymbol({
    symbol: symbolParam,
    exchange: resolveChartExchange(symbolParam, exchangeParam),
  })
}

export function useOptionUrlHydration(
  getPrimaryTerminal: () => TradingTerminal | null | undefined
): URLSearchParams {
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const symbolParam = searchParams.get('symbol')
    if (!symbolParam) return
    const terminal = getPrimaryTerminal()
    if (!terminal) return
    const exchangeParam = searchParams.get('exchange')
    void terminal.loadSymbol({
      symbol: symbolParam,
      exchange: resolveChartExchange(symbolParam, exchangeParam),
    })
  }, [searchParams, getPrimaryTerminal])

  return searchParams
}
