/*
 * Color Shift engine: pure puzzle logic, no DOM.
 *
 * Every tile holds additive light as a 3-bit mask (R=1, G=2, B=4).
 * Pressing a tile with a brush XORs the brush into that tile and its four
 * orthogonal neighbours. Because XOR is linear over GF(2), any puzzle can be
 * solved exactly, and we can compute the true minimum number of moves (par).
 */
;(function (root, factory) {
  const api = factory()
  if (typeof module === "object" && module.exports) module.exports = api
  else root.ColorShiftEngine = api
})(typeof self !== "undefined" ? self : this, function () {
  // Index is the mask: 0 dark, 1 red, 2 green, 3 yellow, 4 blue, 5 magenta, 6 cyan, 7 white.
  const KEYS = ["K", "R", "G", "Y", "B", "M", "C", "W"]
  const MASK = Object.fromEntries(KEYS.map((key, mask) => [key, mask]))
  const NAMES = {
    K: "Dark",
    R: "Red",
    G: "Green",
    B: "Blue",
    Y: "Yellow",
    C: "Cyan",
    M: "Magenta",
    W: "White",
  }
  const BRUSH_ORDER = ["R", "G", "B", "Y", "C", "M", "W"]

  function mulberry32(seed) {
    let a = seed >>> 0
    return function () {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function hashString(text) {
    let h = 2166136261
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }

  /** Cells hit by pressing `index`: itself plus orthogonal neighbours. */
  function areaOf(size, index) {
    const r = Math.floor(index / size)
    const c = index % size
    const out = [index]
    if (r > 0) out.push(index - size)
    if (r < size - 1) out.push(index + size)
    if (c > 0) out.push(index - 1)
    if (c < size - 1) out.push(index + 1)
    return out
  }

  function applyPress(cells, size, index, brushMask) {
    const next = cells.slice()
    for (const j of areaOf(size, index)) next[j] ^= brushMask
    return next
  }

  function cellsEqual(a, b) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false
    return true
  }

  /**
   * For a palette of brush masks, the fewest presses on one tile needed to
   * XOR in each of the 8 masks, plus one recipe for each.
   */
  function paletteCosts(paletteMasks) {
    const cost = new Array(8).fill(Infinity)
    const recipe = new Array(8).fill(null)
    cost[0] = 0
    recipe[0] = []
    const queue = [0]
    while (queue.length) {
      const v = queue.shift()
      for (const p of paletteMasks) {
        const w = v ^ p
        if (cost[w] === Infinity) {
          cost[w] = cost[v] + 1
          recipe[w] = [...recipe[v], p]
          queue.push(w)
        }
      }
    }
    return { cost, recipe }
  }

  /**
   * Solve A x = diff over GF(2) for all three colour channels at once.
   * Columns are the pressable tiles. Right-hand sides are 3-bit masks, so
   * one elimination handles every channel.
   */
  function eliminate(size, pressable, diff) {
    const n = size * size
    const vars = []
    for (let i = 0; i < n; i += 1) if (pressable[i]) vars.push(i)
    const m = vars.length
    const rows = []
    for (let i = 0; i < n; i += 1) rows.push({ a: new Uint8Array(m), b: diff[i] })
    vars.forEach((cell, col) => {
      for (const j of areaOf(size, cell)) rows[j].a[col] = 1
    })

    const pivotCols = []
    let rank = 0
    for (let col = 0; col < m && rank < n; col += 1) {
      let p = -1
      for (let r = rank; r < n; r += 1) {
        if (rows[r].a[col]) {
          p = r
          break
        }
      }
      if (p < 0) continue
      const tmp = rows[rank]
      rows[rank] = rows[p]
      rows[p] = tmp
      const pr = rows[rank]
      for (let r = 0; r < n; r += 1) {
        if (r !== rank && rows[r].a[col]) {
          const row = rows[r]
          for (let k = 0; k < m; k += 1) row.a[k] ^= pr.a[k]
          row.b ^= pr.b
        }
      }
      pivotCols.push(col)
      rank += 1
    }

    for (let r = rank; r < n; r += 1) if (rows[r].b) return null

    const isPivot = new Uint8Array(m)
    pivotCols.forEach(col => (isPivot[col] = 1))
    const particular = new Uint8Array(m)
    pivotCols.forEach((col, r) => (particular[col] = rows[r].b))
    const basis = []
    for (let f = 0; f < m; f += 1) {
      if (isPivot[f]) continue
      const v = new Uint8Array(m)
      v[f] = 1
      pivotCols.forEach((col, r) => {
        if (rows[r].a[f]) v[col] = 1
      })
      basis.push(v)
    }
    return { vars, particular, basis }
  }

  /**
   * Fewest presses to turn `cells` into `goal` using only `palette` brushes
   * on pressable tiles. Returns { cost, presses: [{ index, brush }] } or null.
   */
  function solve(size, cells, goal, pressable, palette) {
    const diff = cells.map((v, i) => v ^ goal[i])
    const sys = eliminate(size, pressable, diff)
    if (!sys) return null
    const { vars, particular, basis } = sys
    const m = vars.length
    const d = basis.length
    if (d > 6) throw new Error(`Nullspace too large to search (${d})`)

    const combos = 1 << d
    const span = []
    for (let s = 0; s < combos; s += 1) {
      const v = new Uint8Array(m)
      for (let k = 0; k < d; k += 1) {
        if (s & (1 << k)) {
          const bk = basis[k]
          for (let j = 0; j < m; j += 1) v[j] ^= bk[j]
        }
      }
      span.push(v)
    }

    const { cost, recipe } = paletteCosts(palette.map(key => MASK[key]))
    let best = Infinity
    let bestPick = null
    for (let s0 = 0; s0 < combos; s0 += 1) {
      const v0 = span[s0]
      for (let s1 = 0; s1 < combos; s1 += 1) {
        const v1 = span[s1]
        for (let s2 = 0; s2 < combos; s2 += 1) {
          const v2 = span[s2]
          let total = 0
          for (let j = 0; j < m && total < best; j += 1) {
            total += cost[particular[j] ^ v0[j] ^ (v1[j] << 1) ^ (v2[j] << 2)]
          }
          if (total < best) {
            best = total
            bestPick = [s0, s1, s2]
          }
        }
      }
    }
    if (best === Infinity) return null

    const [s0, s1, s2] = bestPick
    const presses = []
    for (let j = 0; j < m; j += 1) {
      const mask = particular[j] ^ span[s0][j] ^ (span[s1][j] << 1) ^ (span[s2][j] << 2)
      for (const brush of recipe[mask]) presses.push({ index: vars[j], brush: KEYS[brush] })
    }
    return { cost: best, presses }
  }

  function pickDistinct(rng, list, count) {
    const pool = list.slice()
    const out = []
    while (out.length < count && pool.length) {
      out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
    }
    return out
  }

  function mirroredPattern(rng, size) {
    // Mostly dark with some colour, mirrored left/right so it reads as a picture.
    const weights = [6, 1, 1, 1, 1, 1, 1, 1]
    const total = weights.reduce((a, b) => a + b, 0)
    const roll = () => {
      let x = rng() * total
      for (let i = 0; i < 8; i += 1) {
        x -= weights[i]
        if (x < 0) return i
      }
      return 0
    }
    const cells = new Array(size * size).fill(0)
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < Math.ceil(size / 2); c += 1) {
        const v = roll()
        cells[r * size + c] = v
        cells[r * size + (size - 1 - c)] = v
      }
    }
    return cells
  }

  /** Up to `count` cells whose plus-shaped areas never touch each other. */
  function pickDisjoint(rng, size, candidates, count) {
    const pool = pickDistinct(rng, candidates, candidates.length)
    const used = new Set()
    const out = []
    for (const cell of pool) {
      if (out.length === count) break
      const area = areaOf(size, cell)
      if (area.some(j => used.has(j))) continue
      area.forEach(j => used.add(j))
      out.push(cell)
    }
    return out
  }

  const popcount = v => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1)

  /**
   * Build a puzzle whose par (true optimum) equals `presses` when possible.
   * spec: {
   *   size, palette, presses, seed,
   *   locked = 0,            number of tiles that can't be tapped
   *   start = "dark",        or "pattern" for a board that starts lit
   *   overlap = "any",       "none": no tile is hit by two presses, so every
   *                          plus shape in the target is plainly visible
   *   requireMix = false,    at least one tile must need two colours at once
   *   useAll = false,        every brush in the palette must be needed
   * }
   */
  function generatePuzzle(spec) {
    const {
      size,
      palette,
      presses,
      locked = 0,
      start = "dark",
      overlap = "any",
      requireMix = false,
      useAll = false,
      seed = 1,
    } = spec
    const rng = mulberry32(seed)
    const n = size * size
    const brushMasks = palette.map(key => MASK[key])
    const all = Array.from({ length: n }, (_, i) => i)
    let fallback = null

    for (let attempt = 0; attempt < 400; attempt += 1) {
      const lockedCells = new Set(pickDistinct(rng, all, locked))
      const pressable = all.map(i => !lockedCells.has(i))
      const startCells = start === "pattern" ? mirroredPattern(rng, size) : new Array(n).fill(0)
      const candidates = all.filter(i => pressable[i])
      // If that many separate shapes won't fit, fall back to allowing overlaps.
      const separate = overlap === "none" && attempt < 200
      const pressCells = separate ? pickDisjoint(rng, size, candidates, presses) : pickDistinct(rng, candidates, presses)
      if (pressCells.length < presses) continue
      const brushes = pressCells.map(() => brushMasks[Math.floor(rng() * brushMasks.length)])
      if (useAll && new Set(brushes).size < Math.min(brushMasks.length, presses)) continue
      let goal = startCells
      pressCells.forEach((cell, k) => {
        goal = applyPress(goal, size, cell, brushes[k])
      })
      if (cellsEqual(goal, startCells)) continue
      if (requireMix && !goal.some((v, i) => popcount(v ^ startCells[i]) >= 2)) continue
      const result = solve(size, startCells, goal, pressable, palette)
      if (!result || result.cost === 0) continue
      const puzzle = {
        size,
        palette: palette.slice(),
        start: startCells,
        goal,
        pressable,
        par: result.cost,
        seed,
      }
      if (result.cost === presses) return puzzle
      if (!fallback || result.cost > fallback.par) fallback = puzzle
    }
    return fallback
  }

  function starsFor(moves, par, hinted) {
    let stars = moves <= par ? 3 : moves <= par + 2 ? 2 : 1
    if (hinted) stars = Math.min(stars, 2)
    return stars
  }

  return {
    KEYS,
    MASK,
    NAMES,
    BRUSH_ORDER,
    mulberry32,
    hashString,
    areaOf,
    applyPress,
    cellsEqual,
    paletteCosts,
    solve,
    generatePuzzle,
    starsFor,
  }
})
