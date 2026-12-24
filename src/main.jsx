import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Root } from './online/Root.jsx'
import { Tour } from './ui/Tour.jsx'
import { registerServiceWorker } from './pwa.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
    <Tour />
  </StrictMode>,
)

if (import.meta.env.PROD) registerServiceWorker()
