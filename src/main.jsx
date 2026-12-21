import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ChessApp from './ChessApp.jsx'
import { registerServiceWorker } from './pwa.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ChessApp />
  </StrictMode>,
)

if (import.meta.env.PROD) registerServiceWorker()
