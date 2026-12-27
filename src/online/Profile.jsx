import { NameDialog } from './NameDialog.jsx'
import { Piece } from '../ui/pieces.jsx'
import { shareUrl } from '../share.js'
import { replay } from './room.js'
import { achievements, bestPeak, poolsOf, summarise, tierFor } from './profileStats.js'
import { DEFAULT_POOL, NEW_GAMES, POOL_NAMES, provisional, showRating } from './rating.js'
import { PoolTabs } from './PoolTabs.jsx'
import { Card, DeviceStats, Meter, RatingGraph, Ring, Tile } from './ProfileCharts.jsx'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Icon } from '../ui/Icon.jsx'
import { Avatar } from './Avatar.jsx'
import { httpBase, session, watchSession } from './account.js'
import { SignInButtons } from './SignInButtons.jsx'
import { resizePicture } from './picture.js'
import { useProfile } from './useProfile.js'

const RESULT = { 1: 'Won', 0.5: 'Drew', 0: 'Lost' }
const TONE = { 1: 'w', 0.5: 'd', 0: 'l' }
const REASONS = { abandoned: 'Left the game', checkmate: 'Checkmate', resign: 'Resignation', timeout: 'Time', agreement: 'Agreement', stalemate: 'Stalemate' }

const replayUrl = (p, g) => {
  const mine = g.color !== 'b'
  return shareUrl(replay(g.moves).pgn({ White: mine ? p.name : g.opponent, Black: mine ? g.opponent : p.name }))
}

function RenameButton({ server }) {
  const [current, setCurrent] = useState(null)
  const open = () => fetch(`${httpBase(server)}/auth/me`, { headers: { Authorization: `Bearer ${session()}` } })
    .then(r => (r.ok ? r.json() : null)).then(p => p && setCurrent(p.name), () => {})
  return (
    <>
      <button type="button" onClick={open}><Icon name="pencil" />Edit name</button>
      {current !== null && <NameDialog server={server} current={current} onSaved={() => window.location.reload()} onClose={() => setCurrent(null)} />}
    </>
  )
}

