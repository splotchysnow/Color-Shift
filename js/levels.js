/* Campaign: each level introduces at most one new idea. */
;(function (root, factory) {
  const api = factory()
  if (typeof module === "object" && module.exports) module.exports = api
  else root.ColorShiftLevels = api
})(typeof self !== "undefined" ? self : this, function () {
  const RGB = ["R", "G", "B"]
  const MIXED = ["Y", "C", "M"]
  const ALL = ["R", "G", "B", "Y", "C", "M", "W"]

  const LEVELS = [
    { size: 3, palette: ["R"], presses: 1, tip: "Tap a tile. Red light lands on it and its 4 neighbours." },
    { size: 3, palette: ["R"], presses: 2, tip: "Make every tile match the little target dot in its corner." },
    { size: 3, palette: ["R"], presses: 3, tip: "Shining red on a red tile turns it dark again." },
    { size: 3, palette: ["R", "G"], presses: 2, tip: "New colour! Red light + green light = yellow." },
    { size: 3, palette: ["R", "G"], presses: 3, tip: "Pick a brush below, or press 1–2 on the keyboard." },
    { size: 3, palette: RGB, presses: 3, tip: "Blue joins in. Green + blue = cyan, red + blue = magenta." },
    { size: 4, palette: RGB, presses: 3, tip: "Bigger board. Hit par to earn all three stars." },
    { size: 4, palette: RGB, presses: 4 },
    { size: 3, palette: [...RGB, ...MIXED], presses: 3, tip: "Mixed brushes shine two colours in a single move." },
    { size: 4, palette: [...RGB, ...MIXED], presses: 4 },
    { size: 4, palette: ALL, presses: 4, tip: "White light carries all three colours at once." },
    { size: 4, palette: ALL, presses: 5, start: "pattern", tip: "This board starts lit. Only the difference matters." },
    { size: 5, palette: RGB, presses: 4, tip: "Primaries only. A yellow tile now costs two moves — plan around it." },
    { size: 5, palette: ALL, presses: 5 },
    { size: 4, palette: ALL, presses: 5, locked: 2, tip: "Locked tiles can't be tapped, but light still reaches them." },
    { size: 5, palette: ALL, presses: 6, locked: 2 },
    { size: 5, palette: MIXED, presses: 5, tip: "Only mixed light. How do you make pure red now?" },
    { size: 5, palette: ALL, presses: 7, start: "pattern" },
    { size: 6, palette: ALL, presses: 6 },
    { size: 6, palette: RGB, presses: 6, start: "pattern" },
    { size: 5, palette: ALL, presses: 7, locked: 3 },
    { size: 6, palette: ALL, presses: 7, locked: 3, start: "pattern" },
    { size: 6, palette: MIXED, presses: 7, locked: 2 },
    { size: 6, palette: ALL, presses: 9, locked: 4, start: "pattern", tip: "Final level. Good luck." },
  ]

  function dailySpec(dateKey) {
    return { size: 5, palette: ALL, presses: 6, locked: 2, start: "pattern", key: `daily-${dateKey}` }
  }

  function endlessSpec(round) {
    const size = Math.min(6, 3 + Math.floor((round - 1) / 3))
    const presses = Math.min(10, 2 + Math.floor((round - 1) / 2))
    const palette = round % 4 === 0 ? RGB : round % 5 === 0 ? MIXED : ALL
    const locked = round >= 6 ? Math.min(4, Math.floor((round - 3) / 3)) : 0
    const start = round >= 4 && round % 2 === 0 ? "pattern" : "dark"
    return { size, palette, presses, locked, start }
  }

  return { LEVELS, dailySpec, endlessSpec, ALL }
})
