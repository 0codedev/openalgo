/**
 * WealthOS Surface Theme Presets for OpenAlgo v3.
 *
 * Restores the pre-v3 Midnight Violet (Dracula) theme, the v3 Petrol Teal
 * blueprint theme, WealthOS Obsidian, and Deep Navy Slate as selectable themes
 * in BOTH Live and Analyze modes — independent of upstream core files.
 */

export type WealthOSSurfaceId = 'default' | 'dracula' | 'teal' | 'obsidian' | 'midnight'

export interface WealthOSSurfaceTheme {
  id: WealthOSSurfaceId
  label: string
  subtitle: string
  canvasHex: string
  surfaceHex: string
  sidebarHex: string
  accentHex: string
  lightThemeColor: string
}

export const WEALTHOS_SURFACE_STORAGE_KEY = 'openalgo_wealthos_surface_theme'

export const WEALTHOS_SURFACE_THEMES: WealthOSSurfaceTheme[] = [
  {
    id: 'default',
    label: 'Carbon',
    subtitle: 'v3 default neutral terminal',
    canvasHex: '#0a0a0a',
    surfaceHex: '#121212',
    sidebarHex: '#080808',
    accentHex: '#f94ad3',
    lightThemeColor: '#f7f7f7',
  },
  {
    id: 'dracula',
    label: 'Midnight Violet',
    subtitle: 'Classic pre-v3 dark purple (Dracula)',
    canvasHex: '#0d0b14',
    surfaceHex: '#14121f',
    sidebarHex: '#0b0912',
    accentHex: '#a78bfa',
    lightThemeColor: '#f5f3ff',
  },
  {
    id: 'teal',
    label: 'Petrol Teal',
    subtitle: 'v3 blueprint teal with cyan accents',
    canvasHex: '#081d25',
    surfaceHex: '#0d2630',
    sidebarHex: '#06171d',
    accentHex: '#67e8f9',
    lightThemeColor: '#ecfeff',
  },
  {
    id: 'obsidian',
    label: 'WealthOS Obsidian',
    subtitle: 'Matches main WealthOS v2 cockpit',
    canvasHex: '#08090c',
    surfaceHex: '#0d0e14',
    sidebarHex: '#06070a',
    accentHex: '#6366f1',
    lightThemeColor: '#f5f7fb',
  },
  {
    id: 'midnight',
    label: 'Deep Navy',
    subtitle: 'Institutional slate-blue contrast',
    canvasHex: '#0b1220',
    surfaceHex: '#0f172a',
    sidebarHex: '#070d18',
    accentHex: '#818cf8',
    lightThemeColor: '#f1f5f9',
  },
]

const VALID_IDS = new Set<WealthOSSurfaceId>(WEALTHOS_SURFACE_THEMES.map((t) => t.id))

export function getSavedSurfaceTheme(): WealthOSSurfaceId {
  if (typeof window === 'undefined') return 'default'
  try {
    const raw = window.localStorage.getItem(WEALTHOS_SURFACE_STORAGE_KEY) as WealthOSSurfaceId | null
    if (raw && VALID_IDS.has(raw)) return raw
  } catch {
    // ignore storage access issues
  }
  return 'default'
}

export function getSurfaceThemeMeta(id: WealthOSSurfaceId): WealthOSSurfaceTheme {
  return WEALTHOS_SURFACE_THEMES.find((t) => t.id === id) ?? WEALTHOS_SURFACE_THEMES[0]
}

/**
 * Syncs <meta name="theme-color"> so Android/Brave PWA status & title bars
 * blend invisibly into the active canvas (zero blue flash bar).
 */
export function syncBrowserThemeColor(surfaceId?: WealthOSSurfaceId): void {
  if (typeof document === 'undefined') return
  const id = surfaceId ?? getSavedSurfaceTheme()
  const meta = getSurfaceThemeMeta(id)
  const isDark =
    document.documentElement.classList.contains('dark') ||
    document.documentElement.classList.contains('analyzer')
  const color = isDark ? meta.canvasHex : meta.lightThemeColor

  // Remove duplicate media-scoped theme-color tags once JS takes over
  const existing = document.querySelectorAll('meta[name="theme-color"]')
  if (existing.length === 0) {
    const tag = document.createElement('meta')
    tag.name = 'theme-color'
    tag.content = color
    document.head.appendChild(tag)
  } else {
    existing.forEach((el, idx) => {
      if (idx === 0) {
        el.removeAttribute('media')
        el.setAttribute('content', color)
      } else {
        el.setAttribute('content', color)
      }
    })
  }

  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
}

export function applySurfaceTheme(id: WealthOSSurfaceId, persist = true): void {
  if (typeof document === 'undefined') return
  const validId: WealthOSSurfaceId = VALID_IDS.has(id) ? id : 'default'
  if (validId === 'default') {
    document.documentElement.removeAttribute('data-wealthos-surface')
  } else {
    document.documentElement.setAttribute('data-wealthos-surface', validId)
  }
  if (persist) {
    try {
      window.localStorage.setItem(WEALTHOS_SURFACE_STORAGE_KEY, validId)
    } catch {
      // ignore storage errors
    }
  }
  syncBrowserThemeColor(validId)
}

export function initWealthOSSurfaceTheme(): void {
  if (typeof document === 'undefined') return
  const saved = getSavedSurfaceTheme()
  applySurfaceTheme(saved, false)
}
