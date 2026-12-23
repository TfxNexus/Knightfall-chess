import { useEffect, useState } from 'react'
import { httpBase, session } from './account.js'

const RESULT = { 1: 'Won', 0.5: 'Drew', 0: 'Lost' }

export function Community({ server }) {
  const [top, setTop] = useState([])
  const [games, setGames] = useState([])

  useEffect(() => {
    const get = (path, headers) => fetch(`${httpBase(server)}/auth/${path}`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    get('leaderboard').then(d => setTop(d?.players || []))
    if (session()) get('history', { Authorization: `Bearer ${session()}` }).then(d => setGames(d?.games || []))
  }, [server])

  return (
    <div className="kf-stats">
      <h3>Leaderboard</h3>
      {top.length ? <ol className="kf-board-list">{top.map((p, i) => <li key={i}>{p.name} ({p.rating})</li>)}</ol> : <p className="kf-note">No rated games yet.</p>}
      <h3>Online games</h3>
      {games.length ? (
        <ul className="kf-archive">
          {games.map(g => (
            <li key={g.id}><span className="kf-archive-main"><b>{RESULT[g.score]} against {g.opponent}</b>
              <small>{new Date(g.at).toLocaleDateString()}, {g.rated ? `rated ${g.delta > 0 ? '+' : ''}${g.delta}` : 'unrated'}</small></span></li>
          ))}
        </ul>
      ) : <p className="kf-note">{session() ? 'No online games yet.' : 'Sign in to keep your online games.'}</p>}
    </div>
  )
}
