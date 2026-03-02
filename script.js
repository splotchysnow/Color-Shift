const board = document.getElementById("board")
const goalBoard = document.getElementById("goalBoard")
const confirmButton = document.getElementById("confirm")
const stepsValue = document.getElementById("steps")
const winOverlay = document.getElementById("winOverlay")
const playAgainButton = document.getElementById("playAgain")
const winStepsValue = document.getElementById("winSteps")

const COLORS = {
  R: "#ef4444",
  G: "#22c55e",
  B: "#3b82f6",
  Y: "#facc15",
  C: "#22d3ee",
  M: "#a855f7",
  W: "#f8fafc",
}

const BASE_KEYS = ["R", "G", "B"]
const ALL_KEYS = Object.keys(COLORS)
const rows = 5
const cols = 6

const MIX_2 = {
  "B+G": "C",
  "B+R": "M",
  "G+R": "Y",
}

const MIX_3 = {
  "B+G+R": "W",
}

let playerTiles = []
let goalTiles = []
const selectedTiles = new Set()
let steps = 0

function randomOf(list) {
  return list[Math.floor(Math.random() * list.length)]
}

function pickDistinct(list, count) {
  const pool = [...list]
  const picked = []
  for (let i = 0; i < count && pool.length > 0; i += 1) {
    const idx = Math.floor(Math.random() * pool.length)
    picked.push(pool.splice(idx, 1)[0])
  }
  return picked
}

function setTileColor(tile, key) {
  tile.dataset.colorKey = key
  tile.style.background = COLORS[key]
  tile.style.borderColor = COLORS[key]
}

function getNeighbors(index) {
  const neighbors = []
  const r = Math.floor(index / cols)
  const c = index % cols

  if (r > 0) neighbors.push(playerTiles[(r - 1) * cols + c])
  if (r < rows - 1) neighbors.push(playerTiles[(r + 1) * cols + c])
  if (c > 0) neighbors.push(playerTiles[r * cols + (c - 1)])
  if (c < cols - 1) neighbors.push(playerTiles[r * cols + (c + 1)])

  return neighbors
}

function mixKeys(keys) {
  const sorted = [...keys].sort().join("+")
  if (keys.length === 2 && MIX_2[sorted]) return MIX_2[sorted]
  if (keys.length === 3 && MIX_3[sorted]) return MIX_3[sorted]
  return randomOf(keys)
}

function rollTile(tile, index) {
  const neighbors = getNeighbors(index)
  if (neighbors.length === 0) return

  const currentKey = tile.dataset.colorKey
  let nextKey = currentKey
  let attempts = 0
  const maxAttempts = 6

  while (nextKey === currentKey && attempts < maxAttempts) {
    const outcome = randomOf(["copy", "mix2", "mix3"])

    if (outcome === "copy") {
      const chosen = randomOf(neighbors)
      nextKey = chosen.dataset.colorKey
      attempts += 1
      continue
    }

    if (outcome === "mix2") {
      const choices = neighbors.length >= 2 ? pickDistinct(neighbors, 2) : [randomOf(neighbors)]
      const keys = choices.map(item => item.dataset.colorKey)
      nextKey = keys.length === 1 ? keys[0] : mixKeys(keys)
      attempts += 1
      continue
    }

    if (outcome === "mix3") {
      if (neighbors.length < 3) {
        const fallback = neighbors.length === 2 ? "mix2" : "copy"
        if (fallback === "copy") {
          const chosen = randomOf(neighbors)
          nextKey = chosen.dataset.colorKey
        } else {
          const choices = pickDistinct(neighbors, 2)
          const keys = choices.map(item => item.dataset.colorKey)
          nextKey = mixKeys(keys)
        }
        attempts += 1
        continue
      }
      const choices = pickDistinct(neighbors, 3)
      const keys = choices.map(item => item.dataset.colorKey)
      nextKey = mixKeys(keys)
      attempts += 1
    }
  }

  setTileColor(tile, nextKey)
}

function updateConfirmState() {
  confirmButton.disabled = selectedTiles.size === 0
}

function toggleSelection(tile) {
  const index = Number(tile.dataset.index)
  if (selectedTiles.has(index)) {
    selectedTiles.delete(index)
    tile.classList.remove("tile--selected")
  } else {
    selectedTiles.add(index)
    tile.classList.add("tile--selected")
  }
  updateConfirmState()
}

function checkWin() {
  if (playerTiles.length !== goalTiles.length) return false
  return playerTiles.every((tile, index) => tile.dataset.colorKey === goalTiles[index].dataset.colorKey)
}

function showWin() {
  winOverlay.classList.add("is-visible")
  winOverlay.setAttribute("aria-hidden", "false")
  confirmButton.disabled = true
  winStepsValue.textContent = String(steps)
}

function hideWin() {
  winOverlay.classList.remove("is-visible")
  winOverlay.setAttribute("aria-hidden", "true")
}

function handleConfirm() {
  if (selectedTiles.size === 0) return
  const indices = Array.from(selectedTiles)
  selectedTiles.clear()

  indices.forEach(index => {
    const tile = playerTiles[index]
    tile.classList.remove("tile--selected")
    rollTile(tile, index)
  })

  steps += 1
  stepsValue.textContent = String(steps)
  updateConfirmState()

  if (checkWin()) {
    showWin()
  }
}

function buildGrid(rows, cols, container, isInteractive, isRandomized, fixedKey, randomKeys = BASE_KEYS) {
  container.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`
  container.innerHTML = ""

  const tiles = []

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const tile = document.createElement("button")
      tile.type = "button"
      tile.className = "tile"
      tile.dataset.index = String(r * cols + c)
      tile.setAttribute("aria-label", `Tile ${r + 1}, ${c + 1}`)

      const startingKey = fixedKey
        ? fixedKey
        : isRandomized
          ? randomOf(randomKeys)
          : BASE_KEYS[Math.min(BASE_KEYS.length - 1, Math.floor((c / cols) * BASE_KEYS.length))]

      setTileColor(tile, startingKey)

      if (isInteractive) {
        tile.addEventListener("click", () => toggleSelection(tile))
      } else {
        tile.disabled = true
        tile.style.cursor = "default"
      }

      container.appendChild(tile)
      tiles.push(tile)
    }
  }

  return tiles
}

function resetGame() {
  selectedTiles.clear()
  steps = 0
  stepsValue.textContent = "0"
  hideWin()

  playerTiles = buildGrid(rows, cols, board, true, false)
  goalTiles = buildGrid(rows, cols, goalBoard, false, true, null, ALL_KEYS)
  updateConfirmState()
}

confirmButton.addEventListener("click", handleConfirm)
playAgainButton.addEventListener("click", resetGame)

resetGame()
