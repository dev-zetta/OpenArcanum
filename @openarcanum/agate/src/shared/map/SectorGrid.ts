import SectorCache from './SectorCache'

export interface GridSector {
  id: string
  x: number
  y: number
}
export interface GridMap<Value extends GridSector = GridSector> {
  width: number
  height: number
  isSectorInLoadedRegion?(x: number, y: number): boolean
  loadSector(x: number, y: number): Promise<Value | null | undefined>
}
interface GridCache<Value extends GridSector> {
  get(x: number, y: number): Value | undefined
  add(sector: Value): void
  clear(): void
}

export class SectorGrid<Value extends GridSector = GridSector> {
  declare map: GridMap<Value>
  sectors: (Value | null | undefined)[][] = []
  sectorsInGrid: Value[] = []
  declare cache: GridCache<Value>
  rangeTopLeft: [number, number] = [0, 0]
  rangeBottomRight: [number, number] = [0, 0]
  declare rangeSubX: number
  declare rangeSubY: number

  static get GridWidth(): number {
    return 3
  }
  static get GridHeight(): number {
    return 3
  }

  constructor(map: GridMap<Value>) {
    // The LRU cache stores the sectors loaded by this map.
    this.cache = new SectorCache<Value>(map)
    this.map = map
    this.clear()
    this.rangeSubX = Math.floor(SectorGrid.GridWidth / 2.0)
    this.rangeSubY = Math.floor(SectorGrid.GridHeight / 2.0)
  }

  get(x: number, y: number): Value | null | undefined {
    const xi = x - this.rangeTopLeft[0]
    const yi = y - this.rangeTopLeft[1]
    return xi >= 0 && yi >= 0 && xi < SectorGrid.GridWidth && yi < SectorGrid.GridHeight
      ? this.sectors[yi]![xi]
      : this.cache.get(x, y)
  }

  create(width: number, height: number): void {
    this.sectors = new Array(height)
    for (let y = 0; y < height; y++) this.sectors[y] = new Array(width)
  }

  add(sector: Value): void {
    const { x, y } = sector
    const xi = x - this.rangeTopLeft[0],
      yi = y - this.rangeTopLeft[1]
    if (xi >= 0 && yi >= 0 && xi < SectorGrid.GridWidth && yi < SectorGrid.GridHeight) this.sectors[yi]![xi] = sector
    this.cache.add(sector)
  }

  getAll(): Value[] {
    return this.sectorsInGrid
  }

  async load(x: number, y: number): Promise<void> {
    x -= this.rangeSubX
    y -= this.rangeSubY
    const map = this.map
    const xc = x + SectorGrid.GridWidth
    const yc = y + SectorGrid.GridHeight
    this.rangeTopLeft = [x, y]
    this.rangeBottomRight = [xc, yc]
    this.sectorsInGrid = []
    lll('Grid: Loading sectors', x, xc, y, yc)
    const slots: Array<{ col: number; row: number; promise: Promise<Value | null | undefined> }> = []
    for (let col = y; col < yc; col++) {
      for (let row = x; row < xc; row++) {
        const isOutside =
          col < 0 ||
          row < 0 ||
          row >= map.width ||
          col >= map.height ||
          map.isSectorInLoadedRegion?.(row, col) === false
        if (isOutside) {
          lll('Grid: Is outside', row, col)
          slots.push({ col, row, promise: Promise.resolve(null) })
          continue
        }
        const cached = this.cache.get(row, col)
        if (cached) {
          lll('Using cached sector')
          slots.push({ col, row, promise: Promise.resolve(cached) })
        } else {
          slots.push({
            col,
            row,
            promise: map.loadSector(row, col).then(loaded => {
              if (loaded) {
                this.cache.add(loaded)
                lll('Adding sector to cache')
              } else {
                lll('Unable to load sector', row, col)
              }
              return loaded
            }),
          })
        }
      }
    }
    const resolved = await Promise.all(slots.map(s => s.promise))
    for (let i = 0; i < slots.length; i++) {
      const { col, row } = slots[i]!
      const sector = resolved[i] ?? null
      if (sector) this.sectorsInGrid.push(sector)
      this.sectors[col - y]![row - x] = sector
    }
    lll('sectorsInGrid', this.sectorsInGrid)
  }

  clear(): void {
    this.cache.clear()
    this.create(SectorGrid.GridWidth, SectorGrid.GridHeight)
    this.rangeTopLeft = [0, 0]
    this.rangeBottomRight = [0, 0]
    this.sectorsInGrid = []
  }
}
