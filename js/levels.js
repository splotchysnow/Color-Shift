/*
 * Campaign: 100 levels in six chapters. Each chapter adds one idea and starts
 * easy again, so nobody faces colour mixing before they've mastered the basics.
 *
 *   1–15   Red light      one colour, plain shapes first, then overlaps and locks
 *   16–30  Two lights     red + green, picking a brush, then where they merge
 *   31–45  Three lights   blue joins
 *   46–60  Mixed brushes  yellow / cyan / magenta brushes
 *   61–75  White light    every brush, boards that start lit
 *   76–100 Master         restricted palettes, bigger boards, more locks
 *
 * overlap "none" means no tile is hit twice, so the target shows clean plus
 * shapes; "any" allows overlaps (light cancelling and merging).
 */
;(function (root, factory) {
  const api = factory()
  if (typeof module === "object" && module.exports) module.exports = api
  else root.ColorShiftLevels = api
})(typeof self !== "undefined" ? self : this, function () {
  const R = ["R"]
  const RG = ["R", "G"]
  const RGB = ["R", "G", "B"]
  const MIXED = ["Y", "C", "M"]
  const BRUSHES6 = ["R", "G", "B", "Y", "C", "M"]
  const ALL = ["R", "G", "B", "Y", "C", "M", "W"]
  const COMPLEMENTS = [["R", "C"], ["G", "M"], ["B", "Y"]]

  const L = (size, palette, presses, extra = {}) => ({ size, palette, presses, overlap: "any", ...extra })
  const none = { overlap: "none" }

  const LEVELS = [
    // ---- Chapter 1: Red light
    L(3, R, 1, { ...none, tip: "Tap a tile. Red light lands on it and its 4 neighbours." }),
    L(3, R, 1, { ...none, tip: "Make every tile match the little target dot in its corner." }),
    L(3, R, 2, { ...none, tip: "Two shapes, two taps. Find the middle of each one." }),
    L(4, R, 2, { ...none }),
    L(3, R, 2, { tip: "Light on a lit tile switches it off, so where shapes overlap, the overlap goes dark." }),
    L(4, R, 2),
    L(4, R, 3, { ...none }),
    L(3, R, 3),
    L(4, R, 2, { ...none, locked: 1, concept: "locks", tip: "Locked tiles can't be tapped, but light still reaches them." }),
    L(4, R, 3, { ...none, locked: 1 }),
    L(4, R, 3),
    L(5, R, 3, { ...none, tip: "Bigger board, same idea." }),
    L(5, R, 3, { locked: 1 }),
    L(4, R, 4, { locked: 2 }),
    L(5, R, 4, { locked: 2, tip: "Last red-only level. A second colour is coming next!" }),

    // ---- Chapter 2: Two lights
    L(3, RG, 2, { ...none, useAll: true, concept: "twoLights", tip: "Pick a colour below, then tap." }),
    L(4, RG, 2, { ...none, useAll: true }),
    L(4, RG, 3, { ...none, useAll: true, tip: "Keys 1 and 2 switch colours too." }),
    L(3, RG, 2, { requireMix: true, useAll: true, concept: "merge", tip: "Red + green light = yellow." }),
    L(4, RG, 2, { requireMix: true, useAll: true }),
    L(4, RG, 3, { ...none, useAll: true, locked: 1 }),
    L(4, RG, 3, { requireMix: true }),
    L(4, RG, 3, { locked: 1 }),
    L(5, RG, 3, { ...none, useAll: true }),
    L(5, RG, 3, { requireMix: true, locked: 1 }),
    L(4, RG, 4),
    L(5, RG, 4, { ...none, locked: 2 }),
    L(5, RG, 4, { requireMix: true, locked: 1 }),
    L(4, RG, 4, { locked: 2 }),
    L(5, RG, 5, { requireMix: true, locked: 2, tip: "End of chapter 2. Next: blue light." }),

    // ---- Chapter 3: Three lights
    L(3, RGB, 2, { ...none, useAll: true, concept: "blue", tip: "Blue joins in." }),
    L(4, RGB, 3, { ...none, useAll: true }),
    L(3, RGB, 2, { requireMix: true }),
    L(4, RGB, 3, { requireMix: true }),
  ]

  /** Fill levels from..to with a ramp; f(n, t) gets t from 0 to 1. */
  function fill(from, to, f) {
    for (let n = from; n <= to; n += 1) LEVELS.push(f(n, (n - from) / Math.max(1, to - from)))
  }
  const lerp = (a, b, t) => Math.round(a + (b - a) * t)
  // Every 3rd level is a plain-shapes breather; every 5th is a little harder.
  const overlapFor = n => (n % 3 === 0 ? "none" : "any")
  const bossBump = n => (n % 5 === 0 ? 1 : 0)

  fill(35, 45, (n, t) =>
    L(t < 0.4 ? 4 : n % 2 ? 5 : 4, RGB, lerp(3, 5, t) + bossBump(n), {
      overlap: overlapFor(n),
      locked: n % 2 ? lerp(0, 2, t) : 0,
      ...(n === 45 ? { tip: "End of chapter 3. Next: mixed brushes." } : {}),
    })
  )

  // ---- Chapter 4: Mixed brushes
  LEVELS.push(L(3, BRUSHES6, 2, { ...none, concept: "mixedBrush", tip: "A yellow brush shines red and green in one move." }))
  LEVELS.push(L(4, BRUSHES6, 3, { ...none }))
  fill(48, 60, (n, t) =>
    L(t < 0.3 ? 4 : t < 0.7 ? (n % 2 ? 5 : 4) : 5, BRUSHES6, lerp(3, 6, t) + bossBump(n), {
      overlap: overlapFor(n),
      locked: n % 2 ? lerp(1, 3, t) : 0,
      ...(n === 60 ? { tip: "End of chapter 4. Next: white light." } : {}),
    })
  )

  // ---- Chapter 5: White light
  LEVELS.push(L(4, ALL, 3, { ...none, concept: "white", tip: "White light carries all three colours at once." }))
  LEVELS.push(L(4, ALL, 3))
  LEVELS.push(L(4, ALL, 3, { start: "pattern", tip: "This board starts lit. Only the difference matters." }))
  fill(64, 75, (n, t) =>
    L(t < 0.5 ? 5 : n % 2 ? 6 : 5, ALL, lerp(4, 7, t) + bossBump(n), {
      overlap: overlapFor(n),
      locked: n % 2 ? lerp(1, 3, t) : 1,
      start: n % 2 ? "pattern" : "dark",
      ...(n === 75 ? { tip: "End of chapter 5. The final chapter mixes everything up." } : {}),
    })
  )

  // ---- Chapter 6: Master
  fill(76, 100, (n, t) => {
    let palette = ALL
    let concept
    let tip
    if (n === 80) {
      palette = MIXED
      concept = "mixedOnly"
      tip = "Only mixed light. Two mixed colours overlap to make the third."
    } else if (n === 85) {
      palette = COMPLEMENTS[0]
      concept = "complement"
      tip = "Just two opposite lights. Together they make white."
    } else if (n % 11 === 0) palette = COMPLEMENTS[(n / 11) % 3]
    else if (n % 8 === 0) palette = MIXED
    else if (n % 6 === 0) palette = RGB
    if (n === 76) tip = "Final chapter: everything you've learned, harder each time."
    if (n === 100) tip = "Level 100. The last one. Good luck!"
    return L(t < 0.4 ? (n % 2 ? 6 : 5) : 6, palette, lerp(5, 9, t) + bossBump(n), {
      overlap: overlapFor(n),
      locked: n % 3 === 0 ? 1 : lerp(2, 5, t),
      start: n % 2 ? "pattern" : "dark",
      ...(concept ? { concept } : {}),
      ...(tip ? { tip } : {}),
    })
  })

  const CHAPTERS = [
    { from: 1, name: "Red light" },
    { from: 16, name: "Two lights" },
    { from: 31, name: "Three lights" },
    { from: 46, name: "Mixed brushes" },
    { from: 61, name: "White light" },
    { from: 76, name: "Master" },
  ]

  // Daily difficulty follows the week: easy Monday, hard Sunday.
  const DAILY = [
    { label: "Sunday · hard", spec: L(6, ALL, 7, { locked: 3, start: "pattern" }) },
    { label: "Monday · easy", spec: L(4, R, 3, { locked: 1 }) },
    { label: "Tuesday · easy", spec: L(4, RG, 3, { requireMix: true }) },
    { label: "Wednesday · medium", spec: L(5, RGB, 4, { locked: 1 }) },
    { label: "Thursday · medium", spec: L(5, BRUSHES6, 4, { locked: 1 }) },
    { label: "Friday · tricky", spec: L(5, ALL, 5, { locked: 2 }) },
    { label: "Saturday · tricky", spec: L(5, ALL, 6, { locked: 2, start: "pattern" }) },
  ]

  function dailySpec(dateKey) {
    const [y, m, d] = dateKey.split("-").map(Number)
    const day = DAILY[new Date(y, m - 1, d).getDay()]
    return { ...day.spec, label: day.label, key: `daily-${dateKey}` }
  }

  /** Endless follows the campaign's curve, about four levels per round. */
  function endlessSpec(round) {
    const { tip, concept, ...spec } = LEVELS[Math.min(LEVELS.length - 1, (round - 1) * 4 + 1)]
    return spec
  }

  return { LEVELS, CHAPTERS, dailySpec, endlessSpec, ALL }
})
