import { Icon } from './Icon.jsx'
import { Piece } from './pieces.jsx'
import { BackupPanel } from './BackupPanel.jsx'
import { THEMES, PIECE_SETS } from './appearance.js'

function Toggle({ id, label, hint, checked, onChange }) {
  return (
    <label className="kf-toggle" htmlFor={id}>
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  )
}

export function SettingsPanel({ settings, onChange }) {
  return (
    <div className="kf-settings">
      <h3><Icon name="gear" />Appearance</h3>
      <Toggle id="kf-light" label="Light theme" checked={settings.mode === 'light'} onChange={v => onChange({ mode: v ? 'light' : 'dark' })} />
      <Toggle id="kf-effects" label="Capture and checkmate effects" hint="Off automatically if your device asks for reduced motion" checked={settings.effects} onChange={v => onChange({ effects: v })} />
      <h3><Icon name="grid" />Board</h3>
      <div className="kf-themes" role="radiogroup" aria-label="Board theme">
        {THEMES.map(([id, label, light, dark]) => (
          <button key={id} type="button" role="radio" aria-checked={settings.theme === id} className={settings.theme === id ? 'on' : ''} onClick={() => onChange({ theme: id })}>
            <span className="swatch" style={{ background: `conic-gradient(${dark} 25%, ${light} 0 50%, ${dark} 0 75%, ${light} 0)` }} />
            {label}
          </button>
        ))}
      </div>
      <h3><Icon name="crown" />Pieces</h3>
      <div className="kf-themes kf-sets" role="radiogroup" aria-label="Piece set">
        {PIECE_SETS.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={settings.pieceSet === id} className={settings.pieceSet === id ? 'on' : ''} onClick={() => onChange({ pieceSet: id })}>
            <span className="swatch kf-preview" data-pieces={id}><Piece type="n" color="w" set={id} /><Piece type="n" color="b" set={id} /></span>
            {label}
          </button>
        ))}
      </div>
      <Toggle id="kf-outline" label="Thin outline style" hint="Lighter pieces drawn with a thinner line" checked={settings.outlinePieces} onChange={v => onChange({ outlinePieces: v })} />
      <h3><Icon name="gear" />Board options</h3>
      <Toggle id="kf-hints" label="Show legal moves" hint="Dots on squares a selected piece can reach" checked={settings.hints} onChange={v => onChange({ hints: v })} />
      <Toggle id="kf-coords" label="Board coordinates" checked={settings.coords} onChange={v => onChange({ coords: v })} />
      <Toggle id="kf-eval" label="Evaluation bar" hint="Shows who is better, calculated by the engine" checked={settings.evalBar} onChange={v => onChange({ evalBar: v })} />
      <h3><Icon name="play" />Game</h3>
      <Toggle id="kf-sound" label="Sound effects" checked={settings.sound} onChange={v => onChange({ sound: v })} />
      <Toggle id="kf-premoves" label="Premoves" hint="Queue a move while the computer is thinking" checked={settings.premoves} onChange={v => onChange({ premoves: v })} />
      <Toggle id="kf-autoflip" label="Flip board each turn" hint="In pass and play, face the player who is moving" checked={settings.autoFlip} onChange={v => onChange({ autoFlip: v })} />
      <BackupPanel />
      <h3><Icon name="keyboard" />Shortcuts</h3>
      <dl className="kf-keys">
        <dt>← →</dt><dd>Step through moves</dd>
        <dt>↑ ↓</dt><dd>Jump to start or end</dd>
        <dt>F</dt><dd>Flip the board</dd>
        <dt>/</dt><dd>Type a move</dd>
        <dt>Esc</dt><dd>Cancel a premove</dd>
        <dt>H</dt><dd>Show a hint</dd>
        <dt>Right-drag</dt><dd>Draw an arrow</dd>
        <dt>Right-click</dt><dd>Mark a square</dd>
      </dl>
    </div>
  )
}
