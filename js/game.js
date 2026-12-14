;(function () {
  const E = window.ColorShiftEngine
  const { LEVELS, dailySpec, endlessSpec } = window.ColorShiftLevels
  const SFX = window.ColorShiftAudio

  const HEX = {
    K: "#121a2f",
    R: "#ff4b5c",
    G: "#36d67e",
    B: "#4a7dff",
    Y: "#ffd84a",
    C: "#40e0f0",
    M: "#d462ff",
    W: "#f6f8ff",
  }
  const LIGHT_BG = new Set(["G", "Y", "C", "W"])
  const STORE_KEY = "colorshift-v2"
  const LOCK_SVG =
    '<svg class="tile__lock" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z"/></svg>'

  const $ = id => document.getElementById(id)
  const el = {
    screens: {
      menu: $("menuScreen"),
      levels: $("levelsScreen"),
      game: $("gameScreen"),
    },
    board: $("board"),
    goalBoard: $("goalBoard"),
    palette: $("palette"),
    title: $("gameTitle"),
    parStars: $("parStars"),
    moves: $("movesValue"),
    par: $("parValue"),
    match: $("matchValue"),
    tip: $("tip"),
    undo: $("undoBtn"),
    restart: $("restartBtn"),
    hint: $("hintBtn"),
    levelGrid: $("levelGrid"),
    levelsStars: $("levelsStars"),
    menuStars: $("menuStars"),
    dailyNote: $("dailyNote"),
    endlessNote: $("endlessNote"),
    winModal: $("winModal"),
    winTitle: $("winTitle"),
    winStars: $("winStars"),
    winDetail: $("winDetail"),
    winExtra: $("winExtra"),
    next: $("nextBtn"),
    share: $("shareBtn"),
    howModal: $("howModal"),
    labelsToggle: $("labelsToggle"),
    soundToggle: $("soundToggle"),
    toast: $("toast"),
    confetti: $("confetti"),
  }

  // ---------------------------------------------------------------- save data
  function loadSave() {
    const fallback = {
      levels: {},
      daily: {},
      endless: { round: 1, best: 0 },
      settings: { sound: true, labels: false },
      seenHow: false,
    }
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null")
      if (!raw || typeof raw !== "object") return fallback
      return {
        ...fallback,
        ...raw,
        endless: { ...fallback.endless, ...raw.endless },
        settings: { ...fallback.settings, ...raw.settings },
      }
    } catch {
      return fallback
    }
  }

  const save = loadSave()
  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(save))
    } catch {
      /* storage may be unavailable (private mode); progress just won't persist */
    }
  }

  function totalStars() {
    return Object.values(save.levels).reduce((sum, rec) => sum + (rec.stars || 0), 0)
  }

  function isUnlocked(levelIndex) {
    return levelIndex === 0 || Boolean(save.levels[levelIndex])
  }

  function todayKey() {
    const d = new Date()
    const pad = v => String(v).padStart(2, "0")
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }

  // ---------------------------------------------------------------- screens
  function showScreen(name) {
    Object.entries(el.screens).forEach(([key, node]) => node.classList.toggle("is-active", key === name))
    current.screen = name
    if (name === "menu") renderMenu()
    if (name === "levels") renderLevelSelect()
  }

  function openModal(node) {
    node.classList.add("is-open")
    node.setAttribute("aria-hidden", "false")
    const focusable = node.querySelector(".btn--primary")
    if (focusable) setTimeout(() => focusable.focus(), 50)
  }

  function closeModal(node) {
    node.classList.remove("is-open")
    node.setAttribute("aria-hidden", "true")
  }

  let toastTimer = 0
  function toast(text) {
    el.toast.textContent = text
    el.toast.classList.add("is-visible")
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => el.toast.classList.remove("is-visible"), 1800)
  }

  function renderMenu() {
    const stars = totalStars()
    const max = LEVELS.length * 3
    el.menuStars.textContent = `★ ${stars} / ${max}`
    const daily = save.daily[todayKey()]
    el.dailyNote.textContent = daily ? `Solved today · ${"★".repeat(daily.stars)}` : "A new puzzle every day"
    el.endlessNote.textContent = save.endless.best ? `Best: round ${save.endless.best}` : "How far can you go?"
  }

  function renderLevelSelect() {
    el.levelGrid.innerHTML = ""
    el.levelsStars.textContent = `★ ${totalStars()} / ${LEVELS.length * 3}`
    let nextMarked = false
    LEVELS.forEach((spec, i) => {
      const rec = save.levels[i + 1]
      const btn = document.createElement("button")
      btn.className = "level"
      btn.disabled = !isUnlocked(i)
      const stars = rec ? rec.stars : 0
      btn.innerHTML = `
        <span class="level__size">${spec.size}×${spec.size}</span>
        <span class="level__num">${i + 1}</span>
        <span class="level__stars">${[1, 2, 3].map(s => `<span class="${s <= stars ? "on" : ""}">★</span>`).join("")}</span>`
      btn.setAttribute("aria-label", `Level ${i + 1}${btn.disabled ? ", locked" : `, ${stars} stars`}`)
      if (!rec && !btn.disabled && !nextMarked) {
        btn.classList.add("level--next")
        nextMarked = true
      }
      btn.addEventListener("click", () => startLevel(i))
      el.levelGrid.appendChild(btn)
    })
  }

  // ---------------------------------------------------------------- game state
  const current = {
    screen: "menu",
    mode: null, // "campaign" | "daily" | "endless"
    levelIndex: 0,
    puzzle: null,
    cells: [],
    history: [],
    moves: 0,
    hinted: false,
    brush: "R",
    won: false,
    hoverIndex: null,
    hintIndex: null,
    tiles: [],
    lastStars: 3,
  }

  function startLevel(index) {
    const spec = LEVELS[index]
    current.mode = "campaign"
    current.levelIndex = index
    const puzzle = E.generatePuzzle({ ...spec, seed: E.hashString(`level-${index + 1}`) })
    loadPuzzle(puzzle, `Level ${index + 1}`, spec.tip || "")
  }

  function startDaily() {
    const key = todayKey()
    const spec = dailySpec(key)
    current.mode = "daily"
    const puzzle = E.generatePuzzle({ ...spec, seed: E.hashString(spec.key) })
    loadPuzzle(puzzle, "Daily Puzzle", `${key} · same puzzle for everyone today`)
  }

  function startEndless() {
    const round = save.endless.round
    current.mode = "endless"
    const spec = endlessSpec(round)
    const seed = E.hashString(`endless-${round}-${save.endless.runSeed || 0}`)
    const puzzle = E.generatePuzzle({ ...spec, seed })
    loadPuzzle(puzzle, `Endless · Round ${round}`, round === 1 ? "Each round gets a little harder." : "")
  }

  function loadPuzzle(puzzle, title, tip) {
    current.puzzle = puzzle
    current.cells = puzzle.start.slice()
    current.history = []
    current.moves = 0
    current.hinted = false
    current.won = false
    current.hintIndex = null
    current.lastStars = 3
    if (!puzzle.palette.includes(current.brush)) current.brush = puzzle.palette[0]

    el.title.textContent = title
    el.tip.textContent = tip
    el.tip.classList.remove("is-new")
    void el.tip.offsetWidth
    if (tip) el.tip.classList.add("is-new")
    el.board.classList.remove("is-won")

    buildBoard()
    buildGoal()
    buildPalette()
    closeModal(el.winModal)
    showScreen("game")
    render()
  }

  function buildBoard() {
    const { size, pressable } = current.puzzle
    el.board.style.setProperty("--n", size)
    el.board.innerHTML = ""
    current.tiles = []
    const centre = (size - 1) / 2
    for (let i = 0; i < size * size; i += 1) {
      const tile = document.createElement("button")
      tile.type = "button"
      tile.className = "tile"
      tile.setAttribute("role", "gridcell")
      const r = Math.floor(i / size)
      const c = i % size
      tile.style.setProperty("--d", Math.round(Math.hypot(r - centre, c - centre) * 2))
      tile.innerHTML = `<span class="tile__target"></span><span class="tile__label"></span>${pressable[i] ? "" : LOCK_SVG}`
      if (!pressable[i]) tile.classList.add("is-locked")
      tile.addEventListener("click", () => press(i))
      tile.addEventListener("pointerenter", e => {
        if (e.pointerType === "mouse") {
          current.hoverIndex = i
          renderPreview()
        }
      })
      tile.addEventListener("pointerleave", () => {
        if (current.hoverIndex === i) {
          current.hoverIndex = null
          renderPreview()
        }
      })
      tile.addEventListener("animationend", ev => {
        if (ev.animationName === "pulse") tile.classList.remove("pulse")
        if (ev.animationName === "shake") tile.classList.remove("shake")
      })
      el.board.appendChild(tile)
      current.tiles.push(tile)
    }
  }

  function paintTile(tile, mask) {
    const key = E.KEYS[mask]
    tile.style.setProperty("--c", HEX[key])
    tile.classList.toggle("is-dark", mask === 0)
    tile.classList.toggle("is-lit", mask !== 0)
    tile.classList.toggle("on-light", LIGHT_BG.has(key))
    const label = tile.querySelector(".tile__label")
    if (label) label.textContent = mask === 0 ? "" : key
  }

  function buildGoal() {
    const { size, goal } = current.puzzle
    el.goalBoard.style.setProperty("--n", size)
    el.goalBoard.innerHTML = ""
    goal.forEach(mask => {
      const t = document.createElement("div")
      t.className = "tile"
      paintTile(t, mask)
      el.goalBoard.appendChild(t)
    })
  }

  function buildPalette() {
    el.palette.innerHTML = ""
    current.puzzle.palette.forEach((key, i) => {
      const b = document.createElement("button")
      b.type = "button"
      b.className = "brush"
      b.dataset.key = key
      b.setAttribute("role", "radio")
      b.setAttribute("aria-label", `${E.NAMES[key]} light`)
      b.title = `${E.NAMES[key]} (${i + 1})`
      b.style.setProperty("--c", HEX[key])
      if (LIGHT_BG.has(key)) b.classList.add("on-light")
      b.innerHTML = `<span class="brush__label">${key}</span><span class="brush__key">${i + 1}</span>`
      b.addEventListener("click", () => selectBrush(key))
      el.palette.appendChild(b)
    })
    // With a single brush there is nothing to choose.
    el.palette.style.visibility = current.puzzle.palette.length > 1 ? "visible" : "hidden"
  }

  function selectBrush(key, silent) {
    if (!current.puzzle || !current.puzzle.palette.includes(key)) return
    current.brush = key
    if (!silent) SFX.select(E.MASK[key])
    renderPalette()
    renderPreview()
  }

  // ---------------------------------------------------------------- rendering
  function render() {
    const { goal } = current.puzzle
    let matched = 0
    current.tiles.forEach((tile, i) => {
      const mask = current.cells[i]
      paintTile(tile, mask)
      const isMatch = mask === goal[i]
      if (isMatch) matched += 1
      tile.classList.toggle("is-match", isMatch)
      const target = tile.querySelector(".tile__target")
      target.style.setProperty("--t", HEX[E.KEYS[goal[i]]])
      target.classList.toggle("is-dark-target", goal[i] === 0)
      tile.classList.toggle("is-hint", current.hintIndex === i)
      tile.setAttribute(
        "aria-label",
        `${E.NAMES[E.KEYS[mask]]}, target ${E.NAMES[E.KEYS[goal[i]]]}${current.puzzle.pressable[i] ? "" : ", locked"}`
      )
    })

    const par = current.puzzle.par
    el.moves.textContent = current.moves
    el.moves.classList.toggle("is-over", current.moves > par)
    el.par.textContent = par
    el.match.textContent = `${matched}/${goal.length}`
    el.undo.disabled = current.history.length === 0 || current.won
    el.restart.disabled = current.moves === 0 && current.history.length === 0
    el.hint.disabled = current.won

    // Stars still achievable: optimistic, assumes you play perfectly from here.
    const remaining = current.won ? 0 : E.solve(current.puzzle.size, current.cells, goal, current.puzzle.pressable, current.puzzle.palette).cost
    const stars = E.starsFor(current.moves + remaining, par, current.hinted)
    el.parStars.innerHTML = [1, 2, 3]
      .map(s => {
        const cls = s <= stars ? "on" : s <= current.lastStars ? "lost" : ""
        return `<span class="${cls}">★</span>`
      })
      .join("")
    el.parStars.title = `${stars} star${stars === 1 ? "" : "s"} still possible`
    current.lastStars = stars

    renderPalette()
    renderPreview()
  }

  function renderPalette() {
    el.palette.querySelectorAll(".brush").forEach(b => {
      const on = b.dataset.key === current.brush
      b.classList.toggle("is-selected", on)
      b.setAttribute("aria-checked", String(on))
    })
  }

  function renderPreview() {
    current.tiles.forEach(t => t.classList.remove("is-preview"))
    const i = current.hoverIndex
    if (i === null || current.won || !current.puzzle.pressable[i]) return
    const mask = E.MASK[current.brush]
    for (const j of E.areaOf(current.puzzle.size, i)) {
      const tile = current.tiles[j]
      tile.style.setProperty("--p", HEX[E.KEYS[current.cells[j] ^ mask]])
      tile.classList.add("is-preview")
    }
  }

  function retrigger(tile, cls) {
    tile.classList.remove(cls)
    void tile.offsetWidth
    tile.classList.add(cls)
  }

  // ---------------------------------------------------------------- actions
  function press(index) {
    if (current.won || !current.puzzle) return
    const { size, pressable, goal } = current.puzzle
    if (!pressable[index]) {
      SFX.blocked()
      retrigger(current.tiles[index], "shake")
      return
    }
    const mask = E.MASK[current.brush]
    const before = countMatches(current.cells, goal)
    current.history.push(current.cells)
    current.cells = E.applyPress(current.cells, size, index, mask)
    current.moves += 1
    current.hintIndex = null
    const after = countMatches(current.cells, goal)
    SFX.press(mask, Math.max(0, after - before))

    E.areaOf(size, index).forEach((j, k) => {
      const tile = current.tiles[j]
      tile.style.setProperty("--delay", `${k === 0 ? 0 : 50}ms`)
      retrigger(tile, "pulse")
    })

    if (E.cellsEqual(current.cells, goal)) {
      current.won = true
      render()
      onWin()
      return
    }
    render()
  }

  function countMatches(cells, goal) {
    let n = 0
    for (let i = 0; i < cells.length; i += 1) if (cells[i] === goal[i]) n += 1
    return n
  }

  function undo() {
    if (!current.history.length || current.won) return
    current.cells = current.history.pop()
    current.moves = Math.max(0, current.moves - 1)
    current.hintIndex = null
    SFX.undo()
    render()
  }

  function restart() {
    if (!current.puzzle) return
    current.cells = current.puzzle.start.slice()
    current.history = []
    current.moves = 0
    current.won = false
    current.hintIndex = null
    el.board.classList.remove("is-won")
    render()
  }

  function hint() {
    if (current.won || !current.puzzle) return
    const { size, goal, pressable, palette } = current.puzzle
    const sol = E.solve(size, current.cells, goal, pressable, palette)
    if (!sol || !sol.presses.length) return
    // Prefer a hint that uses the brush already selected, so it reads naturally.
    const step = sol.presses.find(p => p.brush === current.brush) || sol.presses[0]
    if (!current.hinted) toast("Hint used — this level is capped at ★★")
    current.hinted = true
    current.hintIndex = step.index
    selectBrush(step.brush, true)
    SFX.hint()
    render()
  }

  // ---------------------------------------------------------------- winning
  function onWin() {
    const { par } = current.puzzle
    const stars = E.starsFor(current.moves, par, current.hinted)
    el.board.classList.add("is-won")
    SFX.win(stars)

    let extra = ""
    let nextLabel = "Next"
    el.share.hidden = true

    if (current.mode === "campaign") {
      const id = current.levelIndex + 1
      const prev = save.levels[id]
      const improved = !prev || stars > prev.stars || current.moves < prev.best
      save.levels[id] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        best: Math.min(current.moves, prev ? prev.best : Infinity),
      }
      if (prev && improved) extra = "New personal best!"
      if (id === LEVELS.length) {
        extra = "You finished every level!"
        nextLabel = "Levels"
      }
      if (id < LEVELS.length && LEVELS[id].tip && !save.levels[id + 1]) extra = extra || "Next level introduces something new."
    } else if (current.mode === "daily") {
      const key = todayKey()
      const prev = save.daily[key]
      save.daily[key] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        best: Math.min(current.moves, prev ? prev.best : Infinity),
      }
      extra = "Come back tomorrow for a new puzzle."
      nextLabel = "Menu"
      el.share.hidden = false
    } else if (current.mode === "endless") {
      const round = save.endless.round
      save.endless.best = Math.max(save.endless.best, round)
      save.endless.round = round + 1
      extra = `Round ${round} cleared.`
      nextLabel = `Round ${round + 1}`
    }
    persist()

    el.winTitle.textContent = stars === 3 ? (current.moves < par ? "Better than par?!" : "Perfect!") : stars === 2 ? "Nice!" : "Solved!"
    el.winStars.innerHTML = [1, 2, 3]
      .map((s, i) => `<span class="${s <= stars ? "on" : ""}" style="animation-delay:${200 + i * 160}ms">★</span>`)
      .join("")
    const overBy = current.moves - par
    el.winDetail.textContent =
      overBy <= 0 ? `${current.moves} moves — right on par.` : `${current.moves} moves · par is ${par} (${overBy} over)`
    if (current.hinted) extra = (extra ? extra + " " : "") + "Solve without hints for ★★★."
    el.winExtra.textContent = extra
    el.next.textContent = nextLabel
    current.lastWin = { stars, moves: current.moves, par }

    setTimeout(() => {
      if (!current.won) return
      openModal(el.winModal)
      confetti(stars)
    }, 650)
  }

  function nextFromWin() {
    closeModal(el.winModal)
    if (current.mode === "campaign") {
      const next = current.levelIndex + 1
      if (next < LEVELS.length) startLevel(next)
      else showScreen("levels")
    } else if (current.mode === "daily") {
      showScreen("menu")
    } else {
      startEndless()
    }
  }

  function replay() {
    closeModal(el.winModal)
    if (current.mode === "endless") {
      // Replaying the round you just cleared.
      save.endless.round = Math.max(1, save.endless.round - 1)
      persist()
    }
    restart()
  }

  async function shareDaily() {
    const { stars, moves, par } = current.lastWin
    const text = `Color Shift daily ${todayKey()}\n${"★".repeat(stars)}${"☆".repeat(3 - stars)}  ${moves} moves (par ${par})`
    try {
      await navigator.clipboard.writeText(text)
      toast("Copied to clipboard")
    } catch {
      toast(text.replace("\n", " · "))
    }
  }

  // ---------------------------------------------------------------- confetti
  function confetti(stars) {
    const canvas = el.confetti
    const ctx = canvas.getContext("2d")
    const dpr = window.devicePixelRatio || 1
    canvas.width = innerWidth * dpr
    canvas.height = innerHeight * dpr
    ctx.scale(dpr, dpr)
    const colours = Object.values(HEX).slice(1)
    const parts = Array.from({ length: 40 + stars * 30 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 120,
      y: innerHeight / 2 - 40,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 14 - 4,
      r: 3 + Math.random() * 4,
      c: colours[Math.floor(Math.random() * colours.length)],
      spin: Math.random() * Math.PI,
    }))
    const t0 = performance.now()
    function frame(t) {
      const dt = Math.min(2, (t - (frame.last || t)) / 16.7)
      frame.last = t
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      parts.forEach(p => {
        p.vy += 0.35 * dt
        p.vx *= 0.99
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.spin += 0.2 * dt
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.spin)
        ctx.fillStyle = p.c
        ctx.globalAlpha = Math.max(0, 1 - (t - t0) / 2200)
        ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r)
        ctx.restore()
      })
      if (t - t0 < 2200) requestAnimationFrame(frame)
      else ctx.clearRect(0, 0, innerWidth, innerHeight)
    }
    requestAnimationFrame(frame)
  }

  // ---------------------------------------------------------------- how-to demos
  function miniBoard(size, cells, targets) {
    const b = document.createElement("div")
    b.className = "board"
    b.style.setProperty("--n", size)
    cells.forEach((mask, i) => {
      const t = document.createElement("div")
      t.className = "tile"
      paintTile(t, mask)
      if (targets) {
        const dot = document.createElement("span")
        dot.className = "tile__target"
        dot.style.setProperty("--t", HEX[E.KEYS[targets[i]]])
        if (targets[i] === 0) dot.classList.add("is-dark-target")
        t.appendChild(dot)
        if (targets[i] === mask) t.classList.add("is-match")
      }
      b.appendChild(t)
    })
    return b
  }

  function eq(parts) {
    return '<div class="eq">' + parts
      .map(p => (HEX[p] ? `<i class="${p === "K" ? "dark" : ""}" style="background:${HEX[p]}"></i>` : `<span>${p}</span>`))
      .join("") + "</div>"
  }

  function buildHowTo() {
    $("demoSpread").appendChild(miniBoard(3, E.applyPress(new Array(9).fill(0), 3, 4, E.MASK.R)))
    $("demoMix").innerHTML = eq(["R", "+", "G", "=", "Y"]) + eq(["G", "+", "B", "=", "C"]) + eq(["R", "+", "B", "=", "M"])
    $("demoCancel").innerHTML = eq(["Y", "+", "R", "=", "G"]) + eq(["R", "+", "R", "=", "K"])
    $("demoTarget").appendChild(miniBoard(3, [1, 0, 0, 1, 1, 0, 0, 0, 0], [1, 2, 0, 1, 3, 2, 0, 2, 0]))
  }

  // ---------------------------------------------------------------- settings
  function applySettings() {
    document.body.classList.toggle("show-labels", save.settings.labels)
    el.labelsToggle.setAttribute("aria-pressed", String(save.settings.labels))
    el.soundToggle.setAttribute("aria-pressed", String(save.settings.sound))
    SFX.setEnabled(save.settings.sound)
  }

  function toggleSetting(name) {
    save.settings[name] = !save.settings[name]
    persist()
    applySettings()
    if (name === "labels") toast(save.settings.labels ? "Colour letters on" : "Colour letters off")
    if (name === "sound") toast(save.settings.sound ? "Sound on" : "Sound off")
  }

  // ---------------------------------------------------------------- wiring
  $("playBtn").addEventListener("click", () => {
    if (!save.seenHow) {
      save.seenHow = true
      persist()
      openModal(el.howModal)
      el.howModal.dataset.then = "levels"
      return
    }
    showScreen("levels")
  })
  $("dailyBtn").addEventListener("click", startDaily)
  $("endlessBtn").addEventListener("click", startEndless)
  $("howBtn").addEventListener("click", () => openModal(el.howModal))
  $("howClose").addEventListener("click", () => {
    closeModal(el.howModal)
    if (el.howModal.dataset.then === "levels") {
      delete el.howModal.dataset.then
      startLevel(0)
    }
  })
  $("levelsBack").addEventListener("click", () => showScreen("menu"))
  $("gameBack").addEventListener("click", goBack)
  el.undo.addEventListener("click", undo)
  el.restart.addEventListener("click", restart)
  el.hint.addEventListener("click", hint)
  el.next.addEventListener("click", nextFromWin)
  $("replayBtn").addEventListener("click", replay)
  $("winMenuBtn").addEventListener("click", () => {
    closeModal(el.winModal)
    showScreen(current.mode === "campaign" ? "levels" : "menu")
  })
  el.share.addEventListener("click", shareDaily)
  el.labelsToggle.addEventListener("click", () => toggleSetting("labels"))
  el.soundToggle.addEventListener("click", () => toggleSetting("sound"))

  function goBack() {
    if (el.howModal.classList.contains("is-open")) return closeModal(el.howModal)
    if (el.winModal.classList.contains("is-open")) {
      closeModal(el.winModal)
      return showScreen(current.mode === "campaign" ? "levels" : "menu")
    }
    if (current.screen === "game") return showScreen(current.mode === "campaign" ? "levels" : "menu")
    if (current.screen === "levels") return showScreen("menu")
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") return goBack()
    if (current.screen !== "game" || el.winModal.classList.contains("is-open") || el.howModal.classList.contains("is-open")) {
      return
    }
    const k = e.key.toLowerCase()
    if (/^[1-7]$/.test(k)) {
      const key = current.puzzle.palette[Number(k) - 1]
      if (key) selectBrush(key)
    } else if (k === "z" || k === "backspace" || k === "u") {
      e.preventDefault()
      undo()
    } else if (k === "r" && !e.ctrlKey && !e.metaKey) {
      restart()
    } else if (k === "h") {
      hint()
    } else if (k === "l") {
      toggleSetting("labels")
    } else if (k === "m") {
      toggleSetting("sound")
    }
  })

  // Right-click cycles brushes: fast for mouse players.
  el.board.addEventListener("contextmenu", e => {
    e.preventDefault()
    const pal = current.puzzle.palette
    selectBrush(pal[(pal.indexOf(current.brush) + 1) % pal.length])
  })

  applySettings()
  buildHowTo()
  showScreen("menu")

  // Expose for debugging and automated tests.
  window.ColorShiftGame = { current, startLevel, startDaily, startEndless, press, save }
})()
