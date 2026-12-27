import { Icon } from '../ui/Icon.jsx'
import { useEffect, useState } from 'react'
import { Avatar } from './Avatar.jsx'
import { ProfileModal } from './Profile.jsx'
import { httpBase, session } from './account.js'
import { DEFAULT_POOL, POOL_NAMES } from './rating.js'
import { PoolTabs } from './PoolTabs.jsx'

const RESULT = { 1: 'Won', 0.5: 'Drew', 0: 'Lost' }

export function Community({ server }) {
  const [top, setTop] = useState(null)
  const [pool, setPool] = useState(DEFAULT_POOL)
  const [games, setGames] = useState([])
  const [viewing, setViewing] = useState(null)

  const get = (path, headers) => fetch(`${httpBase(server)}/auth/${path}`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null)
  useEffect(() => {
    if (session()) get('history', { Authorization: `Bearer ${session()}` }).then(d => setGames(d?.games || []))
  }, [server]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true
    get(`leaderboard?pool=${pool}`).then(d => live && setTop({ pool, players: d?.players || [] }))
    return () => { live = false }
  }, [server, pool]) // eslint-disable-line react-hooks/exhaustive-deps
  const players = top?.pool === pool ? top.players : null

  return (
    <div className="kf-stats">
      <h3><Icon name="trophy" />Leaderboard</h3>
      <PoolTabs value={pool} onChange={setPool} label="Leaderboard for" />
      {players?.length ? (
        <ol className="kf-ranks">
          {players.map((p, i) => (
            <li key={i} data-rank={i + 1}>
              <span className="kf-rank">{i + 1}</span>
              <Avatar name={p.name} picture={p.picture} />
              <b><button type="button" className="link" onClick={() => setViewing(p.id)}>{p.name}</button></b>
              <span className="kf-score" title={p.provisional ? 'Provisional rating' : undefined}>{p.rating}{p.provisional ? '?' : ''}</span>
            </li>
          ))}
        </ol>
      ) : <p className="kf-note">{players ? `No rated ${POOL_NAMES[pool].toLowerCase()} games yet. Play one to claim first place.` : 'Loading…'}</p>}
      <h3><Icon name="clock" />Online games</h3>
      {games.length ? (
        <ul className="kf-archive">
          {games.map(g => (
            <li key={g.id}>
              <span className={`kf-chip ${g.score === 1 ? 'w' : g.score === 0 ? 'l' : ''}`} title={RESULT[g.score]}>{RESULT[g.score][0]}</span>
              <span className="kf-archive-main">{g.opponentId ? <button type="button" className="link" onClick={() => setViewing(g.opponentId)}>{g.opponent}</button> : <b>{g.opponent}</b>}<small>{RESULT[g.score]}, {new Date(g.at).toLocaleDateString()}</small></span>
              <span className="kf-score">{g.rated ? `${g.delta > 0 ? '+' : ''}${g.delta}` : 'Unrated'}</span>
            </li>
          ))}
        </ul>
      ) : <p className="kf-note">{session() ? 'No online games yet.' : 'Sign in to keep your online games.'}</p>}
      {viewing && <ProfileModal server={server} id={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}
