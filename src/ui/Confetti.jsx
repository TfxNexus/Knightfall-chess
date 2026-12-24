// A short celebration for a win. Decoration only, and hidden for people who prefer less motion.
export function Confetti() {
  return (
    <div className="kf-confetti" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.12}s`, background: ['#81b64c', '#f5b942', '#e5645a', '#6ab7ff'][i % 4] }} />)}
    </div>
  )
}
