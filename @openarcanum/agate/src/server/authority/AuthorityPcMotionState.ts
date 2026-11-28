// SPDX-License-Identifier: GPL-3.0-or-later

export interface PcMotionStateStore<State> {
  readonly revision: number
  read(): State
  write(next: State, expectedRevision: number): void
}

type StateStoreFactory = <State>(initial: State) => PcMotionStateStore<State>

let benchmarkStore: StateStoreFactory | undefined

/** The desktop benchmark installs a store before starting its isolated authority. */
export function installPcMotionBenchmarkStore(factory: StateStoreFactory): void {
  if (benchmarkStore) throw new Error('PC motion benchmark store already installed')
  benchmarkStore = factory
}

export function createPcMotionBenchmarkStore<State>(initial: State): PcMotionStateStore<State> | undefined {
  return benchmarkStore?.(initial)
}
