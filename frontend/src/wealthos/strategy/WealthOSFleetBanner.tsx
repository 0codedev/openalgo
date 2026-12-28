import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * WealthOS Seam: External autonomous fleet banner shown on the Strategy List page.
 */
export function WealthOSFleetBanner() {
  return (
    <Card className="border-indigo-500/30 bg-indigo-500/5">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">WealthOS Autonomous Fleet (External Daemons)</CardTitle>
          <CardDescription>
            Sovereign Alpha, F&amp;O Sector Rotation, Cash Circuit, GOAT Option Selling, and
            Telegram Index Scalp run externally via Python/Node daemons and dispatch orders directly
            into OpenAlgo.
          </CardDescription>
        </div>
        <Button
          variant="secondary"
          onClick={() =>
            window.open(
              'https://wealthos-sudhanshu.xyz/paper-trading',
              '_blank',
              'noopener,noreferrer'
            )
          }
        >
          Open Live Fleet &amp; Gate Logs
        </Button>
      </CardHeader>
    </Card>
  )
}
