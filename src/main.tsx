import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { DATA_BASE_URL, getTimetable } from './timetable/client.ts'
import { refreshDirectory } from './directory.ts'
import { refreshNotices } from './notices.ts'
import { refreshWaterTaxis } from './waterTaxis.ts'
// Analytics (dormant unless switched on): data that fails to load, and Core Web Vitals.
import './analytics/dataLoad.ts'
import { startWebVitals } from './analytics/webVitals.ts'

startWebVitals()

// Lakes and piers: the copy kept on the device, then the newest published one, in the background.
void refreshDirectory(DATA_BASE_URL)
// Notices on lakes whose timetable is off from normal, the same way.
void refreshNotices(DATA_BASE_URL)
void refreshWaterTaxis(DATA_BASE_URL)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// After a 404.html redirect, index.html's pre-rendered Home was kept hidden; the app has drawn now.
requestAnimationFrame(() => document.getElementById('spa-redirect')?.remove())

// Have the timetable ready before the first search.
void getTimetable()
