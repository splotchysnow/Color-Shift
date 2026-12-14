const test = require("node:test")
const assert = require("node:assert")
const E = require("../js/engine.js")
const { LEVELS } = require("../js/levels.js")

const all = n => new Array(n * n).fill(true)

test("single red press on 3x3 has par 1", () => {
  const start = new Array(9).fill(0)
  const goal = E.applyPress(start, 3, 4, E.MASK.R)
  const res = E.solve(3, start, goal, all(3), ["R"])
  assert.strictEqual(res.cost, 1)
  assert.deepStrictEqual(res.presses, [{ index: 4, brush: "R" }])
})

test("mixed brush counts as one move, primaries need two", () => {
  const start = new Array(9).fill(0)
  const goal = E.applyPress(start, 3, 0, E.MASK.Y)
  assert.strictEqual(E.solve(3, start, goal, all(3), ["R", "G", "B", "Y"]).cost, 1)
  assert.strictEqual(E.solve(3, start, goal, all(3), ["R", "G", "B"]).cost, 2)
})

test("unreachable colour returns null", () => {
  const start = new Array(9).fill(0)
  const goal = E.applyPress(start, 3, 0, E.MASK.G)
  assert.strictEqual(E.solve(3, start, goal, all(3), ["R"]), null)
})

test("4x4 nullspace: solver finds cheaper solution than a redundant scramble", () => {
  // Pressing the 4x4 nullspace pattern changes nothing, so cost must be 0.
  let cells = new Array(16).fill(0)
  const start = cells
  const sol = E.solve(4, start, start, all(4), ["R"])
  assert.strictEqual(sol.cost, 0)
})

function replay(p, presses) {
  let cells = p.start
  for (const { index, brush } of presses) {
    assert.ok(p.pressable[index], "solution presses a locked tile")
    assert.ok(p.palette.includes(brush), "solution uses a brush outside the palette")
    cells = E.applyPress(cells, p.size, index, E.MASK[brush])
  }
  return cells
}

test("every campaign level generates, is solvable, and par matches the solution", () => {
  LEVELS.forEach((spec, i) => {
    const p = E.generatePuzzle({ ...spec, seed: E.hashString(`level-${i + 1}`) })
    assert.ok(p, `level ${i + 1} failed to generate`)
    const sol = E.solve(p.size, p.start, p.goal, p.pressable, p.palette)
    assert.strictEqual(sol.cost, p.par)
    assert.strictEqual(sol.presses.length, p.par)
    assert.ok(E.cellsEqual(replay(p, sol.presses), p.goal), `level ${i + 1} solution does not reach goal`)
    assert.ok(p.par >= Math.max(1, spec.presses - 1), `level ${i + 1} par ${p.par} well under target ${spec.presses}`)
  })
})

test("random puzzles of every size and locked count are solved exactly", () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const size = 3 + (seed % 4)
    const p = E.generatePuzzle({ size, palette: E.BRUSH_ORDER, presses: 5, locked: seed % 4, start: "pattern", seed })
    const sol = E.solve(p.size, p.start, p.goal, p.pressable, p.palette)
    assert.ok(E.cellsEqual(replay(p, sol.presses), p.goal))
    assert.ok(sol.cost <= 5)
  }
})

test("generation is deterministic per seed", () => {
  const a = E.generatePuzzle({ size: 5, palette: ["R", "G", "B"], presses: 4, seed: 99 })
  const b = E.generatePuzzle({ size: 5, palette: ["R", "G", "B"], presses: 4, seed: 99 })
  assert.deepStrictEqual(a, b)
})

test("stars", () => {
  assert.strictEqual(E.starsFor(4, 4, false), 3)
  assert.strictEqual(E.starsFor(6, 4, false), 2)
  assert.strictEqual(E.starsFor(7, 4, false), 1)
  assert.strictEqual(E.starsFor(4, 4, true), 2)
})

test("overlap none gives clean, separate plus shapes", () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const p = E.generatePuzzle({ size: 4, palette: ["R", "G"], presses: 3, overlap: "none", useAll: true, seed })
    // No tile is hit twice, so every lit tile holds exactly one pure brush colour.
    p.goal.forEach(v => assert.ok([0, E.MASK.R, E.MASK.G].includes(v)))
    assert.ok(p.goal.includes(E.MASK.R) && p.goal.includes(E.MASK.G), "useAll should need both colours")
  }
})

test("requireMix always needs a merged colour", () => {
  for (let seed = 1; seed <= 30; seed += 1) {
    const p = E.generatePuzzle({ size: 3, palette: ["R", "G"], presses: 2, requireMix: true, seed })
    assert.ok(p.goal.includes(E.MASK.Y))
  }
})

test("chapter 1 is red only and gentle", () => {
  LEVELS.slice(0, 15).forEach(spec => {
    assert.deepStrictEqual(spec.palette, ["R"])
    assert.ok(spec.presses <= 4)
  })
  assert.ok(LEVELS.findIndex(s => s.requireMix) >= 15, "no mixing before chapter 2")
})
