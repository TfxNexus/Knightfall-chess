import { TIME_CONTROLS } from '../timeControls.js'
import { Icon } from './Icon.jsx'

const GROUPS = [['Bullet', 'bolt'], ['Blitz', 'flame'], ['Rapid', 'clock'], ['Untimed', 'infinity']]

export function TimeControls({ value, onChange, timedOnly = false }) {
  return (
    <fieldset className="kf-field">
      <legend><Icon name="clock" />Time control</legend>
      <div className="kf-tcs" role="radiogroup" aria-label="Time control">
        {GROUPS.filter(([g]) => !timedOnly || g !== 'Untimed').map(([group, icon]) => (
          <div key={group} className="kf-tcgroup" data-group={group}>
            <span><Icon name={icon} size={16} />{group}</span>
            {TIME_CONTROLS.filter(t => t.group === group).map(t => (
              <button key={t.id} type="button" role="radio" aria-checked={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>{t.label}</button>
            ))}
          </div>
        ))}
      </div>
    </fieldset>
  )
}
