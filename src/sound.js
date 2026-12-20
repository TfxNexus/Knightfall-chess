// Sound effects synthesised with the Web Audio API, so the repo ships no audio files.
let ctx = null

function audio() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return null
    ctx = new C()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function tone(c, { freq, to, dur = 0.12, type = 'sine', gain = 0.25, at = 0 }) {
  const t = c.currentTime + at
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function knock(c, { gain = 0.5, freq = 900, dur = 0.05, at = 0 }) {
  const t = c.currentTime + at
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  const src = c.createBufferSource()
  src.buffer = buf
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = 1.2
  const g = c.createGain()
  g.gain.value = gain
  src.connect(filter).connect(g).connect(c.destination)
  src.start(t)
}

const SOUNDS = {
  move: c => { knock(c, { freq: 800 }); tone(c, { freq: 170, to: 90, dur: 0.08, gain: 0.3 }) },
  capture: c => { knock(c, { freq: 1300, gain: 0.8, dur: 0.07 }); tone(c, { freq: 220, to: 70, dur: 0.12, gain: 0.4 }) },
  castle: c => { SOUNDS.move(c); knock(c, { freq: 700, at: 0.11 }); tone(c, { freq: 170, to: 90, dur: 0.08, gain: 0.3, at: 0.11 }) },
  check: c => { SOUNDS.move(c); tone(c, { freq: 880, dur: 0.16, type: 'triangle', gain: 0.18, at: 0.06 }) },
  promote: c => { SOUNDS.move(c); tone(c, { freq: 520, to: 1040, dur: 0.2, type: 'triangle', gain: 0.18, at: 0.05 }) },
  start: c => { tone(c, { freq: 440, dur: 0.1, type: 'triangle' }); tone(c, { freq: 660, dur: 0.14, type: 'triangle', at: 0.09 }) },
  end: c => {
    tone(c, { freq: 523, dur: 0.25, type: 'triangle', gain: 0.18 })
    tone(c, { freq: 392, dur: 0.3, type: 'triangle', gain: 0.18, at: 0.14 })
    tone(c, { freq: 262, dur: 0.45, type: 'triangle', gain: 0.2, at: 0.3 })
  },
  illegal: c => tone(c, { freq: 150, dur: 0.1, type: 'square', gain: 0.08 }),
}

export function playSound(kind, enabled = true) {
  if (!enabled) return
  try {
    const c = audio()
    if (c && SOUNDS[kind]) SOUNDS[kind](c)
  } catch { /* audio is a nicety, never fatal */ }
}
