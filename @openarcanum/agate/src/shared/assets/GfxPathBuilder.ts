import type { EnumItem } from '../misc/Enum'
import type { VisualClass } from '../entity/components/Visual'
export interface TileTransition {
  category: string
  version: number
}
/** Converted ART metadata has category-specific fields; the builder preserves
 * their original spelling and optional omission semantics. */
export interface GfxDefinition extends Omit<VisualClass, 'type'> {
  type?: string | EnumItem
  start?: TileTransition
  end?: TileTransition
  category?: string
  part?: string | number
  side?: number
  version?: number
  name?: string | number
  number?: number
  subcat?: string | number
  display?: string
  race?: string
  gender?: string
  armor?: string
  shield?: string
  weapon?: string
  animation?: string
  layer?: string | number
}
import Gfx from '../enums/Gfx'
import Utils from '../misc/Utils'

export default class GfxPathBuilder {
  /**
   *
   * @param data
   */
  static build(data: GfxDefinition): string {
    let type = data.type!
    if (typeof type === 'string') {
      type = Gfx.Types.get(type)
    }

    if (data.resourcePath !== undefined) {
      const value = data.resourcePath
      if (
        data.artIdentityVersion !== 1 ||
        typeof value !== 'string' ||
        value.length > 1024 ||
        !value.startsWith('Original/') ||
        /[\\:\x00-\x1f\x7f]/.test(value) ||
        value.split('/').some(part => !part || part === '.' || part === '..' || part !== part.trim())
      ) {
        throw new Error('Invalid resolved original artwork resource path')
      }
      return value
    }

    let base = `${type.key}/`

    switch (type) {
      case Gfx.Types.Tile:
        base += `${data.start!.category}/${data.end!.category}/${data.start!.version}/${data.end!.version}`
        break
      case Gfx.Types.Wall:
        base += `${data.category}/${data.part}/${data.side}/${data.version}`
        break
      case Gfx.Types.Portal:
        base += `${data.category}/${data.name}/${data.version}`
        break
      case Gfx.Types.Scenery:
        base += `${data.category}/${data.name}`
        break
      case Gfx.Types.Item: {
        let number = data.number ? data.number : 0
        let subcat = data.subcat ? data.subcat : `Base`
        base += `${data.category}/${subcat}/${number}/${data.display}`
        break
      }
      case Gfx.Types.Container:
        base += `${data.category}/${data.name}` // ok
        break
      case Gfx.Types.Light:
      case Gfx.Types.Roof:
      case Gfx.Types.Facade:
        base += `${data.name}` // ok
        break
      case Gfx.Types.Critter: {
        if (data.artIdentityVersion !== undefined && data.artIdentityVersion !== 1)
          throw new Error('Unsupported resolved art identity version')
        // Newly imported identities carry canonical filename gender, including
        // shared Both art. Legacy nonhuman Female metadata is known lossy.
        const gender = data.artIdentityVersion === 1 || data.race === `Human` ? data.gender : `Male`
        base += `${data.race}/${gender}/${data.armor}/${data.shield}/${data.weapon}/${data.animation}`
        break
      }
      case Gfx.Types.Monster:
        base += `${data.name}/${data.armor}/${data.shield}/${data.weapon}/${data.animation}`
        break
      case Gfx.Types.UniqueNpc:
        base += `${data.name}/${data.shield}/${data.weapon}/${data.animation}`
        break
      case Gfx.Types.EyeCandy:
        if (
          !(
            typeof data.name === 'string' &&
            data.name.trim().length > 0 &&
            !/[\\/\x00-\x1f]/.test(data.name) &&
            !['.', '..'].includes(data.name)
          ) &&
          !(typeof data.name === 'number' && Number.isSafeInteger(data.name) && data.name >= 0)
        ) {
          throw new Error('Eye-candy artwork requires a valid effect name')
        }
        if (!['Foreground', 'Background', 'Underlay'].includes(String(data.layer))) {
          throw new Error(`Unsupported eye-candy layer: ${String(data.layer)}`)
        }
        base += `${data.name}/${data.layer}`
        break
    }

    return base
  }
}
