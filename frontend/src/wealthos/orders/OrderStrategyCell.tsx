import { Badge } from '@/components/ui/badge'

/**
 * WealthOS Seam: Renders strategy attribution badge inside OrderBook table rows.
 */
export function OrderStrategyCell({ strategy }: { strategy?: string | null }) {
  if (!strategy) {
    return <span className="text-muted-foreground text-xs font-mono">-</span>
  }
  return (
    <Badge
      variant="secondary"
      className="font-mono text-[10px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 max-w-[150px] truncate block"
      title={strategy}
    >
      {strategy}
    </Badge>
  )
}
