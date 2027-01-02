// SPDX-License-Identifier: GPL-3.0-or-later
import * as Effect from 'effect/Effect'
import * as TxRef from 'effect/TxRef'
import type { PcMotionStateStore } from '../../@openarcanum/agate/src/server/authority/AuthorityPcMotionState.ts'
import {
  createOwnedRegistryGeneration,
  installOwnedRegistryProperty,
  readOwnedRegistryProperty,
} from '../../@openarcanum/agate/src/shared/entity/OwnedRegistryGeneration.ts'

export function createRegistryWalkState<State>(initial: State): PcMotionStateStore<State> {
  const holder = {}
  const generation = (state: State) => createOwnedRegistryGeneration([['pose', state] as const])
  const slot = installOwnedRegistryProperty(holder, 'records', generation(initial))
  return Object.freeze({
    get revision() {
      return slot.revision
    },
    read: () => readOwnedRegistryProperty<string, State>(holder, 'records')!.get('pose')!,
    write(next: State, expectedRevision: number) {
      if (slot.revision !== expectedRevision) throw new Error('Stale PC motion store revision')
      slot.install(generation(next))
    },
  })
}

export function createTxRefWalkState<State>(initial: State): PcMotionStateStore<State> {
  const ref = TxRef.makeUnsafe({ value: initial, revision: 0 })
  return Object.freeze({
    get revision() {
      return ref.value.revision
    },
    read: () => ref.value.value,
    write(next: State, expectedRevision: number) {
      const written = Effect.runSync(
        Effect.tx(
          Effect.flatMap(TxRef.get(ref), current => {
            if (current.revision !== expectedRevision) return Effect.succeed(false)
            return Effect.as(TxRef.set(ref, { value: next, revision: current.revision + 1 }), true)
          }),
        ),
      )
      if (!written) throw new Error('Stale PC motion store revision')
    },
  })
}
