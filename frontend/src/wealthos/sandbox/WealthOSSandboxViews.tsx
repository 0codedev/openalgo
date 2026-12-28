import { ExternalLink, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { openChart } from '@/utils/chartUrl'
import { getPnLColor } from '@/components/sandbox/pnlTypes'
import { StrategyBadge } from '@/components/trading/StrategyBadge'
import { FIGURE } from '@/components/sandbox/sandboxLook'

export interface WealthOSDailyPnL {
  id?: number
  date: string
  realized_pnl: number
  positions_unrealized: number
  holdings_unrealized: number
  total_unrealized: number
  total_mtm: number
  charges: number
  net_mtm: number
  portfolio_value: number
}

export interface WealthOSPosition {
  symbol: string
  exchange: string
  product: string
  strategy?: string
  quantity: number
  display_qty?: number
  capital_deployed?: number
  average_price: number
  ltp: number
  today_realized_pnl: number
  all_time_realized_pnl: number
  status: string
  updated_at: string
}

export interface WealthOSHolding {
  symbol: string
  exchange: string
  quantity: number
  average_price: number
  ltp: number
  unrealized_pnl: number
  pnl_percent: number
  settlement_date: string
}

export interface WealthOSTrade {
  tradeid: string
  symbol: string
  exchange: string
  action: string
  quantity: number
  price: number
  product: string
  charges: number
  timestamp: string
}

function ChartLinkButton({ symbol, exchange }: { symbol: string; exchange: string }) {
  return (
    <button
      type="button"
      onClick={() => openChart(symbol, exchange)}
      className="hover:text-primary transition-colors inline-flex items-center gap-1.5 text-left font-medium"
      title={`Open ${symbol} chart`}
    >
      <span>{symbol}</span>
      <ExternalLink className="h-3.5 w-3.5 opacity-60" />
    </button>
  )
}

export function WealthOSSandboxDailyView({
  rows,
  money,
  onDelete,
}: {
  rows: WealthOSDailyPnL[] | undefined
  money: (v: number) => string
  onDelete: (id: number, dateStr: string) => void
}) {
  if (!rows || rows.length === 0) return null
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead className="text-right">Realized</TableHead>
            <TableHead className="text-right">Positions MTM</TableHead>
            <TableHead className="text-right">Holdings MTM</TableHead>
            <TableHead className="text-right">Total MTM</TableHead>
            <TableHead className="text-right">Charges</TableHead>
            <TableHead className="text-right">Net MTM</TableHead>
            <TableHead className="text-right">Portfolio Value</TableHead>
            <TableHead className="text-center w-[72px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn(FIGURE, 'text-sm')}>
          {rows.map((day) => (
            <TableRow key={day.id ?? day.date}>
              <TableCell className="font-mono text-xs">{day.date}</TableCell>
              <TableCell className={cn('text-right', getPnLColor(day.realized_pnl))}>
                {money(day.realized_pnl)}
              </TableCell>
              <TableCell className={cn('text-right', getPnLColor(day.positions_unrealized))}>
                {money(day.positions_unrealized)}
              </TableCell>
              <TableCell className={cn('text-right', getPnLColor(day.holdings_unrealized))}>
                {money(day.holdings_unrealized)}
              </TableCell>
              <TableCell className={cn('text-right', getPnLColor(day.total_mtm))}>
                {money(day.total_mtm)}
              </TableCell>
              <TableCell className="text-right text-text-2">{money(day.charges)}</TableCell>
              <TableCell className={cn('text-right font-medium', getPnLColor(day.net_mtm))}>
                {money(day.net_mtm)}
              </TableCell>
              <TableCell className="text-right text-primary">{money(day.portfolio_value)}</TableCell>
              <TableCell className="text-center">
                {day.id !== undefined && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => onDelete(day.id!, day.date)}
                    title={`Delete snapshot ${day.date}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function WealthOSSandboxPositionsView({
  rows,
  money,
}: {
  rows: WealthOSPosition[] | undefined
  money: (v: number) => string
}) {
  if (!rows || rows.length === 0) return null
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Symbol</TableHead>
            <TableHead>Exchange</TableHead>
            <TableHead>Product</TableHead>
            <TableHead>Strategy</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Avg Price</TableHead>
            <TableHead className="text-right">Capital Deployed</TableHead>
            <TableHead className="text-right">LTP</TableHead>
            <TableHead className="text-right">Today's P&amp;L</TableHead>
            <TableHead className="text-right">All-Time P&amp;L</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn(FIGURE, 'text-sm')}>
          {rows.map((pos) => (
            <TableRow key={`${pos.symbol}:${pos.exchange}:${pos.product}`}>
              <TableCell>
                <ChartLinkButton symbol={pos.symbol} exchange={pos.exchange} />
              </TableCell>
              <TableCell>
                <Badge variant="outline">{pos.exchange}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{pos.product}</Badge>
              </TableCell>
              <TableCell>
                <StrategyBadge strategy={pos.strategy} />
              </TableCell>
              <TableCell className="text-right">{pos.display_qty ?? pos.quantity}</TableCell>
              <TableCell className="text-right">{money(pos.average_price)}</TableCell>
              <TableCell className="text-right">{money(pos.capital_deployed ?? 0)}</TableCell>
              <TableCell className="text-right">{money(pos.ltp)}</TableCell>
              <TableCell className={cn('text-right', getPnLColor(pos.today_realized_pnl))}>
                {money(pos.today_realized_pnl)}
              </TableCell>
              <TableCell className={cn('text-right', getPnLColor(pos.all_time_realized_pnl))}>
                {money(pos.all_time_realized_pnl)}
              </TableCell>
              <TableCell className="text-xs text-text-2">{pos.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function WealthOSSandboxHoldingsView({
  rows,
  money,
}: {
  rows: WealthOSHolding[] | undefined
  money: (v: number) => string
}) {
  if (!rows || rows.length === 0) return null
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Symbol</TableHead>
            <TableHead>Exchange</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Avg Price</TableHead>
            <TableHead className="text-right">LTP</TableHead>
            <TableHead className="text-right">Unrealized P&amp;L</TableHead>
            <TableHead className="text-right">P&amp;L %</TableHead>
            <TableHead>Settlement Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn(FIGURE, 'text-sm')}>
          {rows.map((holding) => (
            <TableRow key={`${holding.symbol}:${holding.exchange}`}>
              <TableCell>
                <ChartLinkButton symbol={holding.symbol} exchange={holding.exchange} />
              </TableCell>
              <TableCell>
                <Badge variant="outline">{holding.exchange}</Badge>
              </TableCell>
              <TableCell className="text-right">{holding.quantity}</TableCell>
              <TableCell className="text-right">{money(holding.average_price)}</TableCell>
              <TableCell className="text-right">{money(holding.ltp)}</TableCell>
              <TableCell className={cn('text-right', getPnLColor(holding.unrealized_pnl))}>
                {money(holding.unrealized_pnl)}
              </TableCell>
              <TableCell className={cn('text-right', getPnLColor(holding.pnl_percent))}>
                {money(holding.pnl_percent)}%
              </TableCell>
              <TableCell className="text-text-2 text-xs">{holding.settlement_date}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function WealthOSSandboxTradesView({
  rows,
  money,
}: {
  rows: WealthOSTrade[] | undefined
  money: (v: number) => string
}) {
  if (!rows || rows.length === 0) return null
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Trade ID</TableHead>
            <TableHead>Symbol</TableHead>
            <TableHead>Exchange</TableHead>
            <TableHead>Action</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Price</TableHead>
            <TableHead className="text-right">Charges</TableHead>
            <TableHead>Product</TableHead>
            <TableHead>Timestamp</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={cn(FIGURE, 'text-sm')}>
          {rows.map((trade) => (
            <TableRow key={trade.tradeid}>
              <TableCell className="font-mono text-xs text-text-2">
                {trade.tradeid.slice(0, 12)}...
              </TableCell>
              <TableCell>
                <ChartLinkButton symbol={trade.symbol} exchange={trade.exchange} />
              </TableCell>
              <TableCell>
                <Badge variant="outline">{trade.exchange}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant={trade.action === 'BUY' ? 'default' : 'destructive'}>
                  {trade.action}
                </Badge>
              </TableCell>
              <TableCell className="text-right">{trade.quantity}</TableCell>
              <TableCell className="text-right">{money(trade.price)}</TableCell>
              <TableCell className="text-right">{money(trade.charges)}</TableCell>
              <TableCell>
                <Badge variant="outline">{trade.product}</Badge>
              </TableCell>
              <TableCell className="text-text-2 text-xs">{trade.timestamp}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
