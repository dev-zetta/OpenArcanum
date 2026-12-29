import type { LocationRaw } from '../Types'
export type Stats = {
  strength: number
  dexterity: number
  constitution: number
  beauty: number
  intelligence: number
  perception: number
  willpower: number
  charisma: number
  carryWeight: number
  damageBonus: number
  armorClassAdjustment: number
  speed: number
  healRate: number
  poisonRecovery: number
  reactionModifier: number
  maxFollowers: number
  magicTechAptitude: number
  level: number
  experiencePoints: number
  alignment: number
  fatePoints: number
  unspentPoints: number
  magicPoints: number
  techPoints: number
  poisonLevel: number
  age: number
}
export type Fatigue = { points: number; adjustment: number; damage: number }
import Component from './Component'

import MovementPath from '../MovementPath'
import AiState from '../ai/State'

export default class Critter extends Component {
  declare stats: Stats
  declare fatigue: Fatigue
  declare basicSkills?: number[]
  declare techSkills?: number[]
  declare spellTech?: number[]
  declare effects?: Array<{ slot: number; effectId: number }>
  declare effectCauses?: Array<{ slot: number; causeId: number }>
  declare gender: string
  declare race: string
  declare armor: string
  declare shield: string
  declare weapon: string
  declare animation: string
  declare hitChart: number
  declare inventoryIndex: number
  declare inventorySource: number
  declare inventory: Array<{ id: string; slot: number }>
  /** Original CRITTER_GOLD cached object handle. Null differs from unavailable. */
  declare goldId?: string | null
  /** Literal original cached handles; these need not belong to this critter. */
  declare arrowsId?: string | null
  declare bulletsId?: string | null
  declare powerCellsId?: string | null
  declare fuelId?: string | null
  declare descUnknown: number
  declare teleportDest: LocationRaw
  /** Native CRITTER_TELEPORT_MAP word; zero requests lazy current-map initialization. */
  declare teleportMap: number
  declare deathTime: Date
  declare levelScheme: string
  declare portrait: string
  declare movementPath: MovementPath
  declare aiState: AiState

  // Recovered instance ownership, not inferred from coordinates.

  constructor() {
    super()

    this.movementPath = new MovementPath()
    this.aiState = new AiState()
  }

  init(params: { entity: import('../Entity').default }) {
    super.init(params)
    delete this.arrowsId
    delete this.bulletsId
    delete this.powerCellsId
    delete this.fuelId

    this.movementPath.clear()
    this.aiState.clear()
  }

  getViewRange(): number {
    return 5
  }

  getMovementSpeed(): number {
    if (this.aiState.hasAny([AiState.Flags.Running])) {
      return 2.0
    }

    return 1.0
  }

  getAttackSpeed(): number {
    return 1.0
  }

  getMeleeDistance(): number {
    return 1.0
  }

  hasMeleeWeapon(): boolean {
    return true
  }

  hasRangedWeapon(): boolean {
    return false
  }

  hasWeaponEquipped(): boolean {
    return false
  }

  equipWeapon(): boolean {
    return true
  }

  maxHealth() {
    const { base } = this.entity
    // Exact Ghidra 0x0043D5A0 Critter Maximum Hit Points (`OriginalCritterResources.ts`):
    // WP + 4 + 2*(LV + ST) + 4*HP_PTS + HP_ADJ
    const wp = this.stats.willpower ?? 8
    const lv = this.stats.level ?? 1
    const st = this.stats.strength ?? 8
    const pts = base.health.points ?? 0
    const adj = base.health.adjustment ?? 0
    return Math.max(1, wp + 4 + 2 * (lv + st) + 4 * pts + adj)
  }

  currentHealth() {
    let { base } = this.entity
    return this.maxHealth() - base.health.damage
  }
}
