import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './wealthos/theme/wealthosThemes.css'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { showScrollbarsInUse } from '@/lib/scrollbars'
import { installGlobalErrorReporter } from '@/utils/errorReporter'
import { initWealthOSSurfaceTheme } from '@/wealthos/theme/wealthosThemes'
import App from './App.tsx'

installGlobalErrorReporter()
showScrollbarsInUse()
initWealthOSSurfaceTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)
