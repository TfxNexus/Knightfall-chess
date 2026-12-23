import { useEffect, useState } from 'react'
import { httpBase, signIn } from './account.js'

const LABELS = { github: 'GitHub', google: 'Google' }
const LOGOS = {
  github: [['currentColor', 'M12 1.500a10.500 10.500 0 00-3.300 20.500c.500.100.700-.200.700-.500v-1.800c-2.900.600-3.500-1.400-3.500-1.400-.500-1.200-1.200-1.500-1.200-1.500-1-.700.100-.600.100-.600 1 .100 1.600 1.100 1.600 1.100.900 1.600 2.400 1.100 3 .900.100-.700.400-1.100.700-1.400-2.300-.300-4.800-1.200-4.800-5.200 0-1.100.400-2.100 1.100-2.800-.100-.300-.500-1.300.100-2.800 0 0 .900-.300 2.900 1.100a10 10 0 015.200 0c2-1.400 2.900-1.100 2.900-1.100.600 1.500.200 2.500.100 2.800.700.700 1.100 1.700 1.100 2.800 0 4-2.500 4.900-4.800 5.200.400.300.700 1 .700 2v2.900c0 .300.200.600.700.500A10.500 10.500 0 0012 1.500z']],
  google: [
    ['#4285F4', 'M22.500 12.200c0-.700-.100-1.400-.200-2H12v4h5.900a5 5 0 01-2.200 3.300v2.700h3.600c2.100-1.900 3.200-4.700 3.200-8z'],
    ['#34A853', 'M12 23c3 0 5.500-1 7.300-2.800l-3.600-2.700c-1 .700-2.300 1.100-3.700 1.100-2.900 0-5.300-1.900-6.200-4.500H2.100v2.800A11 11 0 0012 23z'],
    ['#FBBC05', 'M5.800 14.100a6.600 6.600 0 010-4.200V7.100H2.100a11 11 0 000 9.800z'],
    ['#EA4335', 'M12 5.400c1.600 0 3 .600 4.200 1.600l3.100-3.100A11 11 0 002.100 7.100l3.700 2.800C6.700 7.300 9.100 5.400 12 5.400z'],
  ],
}
const Logo = ({ name }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    {LOGOS[name]?.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
  </svg>
)

export function SignInButtons({ server }) {
  const [providers, setProviders] = useState(null) // null while asking the server
  const framed = window.self !== window.top // sign-in pages refuse to load inside another site

  useEffect(() => {
    if (!server) return
    fetch(`${httpBase(server)}/auth/config`).then(r => r.json()).then(c => setProviders(c.providers), () => setProviders([]))
  }, [server])

  if (server && !providers) return <p>Loading sign-in options…</p>
  if (!providers?.length) return <p>Sign-in is not available right now. You can still play without an account.</p>
  if (framed) return <p><a href={window.location.href} target="_blank" rel="noreferrer">Open in a new tab to sign in</a></p>
  return providers.map(p => <button key={p} type="button" className="kf-provider" onClick={() => signIn(server, p)}><Logo name={p} />Continue with {LABELS[p]}</button>)
}
