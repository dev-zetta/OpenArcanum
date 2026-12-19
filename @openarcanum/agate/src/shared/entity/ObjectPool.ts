/** Reuses objects with an init method while retaining their constructor and
 * initialization parameter types. The historical aquire spelling is public. */
type InitParameter<T> = T extends { init(parameter: infer P, ...rest: never[]): unknown } ? P : never
export default class ObjectPool<T extends object, C extends unknown[] = []> {
  freeList: T[] = []
  readonly #discarded = new WeakSet<T>()
  count = 0
  T: new (
    ...parameters: C
  ) => T
  constructParams: C
  constructor(Constructor: new (...parameters: C) => T, ...parameters: C) {
    this.T = Constructor
    this.constructParams = parameters
    this.expand(100)
  }
  aquire(parameters: InitParameter<T>): T {
    let item: T
    do {
      if (!this.freeList.length) this.expand(Math.round(this.count * 0.2) + 1)
      item = this.freeList.pop()!
    } while (this.#discarded.has(item))
    const initialize: unknown = Reflect.get(item, 'init')
    if (typeof initialize !== 'function') throw new TypeError('Pooled objects require an init method.')
    Reflect.apply(initialize, item, [parameters])
    return item
  }
  release(item: T): void {
    if (!this.#discarded.has(item)) this.freeList.push(item)
  }
  /** Permanently retire one acquired allocation and its optional presentation
   * alias. This is accounting/quarantine, not proof of pool membership. The
   * Manager supplies its own private acquisition provenance before calling it. */
  discard(item: T, alias: T = item): void {
    const counted = this.#discarded.has(item) || this.#discarded.has(alias)
    this.#discarded.add(item)
    this.#discarded.add(alias)
    for (let index = this.freeList.length - 1; index >= 0; index--) {
      if (this.freeList[index] === item || this.freeList[index] === alias) this.freeList.splice(index, 1)
    }
    if (!counted) this.count--
  }
  expand(count: number): void {
    for (let n = 0; n < count; n++) this.freeList.push(new this.T(...this.constructParams))
    this.count += count
  }
  totalSize(): number {
    return this.count
  }
  totalFree(): number {
    return this.freeList.length
  }
  totalUsed(): number {
    return this.count - this.freeList.length
  }
}
