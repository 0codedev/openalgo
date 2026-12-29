import { Check, Palette } from 'lucide-react'
import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import {
  applySurfaceTheme,
  getSavedSurfaceTheme,
  WEALTHOS_SURFACE_THEMES,
  type WealthOSSurfaceId,
} from './wealthosThemes'

/**
 * WealthOS Seam: Surface Theme Selector mounted inside Profile -> Theme tab.
 * Works identically in both Live and Analyze modes.
 */
export function SurfaceThemePicker() {
  const [selected, setSelected] = useState<WealthOSSurfaceId>(() => getSavedSurfaceTheme())

  const handleSelect = (id: WealthOSSurfaceId) => {
    setSelected(id)
    applySurfaceTheme(id, true)
  }

  return (
    <Card className="rounded-none border-x-0 border-t-0 shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="size-4 text-brand" />
          Surface Theme
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <CardDescription>
          Pick your background &amp; panel palette (works in both Live and Analyze mode, and tints
          the mobile PWA status bar automatically).
        </CardDescription>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {WEALTHOS_SURFACE_THEMES.map((theme) => {
            const isSelected = selected === theme.id
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleSelect(theme.id)}
                className={cn(
                  'group flex flex-col gap-2.5 rounded-lg border p-3 text-left transition-all cursor-pointer',
                  isSelected
                    ? 'border-brand bg-brand-soft/40 ring-1 ring-brand/40'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-raised'
                )}
              >
                {/* Live mini surface swatch preview */}
                <div
                  className="relative flex h-14 w-full overflow-hidden rounded-md border border-white/10"
                  style={{ backgroundColor: theme.canvasHex }}
                >
                  <div
                    className="h-full w-6 border-r border-white/10"
                    style={{ backgroundColor: theme.sidebarHex }}
                  />
                  <div className="flex flex-1 flex-col justify-between p-2">
                    <div
                      className="h-3 w-full rounded-sm border border-white/10"
                      style={{ backgroundColor: theme.surfaceHex }}
                    />
                    <div className="flex items-center gap-1.5">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: theme.accentHex }}
                      />
                      <div className="h-1.5 w-10 rounded-full bg-white/25" />
                    </div>
                  </div>
                  {isSelected && (
                    <span
                      className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full"
                      style={{ backgroundColor: theme.accentHex, color: theme.canvasHex }}
                    >
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-sm font-medium text-foreground">
                      {theme.label}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-text-3">
                      {theme.canvasHex}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-text-2">{theme.subtitle}</p>
                </div>
              </button>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
