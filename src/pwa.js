// Registers the service worker so the app works offline and can be installed.
// Only the standalone page does this (see main.jsx), never the embeddable ChessApp component.
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline support is a bonus, so a failed registration is not worth bothering anyone about.
    })
  })
}
