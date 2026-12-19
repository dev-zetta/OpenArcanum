// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  originalSpellEyeCandyAddress,
  parseOriginalSpellEyeCandy,
} from '@openarcanum/original-formats/mes/OriginalSpellEyeCandy'
import {
  createOriginalEyeCandyArtId,
  setOriginalEyeCandyArtLayer,
  decodeOriginalEyeCandyArtId,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import {
  loadOriginalEyeCandyResources,
  type OriginalEyeCandyResourceRule,
  type OriginalScriptEyeCandyArt,
  type ScriptEyeCandySource,
  type OriginalEyeCandyArtMetadata,
} from './OriginalScriptEyeCandyContent'
import type { ScriptEyeCandyCatalog, ScriptEyeCandyDefinition } from '../../shared/render/ScriptEyeCandy'

/** Separate native supplier and content brand. Sharing verified ART resources
 * with ScriptEyeCandy does not make their IDs or execution grants aliases. */
export interface OriginalSpellEyeCandyDocument {
  readonly format: 'openarcanum-original-spell-eye-candy'
  readonly version: 1 | 2
  readonly profile: 'native-item-spell-eye-candy-v1' | 'native-item-spell-eye-candy-150-189-v2'
  readonly rules: ScriptEyeCandySource
  readonly names: ScriptEyeCandySource
  readonly sound: ScriptEyeCandySource
  readonly art: readonly OriginalScriptEyeCandyArt[]
}
export interface OriginalSpellEyeCandyContent {
  readonly identity: string
  readonly sources: readonly ScriptEyeCandySource[]
  definition(spellId: number, componentIndex: number): ScriptEyeCandyDefinition | null
  projection(): ScriptEyeCandyCatalog
  /** Only genuine present-empty casting records grant this selected lane. */
  castingProfile(spellId: number): Readonly<{ primary: 'empty'; projectileArt: -1; secondary: 'empty' }>
  dispose(): void
}
/** Authority-internal source facts only. The public content object/catalog
 * stays unchanged; neither these words nor a DTO copy grants an actor slot.
 * Words are constructor frame0/rotation0, before current-target rotation and
 * the native reached actor autoscale branch. Requested palette is independent
 * of an ART's physical effective-palette fallback. */
export interface OriginalSpellEyeCandyNativeFacts {
  readonly spellId: 150 | 189
  readonly componentIndex: 2
  readonly runtimeId: 902 | 1136
  readonly sourceRow: 1502 | 1892
  readonly artNumber: number
  readonly requestedPalette: 1
  readonly nativeScale: 4
  readonly translucent: 1
  readonly nativeFlags: 0xab
  readonly foreWord: number
  readonly backWord: number
}
const bindings = new WeakMap<
  object,
  {
    readonly catalog: ScriptEyeCandyCatalog
    readonly casting: ReadonlyMap<number, readonly (string | null)[]>
    readonly native: ReadonlyMap<number, OriginalSpellEyeCandyNativeFacts>
    readonly artMetadata: readonly OriginalEyeCandyArtMetadata[]
    readonly electricalShieldEmpty: boolean
  }
>()
function fail(detail: string): never {
  throw Object.assign(new Error(`Spell EyeCandy content: ${detail}`), { code: 'INVALID_SPELL_EYE_CANDY_CONTENT' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function document(value: unknown): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'ordinary document required',
  )
  const keys = ['format', 'version', 'profile', 'rules', 'names', 'sound', 'art']
  check(
    Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const field = Object.getOwnPropertyDescriptor(value, key)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact own data fields required',
  )
}
function rules(bytes: Buffer, spells: readonly (150 | 189)[]): readonly OriginalEyeCandyResourceRule[] {
  const catalog = parseOriginalSpellEyeCandy(bytes)
  return Object.freeze(
    spells.map(spell => {
      const address = originalSpellEyeCandyAddress(spell, 2)
      const row = catalog.entries[address.id]
      check(
        row && row.id === address.id && row.row === address.row && typeof row.text === 'string',
        'selected spell effect is outside the native loaded prefix',
      )
      const match =
        /^Art: (\d+), Palette: 1, Scale: 100%, Blend: Add, Sound: 24070, Flags: overlay_fb \| animates$/.exec(row.text)
      check(
        match && Number.isSafeInteger(Number(match[1])) && Number(match[1]) >= 0 && Number(match[1]) <= 511,
        'unsupported selected spell effect row',
      )
      return Object.freeze({ id: address.id, number: Number(match[1]), scale: 100 as const, back: true })
    }),
  )
}
export function assertOriginalSpellEyeCandyContent(value: unknown): asserts value is OriginalSpellEyeCandyContent {
  check(value && typeof value === 'object' && bindings.has(value), 'foreign or disposed content')
}
/** The first selected spell-FX profile validates the salve destination effect.
 * Native 004CDD30 addresses group*10+component; 004CE300 uses group*6+component.
 * Each supplier retains its entire byte hash. Empty/missing base groups affect
 * native list loading before the selected row may be admitted. This validates
 * static resources; queued run lifetime, callbacks and world playback remain
 * separate authority services. */
export async function loadOriginalSpellEyeCandyContent(
  value: unknown,
  reader: {
    readBytes(path: string): Promise<Uint8Array | undefined>
  },
): Promise<OriginalSpellEyeCandyContent> {
  document(value)
  const timed = value.version === 2 && value.profile === 'native-item-spell-eye-candy-150-189-v2'
  check(
    value.format === 'openarcanum-original-spell-eye-candy' &&
      (timed || (value.version === 1 && value.profile === 'native-item-spell-eye-candy-v1')),
    'unsupported content profile',
  )
  const spells: readonly (150 | 189)[] = timed ? [150, 189] : [150]
  const source = value.rules
  check(source && typeof source === 'object' && !types.isProxy(source), 'rules source required')
  const entry = Object.getOwnPropertyDescriptor(source, 'sourceEntry')
  check(
    entry &&
      Object.hasOwn(entry, 'value') &&
      typeof entry.value === 'string' &&
      entry.value.toLowerCase() === 'rules/spelleyecandy.mes',
    'wrong original rules supplier',
  )
  const casting = new Map<number, readonly (string | null)[]>(),
    numbers = new Map<number, number>()
  let electricalShieldEmpty = false
  const resources = await loadOriginalEyeCandyResources(
    {
      profile: timed ? 'native-item-spell-eye-candy-150-189-v2' : 'native-item-spell-eye-candy-v1',
      rules: value.rules,
      names: value.names,
      sound: value.sound,
      art: value.art,
      parseRules: bytes => {
        const index = parseOriginalSpellEyeCandy(bytes)
        electricalShieldEmpty = [0, 1, 3, 4].every(
          component => index.entries[originalSpellEyeCandyAddress(87, component).id]?.text === '',
        )
        for (const spell of spells)
          casting.set(
            spell,
            Object.freeze(
              [0, 1, 4].map(component => {
                const address = originalSpellEyeCandyAddress(spell, component),
                  entry = index.entries[address.id]
                return entry?.row === address.row ? entry.text : null
              }),
            ),
          )
        const selectedRules = rules(bytes, spells)
        spells.forEach((spell, index) => numbers.set(spell, selectedRules[index]!.number))
        return selectedRules
      },
    },
    reader,
  )
  // No capability/facts escape until raw ART, Meta, physical palettes and all
  // atlas pixels have passed the common resource verifier above.
  const native = new Map<number, OriginalSpellEyeCandyNativeFacts>()
  for (const spell of spells) {
    const nativeArtNumber = numbers.get(spell)
    check(nativeArtNumber !== undefined, 'selected native constructor facts are absent')
    //4CDDF0: present Scale80 | Add8 | overlay_fb3 | animates20 = AB.
    const foreWord = createOriginalEyeCandyArtId({
        number: nativeArtNumber,
        frame: 0,
        rotation: 0,
        translucent: 1,
        layer: 0,
        palette: 1,
        scale: 4,
      }),
      facts: OriginalSpellEyeCandyNativeFacts = Object.freeze({
        spellId: spell,
        componentIndex: 2,
        runtimeId: spell === 150 ? 902 : 1136,
        sourceRow: spell === 150 ? 1502 : 1892,
        artNumber: nativeArtNumber,
        requestedPalette: 1,
        nativeScale: 4,
        translucent: 1,
        nativeFlags: 0xab,
        foreWord,
        backWord: setOriginalEyeCandyArtLayer(foreWord, 1),
      })
    native.set(spell, facts)
  }
  const cap: OriginalSpellEyeCandyContent = Object.freeze({
    identity: resources.catalog.identity,
    sources: resources.sources,
    definition(spellId: number, componentIndex: number) {
      const address = originalSpellEyeCandyAddress(spellId, componentIndex),
        binding = bindings.get(cap)
      check(binding, 'disposed content')
      return binding.catalog.definitions.find(row => row.id === address.id) ?? null
    },
    projection() {
      const binding = bindings.get(cap)
      check(binding, 'disposed content')
      return binding.catalog
    },
    castingProfile(spellId: number) {
      const binding = bindings.get(cap)
      check(binding, 'disposed content')
      const rows = binding.casting.get(spellId)
      check(
        rows && rows.length === 3 && rows.every(text => text === ''),
        'selected casting lane requires present-empty casting/projectile/secondary records',
      )
      return Object.freeze({ primary: 'empty' as const, projectileArt: -1 as const, secondary: 'empty' as const })
    },
    dispose() {
      bindings.delete(cap)
    },
  })
  bindings.set(
    cap,
    Object.freeze({
      catalog: resources.catalog,
      casting,
      native,
      artMetadata: resources.artMetadata,
      electricalShieldEmpty,
    }),
  )
  return cap
}

/** The armor's Begin uses the present-empty secondary destination (873).
 * The populated primary destination (872) is outside this cast. */
export function assertOriginalElectricalShieldEmptyEyeCandy(value: unknown): void {
  assertOriginalSpellEyeCandyContent(value)
  check(
    bindings.get(value)!.electricalShieldEmpty,
    'Electrical Shield requires its original empty cast and secondary destination rows',
  )
}

/** Private WeakMap lookup authenticates this exact live spell-content object;
 * no method/projection property, path stem, copied DTO or script brand does. */
export function readOriginalSpellEyeCandyNativeFacts(
  value: unknown,
  spellId: 150 | 189 = 150,
): OriginalSpellEyeCandyNativeFacts {
  check(value && typeof value === 'object' && bindings.has(value), 'foreign or disposed content')
  const facts = bindings.get(value)!.native.get(spellId)
  check(facts, 'spell is absent from the explicit content profile')
  return facts
}
export function readOriginalSpellEyeCandyArtMetadata(value: unknown, word: number): OriginalEyeCandyArtMetadata | null {
  assertOriginalSpellEyeCandyContent(value)
  const art = decodeOriginalEyeCandyArtId(word)
  return (
    bindings
      .get(value)!
      .artMetadata.find(row => row.number === art.number && art.layer === (row.kind === 'fore' ? 0 : 1)) ?? null
  )
}
