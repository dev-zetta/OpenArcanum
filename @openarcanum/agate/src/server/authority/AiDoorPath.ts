import { integer, validPosition, samePosition, type AuthorityMap, type Position } from './AuthorityTypes'

/** A bounded read-only A* query. Potential closed doors are cardinal edges only:
 * opening permission never makes their corners, collision or diagonals clear.
 * An arrival radius searches all clear cells in the Chebyshev goal region in
 * one query, including when the logical waypoint itself is blocked. */
export function findAiDoorPath(
  map: AuthorityMap,
  origin: Position,
  target: Position,
  canPlan: (x: number, y: number) => boolean,
  arrivalRadius = 0,
  canTraverse: (x: number, y: number) => boolean = () => true,
): Position[] {
  const width = map.width * 64,
    height = map.height * 64
  const inBounds = (point: Position) => point[0] >= 0 && point[1] >= 0 && point[0] < width && point[1] < height
  if (
    !validPosition(origin) ||
    !validPosition(target) ||
    !inBounds(origin) ||
    !inBounds(target) ||
    !integer(arrivalRadius) ||
    arrivalRadius < 0 ||
    arrivalRadius > 3 ||
    !canTraverse(...origin)
  )
    return []
  if (samePosition(origin, target)) return [[...origin]]
  const margin = Math.max(8, Math.ceil(Math.max(Math.abs(origin[0] - target[0]), Math.abs(origin[1] - target[1])) / 2))
  const left = Math.max(0, Math.min(origin[0], target[0]) - margin),
    top = Math.max(0, Math.min(origin[1], target[1]) - margin)
  const right = Math.min(width - 1, Math.max(origin[0], target[0]) + margin),
    bottom = Math.min(height - 1, Math.max(origin[1], target[1]) + margin)
  const columns = right - left + 1,
    count = columns * (bottom - top + 1)
  if (count > 16384) return []
  const index = (x: number, y: number) => (y - top) * columns + x - left
  const point = (id: number): Position => [(id % columns) + left, Math.floor(id / columns) + top]
  const start = index(...origin),
    end = index(...target),
    clear = new Uint8Array(count),
    walkable = new Uint8Array(count)
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const id = index(x, y),
        tile = map.getTile(x, y)
      // Hosts cannot turn void or explicitly blocked terrain into a portal edge.
      if (!tile?.type || tile.blocked || !canTraverse(x, y)) continue
      clear[id] = Number(!map.isTileBlocked(x, y))
      walkable[id] = Number(clear[id] === 1 || canPlan(x, y))
    }
  clear[start] = 1
  walkable[start] = 1
  if (arrivalRadius === 0 && !walkable[end]) return []
  const cost = new Float64Array(count).fill(Infinity),
    parent = new Int32Array(count).fill(-1),
    closed = new Uint8Array(count)
  const heuristic = (id: number) => {
    const at = point(id),
      dx = Math.max(0, Math.abs(at[0] - target[0]) - arrivalRadius),
      dy = Math.max(0, Math.abs(at[1] - target[1]) - arrivalRadius)
    return 10 * Math.max(dx, dy) + 4 * Math.min(dx, dy)
  }
  interface Entry {
    id: number
    cost: number
    score: number
    order: number
  }
  const heap: Entry[] = []
  let order = 0
  const less = (a: Entry, b: Entry) => a.score < b.score || (a.score === b.score && a.order < b.order)
  const push = (entry: Entry) => {
    let child = heap.length
    heap.push(entry)
    while (child) {
      const parent = (child - 1) >> 1
      if (!less(entry, heap[parent])) break
      heap[child] = heap[parent]
      child = parent
    }
    heap[child] = entry
  }
  const pop = () => {
    const result = heap[0],
      last = heap.pop()!
    if (heap.length) {
      let at = 0
      while (at * 2 + 1 < heap.length) {
        let next = at * 2 + 1
        if (next + 1 < heap.length && less(heap[next + 1], heap[next])) next++
        if (!less(heap[next], last)) break
        heap[at] = heap[next]
        at = next
      }
      heap[at] = last
    }
    return result
  }
  cost[start] = 0
  push({ id: start, cost: 0, score: heuristic(start), order: order++ })
  const directions = [
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const
  while (heap.length) {
    const current = pop()
    if (closed[current.id] || current.cost !== cost[current.id]) continue
    const currentPoint = point(current.id)
    if (
      (current.id === end && arrivalRadius === 0) ||
      (arrivalRadius > 0 &&
        clear[current.id] === 1 &&
        Math.max(Math.abs(currentPoint[0] - target[0]), Math.abs(currentPoint[1] - target[1])) <= arrivalRadius)
    ) {
      const result: Position[] = []
      for (let id = current.id; id !== -1; id = parent[id]) {
        result.push(point(id))
        if (result.length > 128) return []
      }
      return result.reverse()
    }
    closed[current.id] = 1
    const [x, y] = point(current.id)
    for (const [dx, dy] of directions) {
      const nx = x + dx,
        ny = y + dy
      if (nx < left || ny < top || nx > right || ny > bottom) continue
      const next = index(nx, ny),
        diagonal = dx !== 0 && dy !== 0
      if (
        closed[next] ||
        !walkable[next] ||
        (diagonal && (!clear[next] || !clear[index(nx, y)] || !clear[index(x, ny)]))
      )
        continue
      const nextCost = current.cost + (diagonal ? 14 : 10)
      if (nextCost >= cost[next]) continue
      cost[next] = nextCost
      parent[next] = current.id
      push({ id: next, cost: nextCost, score: nextCost + heuristic(next), order: order++ })
    }
  }
  return []
}
