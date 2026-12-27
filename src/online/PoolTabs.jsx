import { POOLS, POOL_NAMES } from './rating.js'

// Switches between the Bullet, Blitz and Rapid ratings.
export function PoolTabs({ value, onChange, label = 'Rating for' }) {
  return (
    <div className="kf-seg kf-pools" role="group" aria-label={label}>
      {POOLS.map(p => (
        <button key={p} type="button" aria-pressed={value === p} className={value === p ? 'on' : ''} onClick={() => onChange(p)}>{POOL_NAMES[p]}</button>
      ))}
    </div>
  )
}
