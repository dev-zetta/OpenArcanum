// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalSchematic, OriginalSchematicVariants } from '@openarcanum/original-formats/mes/OriginalSchematic'

/** Detached arithmetic/ordering ports only. Actual Source bindings must attest
 * the native prototype handle, current inventory list, AID and description. */
export interface OriginalSchematicItem {
  readonly id: string
  readonly inventoryLocation: number
  readonly prototypeMatches: boolean
  readonly destroyedArt: boolean
  readonly descriptionMatches: boolean
}
/**462540(mask7): skip worn1000..1008, destroyed item art and changed
 * descriptions. First ordinary inventory match wins; last2000..2009 is fallback.
 * Comparison is with the actual prototype HANDLE, not a display name. */
export function selectOriginalSchematicItem(items: readonly OriginalSchematicItem[]): string | null {
  let fallback: string | null = null
  for (const item of items) {
    if (
      typeof item.id !== 'string' ||
      !item.id ||
      !Number.isInteger(item.inventoryLocation) ||
      typeof item.prototypeMatches !== 'boolean' ||
      typeof item.destroyedArt !== 'boolean' ||
      typeof item.descriptionMatches !== 'boolean'
    )
      throw Error('Current schematic item facts required')
    if (
      (item.inventoryLocation >= 1000 && item.inventoryLocation <= 1008) ||
      item.destroyedArt ||
      !item.prototypeMatches ||
      !item.descriptionMatches
    )
      continue
    if (item.inventoryLocation < 2000 || item.inventoryLocation > 2009) return item.id
    fallback = item.id
  }
  return fallback
}
export interface OriginalSchematicSelection {
  readonly itemId: string
  readonly variant: 0 | 1 | 2
  readonly basicPrototypeId: number
}
export function selectOriginalSchematicComponent(
  variants: OriginalSchematicVariants,
  find: (basicPrototypeId: number) => string | null,
): OriginalSchematicSelection | null {
  if (variants.length !== 3 || variants.some(v => !Number.isInteger(v) || v <= 0 || v > 0x7fffffff))
    throw Error('Three original basic prototype variants required')
  for (let index = 0; index < 3; index++) {
    const itemId = find(variants[index]!)
    if (itemId !== null) {
      if (typeof itemId !== 'string' || !itemId) throw Error('Current component identity required')
      return Object.freeze({ itemId, variant: index as 0 | 1 | 2, basicPrototypeId: variants[index]! })
    }
  }
  return null
}
export function originalSchematicProduct(
  recipe: OriginalSchematic,
  first: OriginalSchematicSelection,
  second: OriginalSchematicSelection,
): number {
  //56E720 gives a nonzero first-component variant precedence over the second.
  const product = recipe.products[first.variant === 0 ? second.variant : first.variant]
  if (!Number.isInteger(product) || product! <= 0) throw Error('Selected original product required')
  return product!
}
export interface OriginalSchematicCraftHost {
  find(basicPrototypeId: number): string | null
  location(): readonly [number, number]
  type(itemId: string): 'Ammo' | 'other'
  ammoType(itemId: string): number
  /**4658E0(holder,NULL,one,ammoType,explicitSelectedHandle). The original
   * caller ignores its Boolean return; it never destroys an entire ammo pile. */
  consumeAmmo(itemId: string, ammoType: number): void
  destroy(itemId: string): void
  create(basicPrototypeId: number, location: readonly [number, number]): string | null
  transfer(itemId: string): void
  feedback(): void
}
function complete(value: unknown): void {
  if (value && typeof (value as PromiseLike<unknown>).then === 'function') {
    void Promise.resolve(value).catch(() => {})
    throw Error('Crafting ports must finish synchronously')
  }
  if (value !== undefined) throw Error('Crafting effect returned an unexpected value')
}
/**56E720's effect order. Caller separately owns known-recipe/expertise gates,
 * authority and the encompassing transaction. Native create failure returnsfalse;
 * an authoritative adapter must turn that into a fault to undo the whole batch.
 * Both selections precede destruction, including aliased handles. */