// One player's page. Clicking an opponent in their games opens that player.
function ProfileView({ server, id, version, children, local, onReplay }) {
  const [shown, setShown] = useState(id)
  const [chosen, setChosen] = useState(null)
  const p = useProfile(server, shown, version)
  if (!p) return <p className="kf-note">{p === null ? 'This profile is not available.' : 'Loading…'}</p>
  const open = next => { setShown(next); setChosen(null) }
  // each speed has its own rating; the page opens on the one played most
  const ratings = poolsOf(p)
  const pool = chosen || p.pool || DEFAULT_POOL
  const mine = ratings[pool]
  const s = summarise(mine.rating, p.games, pool)
  const tier = tierFor(mine.rating)
  const { w, l, d } = p.totals
  const total = w + l + d
  const badges = achievements(p, { ...s, peak: bestPeak(ratings, p.games) })
  return (
    <div className="kf-profile">
      <header className="kf-hero-card">
        <Avatar name={p.name} picture={p.picture} size={104} />
        <div>
          <h2>{p.name}</h2>
          <p><Icon name="calendar" size={14} />Playing since {new Date(p.since).toLocaleDateString()}</p>
          {shown === id && children}
          {shown !== id && <button type="button" className="link" onClick={() => open(id)}>Back</button>}
        </div>
        <div className="kf-tier">
          <PoolTabs value={pool} onChange={setChosen} />
          <Piece type={tier.piece} color="w" />
          <b>{showRating(mine.rating, mine.games)}</b><span>{POOL_NAMES[pool]} · {tier.name} rank</span>
          <i><i style={{ width: `${tier.progress * 100}%` }} /></i>
          <small>{tier.next ? `${tier.toNext} to ${tier.next}` : 'Top rank'}</small>
          {provisional(mine.games) && <small>Provisional: {NEW_GAMES - mine.games} more rated {POOL_NAMES[pool].toLowerCase()} games to settle</small>}
        </div>
      </header>

      <div className="kf-statgrid wide">
        <Tile icon="play" value={total} label="Games" />
        <Tile icon="trophy" value={w} label="Wins" tone="good" />
        <Tile icon="chart" value={total ? `${Math.round(((w + d / 2) / total) * 100)}%` : '0%'} label="Win score" />
        <Tile icon="crown" value={s.peak} label={`Peak ${POOL_NAMES[pool].toLowerCase()}`} tone="gold" />
        <Tile icon="flame" value={s.current} label="Win streak" tone="hot" />
        <Tile icon="bolt" value={s.best} label="Best streak" />
      </div>

      <div className="kf-cards">
        <Card icon="chart" title={`${POOL_NAMES[pool]} rating history`} wide><RatingGraph history={s.history} name={`${POOL_NAMES[pool]} rating`} /></Card>
        <Card icon="grid" title="Results">
          <Ring parts={[[w, 'w'], [d, 'd'], [l, 'l']]} centre={total} label={`${w} wins, ${d} draws, ${l} losses`} />
          <p className="kf-legend"><span className="w">{w} won</span><span className="d">{d} drawn</span><span className="l">{l} lost</span></p>
        </Card>
        <Card icon="bolt" title="Recent form">
          {p.games.length ? <p className="kf-form">{p.games.slice(0, 10).reverse().map(g => <span key={g.id} className={TONE[g.score]} title={`${RESULT[g.score]} vs ${g.opponent}`}>{RESULT[g.score][0]}</span>)}</p> : <p className="kf-note">No games yet.</p>}
          {s.colors.map(c => <Meter key={c.color} label={c.color === 'w' ? 'As White' : 'As Black'} value={c.w + c.d / 2} max={c.n} note={c.n ? `${c.w}W ${c.d}D ${c.l}L` : 'No data yet'} />)}
        </Card>
        <Card icon="flag" title="How games end">
          {s.reasons.length ? s.reasons.map(([r, n]) => <Meter key={r} label={REASONS[r] || r} value={n} max={s.reasons[0][1]} note={n} />) : <p className="kf-note">Shown for games played from now on.</p>}
        </Card>
        <Card icon="users" title="Top rivals">
          {s.rivals.length ? s.rivals.map(r => <div key={r.id} className="kf-rival"><button type="button" className="link" onClick={() => open(r.id)}>{r.name}</button><span>{r.w}W {r.d}D {r.l}L</span></div>) : <p className="kf-note">No rivals yet.</p>}
        </Card>
        <Card icon="trophy" title={`Achievements ${badges.filter(x => x.done).length}/${badges.length}`} wide>
          <ul className="kf-badges">
            {badges.map(x => <li key={x.name} className={x.done ? 'done' : ''}><Icon name={x.done ? x.icon : 'lock'} size={26} /><b>{x.name}</b><small>{x.goal}</small><small>{x.done ? 'Unlocked' : `${x.value} / ${x.target}`}</small></li>)}
          </ul>
        </Card>
        {shown === id && <DeviceStats local={local} />}
        <Card icon="clock" title="Recent games" wide>
          {p.games.length ? (
            <ul className="kf-archive">
              {p.games.map(g => (
                <li key={g.id}>
                  <span className={`kf-chip ${g.score === 0.5 ? '' : TONE[g.score]}`} title={RESULT[g.score]}>{RESULT[g.score][0]}</span>
                  <span className="kf-archive-main">
                    {g.opponentId ? <button type="button" className="link" onClick={() => open(g.opponentId)}>{g.opponent}</button> : <b>{g.opponent}</b>}
                    <small>{[g.color && (g.color === 'w' ? 'White' : 'Black'), REASONS[g.reason] || g.reason, g.moves && `${Math.ceil(g.moves.length / 2)} moves`, new Date(g.at).toLocaleDateString()].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className={`kf-score ${g.delta > 0 ? 'up' : g.delta < 0 ? 'down' : ''}`}>{g.rated ? `${g.delta > 0 ? '+' : ''}${g.delta}` : 'Unrated'}</span>
                  {g.moves?.length > 0 && <button type="button" onClick={() => { onReplay?.(); window.location.href = replayUrl(p, g) }}><Icon name="search" />Replay</button>}
                </li>
              ))}
            </ul>
          ) : <p className="kf-note">No online games yet. Find an opponent from the Play tab.</p>}
        </Card>
      </div>
    </div>
  )
}

export function ProfileModal({ server, id, onClose }) {
  return (
    <div className="kf-modal-backdrop" onClick={onClose} onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="kf-modal kf-profile-modal" role="dialog" aria-modal="true" aria-label="Player profile" onClick={e => e.stopPropagation()}>
        <ProfileView key={id} server={server} id={id} onReplay={onClose} />
        <button type="button" autoFocus className="kf-linkbtn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

// The Profile tab: your own page, where the picture can be changed.
export function MyProfile({ server, local }) {
  const token = useSyncExternalStore(watchSession, session)
  const [id, setId] = useState(null)
  const [version, setVersion] = useState(0)
  const [note, setNote] = useState('')
  const me = (options = {}) => fetch(`${httpBase(server)}/auth/me`, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })

  useEffect(() => {
    if (token) me().then(r => (r.ok ? r.json() : null)).then(d => d ? setId(d.pid) : setNote('Sign out and sign in again.'), () => setNote('Cannot reach the server.'))
  }, [server, token]) // eslint-disable-line react-hooks/exhaustive-deps

  const change = async file => {
    try {
      const picture = file ? await resizePicture(file) : null
      if (!(await me({ method: 'PUT', body: JSON.stringify({ picture }) })).ok) throw new Error()
      setNote('Picture saved.')
      setVersion(v => v + 1)
      window.dispatchEvent(new Event('kf-profile'))
    } catch { setNote('Could not use that picture.') }
  }

  if (!token) {
    return (
      <div className="kf-profile">
        <section className="kf-card"><h2><Icon name="user" />Your profile</h2><p>Sign in for a rating, rank and match history. Your name and picture will be visible to other players.</p><SignInButtons server={server} /></section>
        <div className="kf-cards"><DeviceStats local={local} /></div>
      </div>
    )
  }
  return (
    <div>
      {id ? (
        <ProfileView server={server} id={id} version={version} local={local}>
          <span className="kf-row">
            <label className="kf-upload"><Icon name="upload" />Change picture<input type="file" accept="image/*" onChange={e => e.target.files[0] && change(e.target.files[0])} /></label>
            <button type="button" onClick={() => change(null)}>Use sign-in picture</button>
            <RenameButton server={server} />
          </span>
        </ProfileView>
      ) : !note && <p className="kf-note">Loading…</p>}
      {note && <p className="kf-note" role="status">{note}</p>}
    </div>
  )
}
