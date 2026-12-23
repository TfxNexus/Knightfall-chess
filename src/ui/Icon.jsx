const PATHS = {
  first: <path d="M6 5v14M18 5l-9 7 9 7" />,
  prev: <path d="M15 5l-8 7 8 7" />,
  next: <path d="M9 5l8 7-8 7" />,
  last: <path d="M18 5v14M6 5l9 7-9 7" />,
  flip: <path d="M7 4v14M3.5 14.5L7 18l3.5-3.5M17 20V6M13.5 9.5L17 6l3.5 3.5" />,
  undo: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />,
  flag: <path d="M5 21V4M5 5h12l-2.5 4L17 13H5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 012-2h9" /></>,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  hand: <path d="M8 13V5a1.5 1.5 0 013 0v6m0-6.5a1.5 1.5 0 013 0V11m0-4.5a1.5 1.5 0 013 0V13m0-3.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1.5a6 6 0 01-4.8-2.4L4 14.500a1.500 1.500 0 012.300-1.900L8 14" />,
  play: <path d="M7 4l13 8-13 8z" />,
  gear: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  link: <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />,
  bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" />,
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  flame: <path d="M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-3 0-6 2-9z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  infinity: <path d="M12 12c-2-3-3-4-5-4a4 4 0 000 8c2 0 3-1 5-4zm0 0c2 3 3 4 5 4a4 4 0 000-8c-2 0-3 1-5 4z" />,
  cpu: <path d="M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />,
  users: <path d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 3.5a4 4 0 010 7.500M18 14.500a7 7 0 014 6.500" />,
  user: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" />,
  search: <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5" />,
  repeat: <path d="M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5" />,
  trophy: <path d="M8 4h8v6a4 4 0 01-8 0zM8 6H4a4 4 0 004 5M16 6h4a4 4 0 01-4 5M12 14v4M8 21h8M10 18h4" />,
  grid: <path d="M4 4h16v16H4zM12 4v16M4 12h16" />,
  crown: <path d="M4 18L3 7l5 4 4-7 4 7 5-4-1 11zM5 21h14" />,
  keyboard: <path d="M3 6h18v12H3zM7 10h0M12 10h0M17 10h0M8 14h8" />,
  calendar: <path d="M4 6h16v15H4zM4 10h16M8 3v5M16 3v5" />,
  eye: <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z" />,
  check: <path d="M4 12l5 5L20 6" />,
  upload: <path d="M12 16V5M7 10l5-5 5 5M5 20h14" />,
  login: <path d="M14 4h6v16h-6M4 12h11M11 8l4 4-4 4" />,
  logout: <path d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4" />,
  pencil: <path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" />,
  lock: <path d="M6 11h12v10H6zM8 11V7a4 4 0 018 0v4" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
}

export function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}