export function runOriginalSchematicCraft(recipe: OriginalSchematic | null, host: OriginalSchematicCraftHost): boolean {
  if (recipe === null || recipe.kind === 'title') return false
  if (!Number.isInteger(recipe.quantity) || recipe.quantity < 0 || recipe.quantity > 256)
    throw Error('Craft batch exceeds the bounded native adapter')
  const first = selectOriginalSchematicComponent(recipe.component1, id => host.find(id))
  if (!first) return false
  const second = selectOriginalSchematicComponent(recipe.component2, id => host.find(id))
  if (!second) return false
  const product = originalSchematicProduct(recipe, first, second),
    location = host.location()
  if (
    !Array.isArray(location) ||
    location.length !== 2 ||
    location.some(v => !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
  )
    throw Error('Current native craft location required')
  for (const itemId of [first.itemId, second.itemId]) {
    const type = host.type(itemId)
    if (type === 'Ammo') {
      const ammoType = host.ammoType(itemId)
      if (!Number.isInteger(ammoType) || ammoType < 0 || ammoType > 3)
        throw Error('Current native ammunition type required')
      complete(host.consumeAmmo(itemId, ammoType))
    } else if (type === 'other') complete(host.destroy(itemId))
    else throw Error('Known native ingredient type required')
  }
  for (let i = 0; i < recipe.quantity; i++) {
    const id = host.create(product, location)
    if (id === null) return false
    if (typeof id !== 'string' || !id) throw Error('Created product identity required')
    complete(host.transfer(id))
  }
  complete(host.feedback())
  return true
}

export function originalSchematicKnown(
  recipe: OriginalSchematic,
  degrees: readonly number[],
  found: readonly number[],
): boolean {
  if (
    degrees.length !== 8 ||
    degrees.some(v => !Number.isInteger(v) || v < 0 || v > 7) ||
    found.some(v => !Number.isInteger(v) || v < 0 || v > 0x7fffffff)
  )
    throw Error('Current native schematic knowledge required')
  return recipe.kind === 'learned'
    ? recipe.discipline !== null && recipe.degree !== null && degrees[recipe.discipline]! >= recipe.degree
    : recipe.kind === 'found' && found.includes(recipe.id)
}
export interface OriginalSchematicRequirement {
  readonly discipline: number
  readonly complexity: number
  readonly expertise: number
}
export interface OriginalSchematicReadinessHost {
  find(basicPrototypeId: number): string | null
  requirement(basicPrototypeId: number): OriginalSchematicRequirement
}
/**56E190 derives both expertise checks from the selected component PROs.
 * If no variant is held it uses variant0 for the displayed requirement. The
 * recipe/product's discipline never substitutes for a component's discipline. */
export function originalSchematicReadiness(recipe: OriginalSchematic, host: OriginalSchematicReadinessHost) {
  const components = [recipe.component1, recipe.component2].map(variants => {
    const selected = selectOriginalSchematicComponent(variants, id => host.find(id)),
      basicPrototypeId = selected?.basicPrototypeId ?? variants[0],
      requirement = host.requirement(basicPrototypeId)
    if (
      !Number.isInteger(requirement.discipline) ||
      requirement.discipline < 0 ||
      requirement.discipline > 7 ||
      !Number.isInteger(requirement.complexity) ||
      requirement.complexity < -0x80000000 ||
      requirement.complexity > 0x7fffffff ||
      !Number.isInteger(requirement.expertise) ||
      requirement.expertise < -0x80000000 ||
      requirement.expertise > 0x7fffffff
    )
      throw Error('Current native component expertise facts required')
    const needed = -requirement.complexity | 0
    return Object.freeze({
      basicPrototypeId,
      variant: selected?.variant ?? 0,
      hasItem: selected !== null,
      discipline: requirement.discipline,
      requiredExpertise: needed,
      expertise: requirement.expertise,
      hasExpertise: requirement.expertise >= needed,
    })
  })
  const reason = components.some(c => !c.hasExpertise) ? 'expertise' : components.some(c => !c.hasItem) ? 'items' : null
  return Object.freeze({ components: Object.freeze(components), canCraft: reason === null, reason })
}
