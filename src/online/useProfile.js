import { useEffect, useState } from 'react'
import { httpBase } from './account.js'

export function useProfile(server, id, version = 0) {
  const [loaded, setLoaded] = useState({})
  useEffect(() => {
    if (!server || !id) return
    fetch(`${httpBase(server)}/auth/profile/${id}`).then(r => (r.ok ? r.json() : null)).catch(() => null)
      .then(data => setLoaded({ id, data }))
  }, [server, id, version])
  return loaded.id === id ? loaded.data : undefined
}
