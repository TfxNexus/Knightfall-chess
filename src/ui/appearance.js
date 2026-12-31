// Board themes and piece sets the settings panel offers, plus a check for saved values.
// The colours here must match the data-theme rules in chess.css.
export const THEMES = [
  ['dusk', 'Dusk', '#e6dccb', '#56808d'],
  ['green', 'Classic green', '#eeeed2', '#769656'],
  ['walnut', 'Walnut', '#f0d9b5', '#b58863'],
  ['ocean', 'Ocean', '#dee3e6', '#8ca2ad'],
  ['slate', 'Slate', '#e4e2dd', '#6c7a94'],
  ['midnight', 'Midnight', '#a9b4cf', '#3f4a6b'],
  ['lavender', 'Lavender', '#ebe6f3', '#8f7fb5'],
  ['sand', 'Sand', '#f5e9c8', '#c9a15a'],
  ['contrast', 'High contrast', '#f4f4f4', '#555555'],
]

export const PIECE_SETS = [
  ['classic', 'Classic'],
  ['flat', 'Flat'],
  ['geo', 'Geometric'],
]

const THEME_IDS = THEMES.map(t => t[0])
const SET_IDS = PIECE_SETS.map(p => p[0])

// Version of the default look. Saves from before Dusk stored the old default board even when it was
// never chosen, so those move to Dusk once; picking green again afterwards is kept.
export const LOOK = 2
export const upgradeLook = saved => (saved?.look >= LOOK ? saved : { ...saved, look: LOOK, ...(saved?.theme === 'green' && { theme: 'dusk' }) })

// Anything unknown (an old save, a hand edited value) falls back to the defaults.
export function cleanAppearance(settings, defaults) {
  return {
    ...settings,
    ...('mode' in defaults && { mode: settings.mode === 'light' ? 'light' : defaults.mode }),
    ...('effects' in defaults && { effects: typeof settings.effects === 'boolean' ? settings.effects : defaults.effects }),
    theme: THEME_IDS.includes(settings.theme) ? settings.theme : defaults.theme,
    pieceSet: SET_IDS.includes(settings.pieceSet) ? settings.pieceSet : defaults.pieceSet,
    outlinePieces: typeof settings.outlinePieces === 'boolean' ? settings.outlinePieces : defaults.outlinePieces,
  }
}
