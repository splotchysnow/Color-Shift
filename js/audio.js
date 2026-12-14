/* Tiny WebAudio synth: each colour channel is a note, so mixed light plays a chord. */
;(function (root) {
  let ctx = null
  let master = null
  let enabled = true

  const CHANNEL_NOTES = [392.0, 523.25, 659.25] // R = G4, G = C5, B = E5

  function ensure() {
    if (!enabled) return null
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.22
      master.connect(ctx.destination)
    }
    if (ctx.state === "suspended") ctx.resume()
    return ctx
  }

  function tone(freq, { at = 0, dur = 0.35, type = "triangle", gain = 0.5, slide = 0 } = {}) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime + at
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (slide) osc.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g)
    g.connect(master)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
  }

  const Audio = {
    setEnabled(value) {
      enabled = value
    },
    press(mask, matchedGain) {
      const lift = 1 + Math.min(matchedGain, 4) * 0.03
      CHANNEL_NOTES.forEach((f, ch) => {
        if (mask & (1 << ch)) tone(f * lift, { dur: 0.32, gain: 0.35 })
      })
      tone(110, { dur: 0.08, type: "sine", gain: 0.25, slide: 0.6 })
    },
    select(mask) {
      CHANNEL_NOTES.forEach((f, ch) => {
        if (mask & (1 << ch)) tone(f * 2, { dur: 0.09, type: "sine", gain: 0.12 })
      })
    },
    undo() {
      tone(330, { dur: 0.14, type: "sine", gain: 0.25, slide: 0.7 })
    },
    blocked() {
      tone(140, { dur: 0.12, type: "square", gain: 0.12, slide: 0.8 })
    },
    hint() {
      tone(880, { dur: 0.15, type: "sine", gain: 0.18 })
      tone(1174.66, { at: 0.08, dur: 0.2, type: "sine", gain: 0.15 })
    },
    win(stars) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
      const count = 2 + stars
      for (let i = 0; i < count; i += 1) {
        tone(notes[i], { at: i * 0.09, dur: 0.5, gain: 0.3 })
      }
      tone(261.63, { at: 0, dur: 0.9, type: "sine", gain: 0.2 })
    },
  }

  root.ColorShiftAudio = Audio
})(typeof self !== "undefined" ? self : this)
