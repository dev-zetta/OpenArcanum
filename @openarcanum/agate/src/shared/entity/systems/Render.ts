import type { VisualClass } from '../components/Visual'
import type Entity from '../Entity'
import { rendererProfile } from '../../profiler/runtime'

import System from '../System'
import * as Enums from '../Enums'

import { State as AiState } from '../../entity/ai'
import State from '../ai/State'
import Location from '../../Location'
import {
  computeRuntimeLocomotionMetrics,
  measureLoadedSpriteClipStride,
} from '../../character/RuntimeLocomotionCalculator'

const WithAnimation = [
  Enums.Entity.Portal,
  Enums.Entity.Scenery,
  Enums.Entity.Container,
  Enums.Entity.Projectile,
  Enums.Entity.Pc,
  Enums.Entity.Npc,
]

interface FlagBagLike {
  has?(flag: string): boolean
}

interface FastTickableSprite {
  readonly loading?: boolean
  readonly totalFrames?: number
  readonly iso?: { readonly destroyed?: boolean; readonly visible?: boolean }
  tryFastStaticTick?(elapsed: number): boolean
}

interface CachedStaticPropEntry {
  readonly entityId: string
  readonly baseRef: object
  readonly visualRef: object
  readonly baseFlags: FlagBagLike | undefined
  readonly sceneryFlags: FlagBagLike | undefined
  readonly currentClass: VisualClass
  readonly sprite: FastTickableSprite
}

export default class Render extends System {
  private readonly staticPropCache = new WeakMap<Entity, CachedStaticPropEntry>()

  override updateAll(elapsed: number) {
    const span = rendererProfile.begin('renderer', 'ECS Render system')
    try {
      super.updateAll(elapsed)
    } finally {
      rendererProfile.end(span)
    }
  }
  /**
   *
   * @param entity
   * @returns {boolean}
   */
  test(entity: Entity) {
    return !!entity.visual && WithAnimation.some(value => value === Enums.Entity.get(entity.base.type))
  }

  /**
   *
   * @param entity
   */
  enter(entity: Entity) {}

  /**
   *
   * @param entity
   * @param elapsed
   */
  update(entity: Entity, elapsed: number) {
    super.update(entity, elapsed)
    this.processVisual(entity, elapsed)
  }

  /**
   *
   * @param entity
   */
  exit(entity: Entity) {}

  /**
   *
   * @returns {number}
   */

  getVisualRate(entity: Entity): number {
    let rate = 1.0

    if (entity.base?.type === 'Pc' || Enums.Entity.get(entity.base?.type) === Enums.Entity.Pc) {
      const cur = entity.visual?.classes?.current
      const anim = cur?.animation
      if (anim === 'Walk' || anim === 'Run' || anim === 'StealthWalk') {
        const client = this.gameEngine.client as unknown as
          | {
              betaRunMode?: boolean
              oneShotRunMove?: boolean
              betaProwling?: boolean
              betaProwlTraining?: 'none' | 'apprentice' | 'expert' | 'master'
              betaDexterity?: number
              betaStrength?: number
              betaCarriedWeight?: number
              betaMaxCarry?: number
              betaRace?: string
            }
          | undefined
        const measuredClip = measureLoadedSpriteClipStride(
          cur?.sprite as Parameters<typeof measureLoadedSpriteClipStride>[0],
        )
        const metrics = computeRuntimeLocomotionMetrics({
          dexterity: client?.betaDexterity ?? 8,
          strength: client?.betaStrength ?? 8,
          carriedWeight: client?.betaCarriedWeight ?? 0,
          maxCarryCapacity: client?.betaMaxCarry ?? 2000,
          raceOrSpecies: (typeof cur?.race === 'string' && cur.race) || client?.betaRace || 'Human',
          artType: typeof cur?.type === 'string' ? cur.type : 'Critter',
          runRequested: anim === 'Run' || Boolean(client?.betaRunMode || client?.oneShotRunMove),
          prowling: anim === 'StealthWalk' || Boolean(client?.betaProwling),
          prowlTraining: client?.betaProwlTraining ?? 'none',
          measuredClip,
        })
        return metrics.spriteSpeedMultiplier
      }
      return 1.0
    }

    if (entity.npc && entity.critter) {
      const { critter, npc } = entity
      const { aiState } = critter

      if (aiState.has(AiState.Flags.Moving)) {
        const speed = critter.getMovementSpeed()
        rate = speed
      } else if (aiState.has(AiState.Flags.Attacking)) {
        const speed = critter.getAttackSpeed()
        rate = speed
      } else {
        rate = 1.0
      }
    }

    return rate
  }

  updateNpc(entity: Entity): VisualClass {
    if (!entity.critter) return {}
    const {
      base,
      critter: { aiState, movementPath },
      state: { targetEntity },
    } = entity

    let update: VisualClass = {}
    if (aiState.counter > 0) {
      aiState.counter = 0

      update = {
        weapon: `Unarmed`,
        shield: `None`,
        //frame: 0
      }

      //update.frame = 0
      if (aiState.hasAny([AiState.Flags.IsDead])) {
        update.animation = `FallDown`
      } else {
        if (aiState.hasAny([AiState.Flags.Moving])) {
          update.animation = `Walk`

          if (this.gameEngine.client) {
            this.gameEngine.client.scene.highlightTiles(movementPath.waypoints)
          }
        } else {
          update.animation = `Stand`
        }

        if (aiState.hasAny([AiState.Flags.PreparingToAttack])) {
          update.frame = 0
        }

        if (aiState.hasAny([AiState.Flags.Attacking]) && targetEntity) {
          update.animation = `Attack`
          update.weapon = `Default`

          const velocity = Location.calculateVelocity(base.location, targetEntity.base.location)

          const direction = Location.velocityToDirection(velocity)
          update.stage = String(direction)
        }
      }
    } else {
      // if (movementPath.valid()) {
      //  update = {}
      //   update.stage = movementPath.directionName
      // }
    }

    // lle(update)

    // for (let [name, action] of aiState.actions) {
    //   switch (name) {
    //     lle(name)
    //   }
    // }

    return update
  }

  /**
   *
   * @param entity
   * @param dx
   * @param dy
   * @returns {boolean}
   */
  // updateSprite(entity: Entity, direction: string, dx: ?number, dy: ?number) {
  //   lll('update sprite')
  //
  //   let visualClass = entity.visual.getCurrent()
  //
  //   if (!visualClass) {
  //     lll(`visual not found`, entity)
  //     return false
  //   }
  //
  //   let sprite = visualClass.sprite
  //   if (!sprite || !sprite.isValid()) {
  //     //lll('sprite not found', entity)
  //     return false A7w6FLGdNfnqWc8
  //   }
  //
  //   lll(direction)
  //   sprite.setStage(direction)
  //
  //   if (true /*dx !== null && dy !== null*/) {
  //     //lll('sprite move', dx, dy)
  //     const { location, offset } = entity.base
  //     //lll('aaa', sprite.iso.isoPosition, dx, dy, offset)
  //     sprite.setPosition(location.x * 40 + offset.x, location.y * 40 + offset.y)
  //     //lll('aab', sprite.iso.isoPosition)
  //   }
  //
  //   return true
  // }

  /**
   *
   * @param entity
   * @param elapsed
   */
  processVisual(entity: Entity, elapsed: number) {
    // ClientEngine owns networked NPCs and explicit native player poses.
    // Legacy animation must not advance a different frame afterward.
    if (
      entity.authoritativeNpc ||
      entity.authoritativeSourcePose ||
      entity.authoritativeBlood ||
      (entity as unknown as { __sectorEvicted?: boolean }).__sectorEvicted === true ||
      (entity as unknown as Record<string, unknown>).__clientFollowerControlled === true
    )
      return
    const activeClientMap = this.gameEngine.client?.map
    if (activeClientMap && entity.map && entity.map !== activeClientMap) return
    if (entity.npc === undefined && entity.critter === undefined && entity.projectile === undefined) {
      const fast = this.staticPropCache.get(entity)
      if (fast) {
        if (
          fast.entityId === entity.id &&
          fast.baseRef === entity.base &&
          fast.visualRef === entity.visual &&
          fast.currentClass.sprite === fast.sprite &&
          !fast.sprite.iso?.destroyed &&
          typeof fast.sprite.tryFastStaticTick === 'function'
        ) {
          if (
            (entity.scriptOff ?? Boolean(fast.baseFlags?.has?.('Off'))) ||
            fast.baseFlags?.has?.('Destroyed') ||
            fast.sceneryFlags?.has?.('NoAutoAnimate')
          ) {
            return
          }
          if (fast.sprite.tryFastStaticTick(elapsed)) return
        } else {
          this.staticPropCache.delete(entity)
        }
      }
    }
    if (!entity.visual) return
    const {
      base,
      visual: { classes },
    } = entity
    if ((entity.scriptOff ?? base.flags?.has?.('Off')) || base.flags?.has?.('Destroyed')) return
    const sceneryFlags = base.type === 'Scenery' ? entity.scenery?.flags : undefined
    if (sceneryFlags?.has?.('NoAutoAnimate')) return
    if (!classes) {
      return
    }

    const currentClass = classes.current
    const { sprite } = currentClass
    if (!sprite || sprite.loading) {
      return
    }
    const fastCandidate = sprite as unknown as FastTickableSprite
    if (
      fastCandidate.totalFrames === 1 &&
      typeof fastCandidate.tryFastStaticTick === 'function' &&
      entity.npc === undefined &&
      entity.critter === undefined &&
      entity.projectile === undefined &&
      base.type !== 'Npc' &&
      base.type !== 'Pc' &&
      base.type !== 'Projectile'
    ) {
      this.staticPropCache.set(entity, {
        entityId: entity.id,
        baseRef: base,
        visualRef: entity.visual,
        baseFlags: base.flags,
        sceneryFlags,
        currentClass,
        sprite: fastCandidate,
      })
    }
    if (base.type !== 'Npc' && base.type !== 'Pc' && base.type !== 'Projectile' && sprite.iso?.visible === false) {
      return
    }

    let update: VisualClass | null = null

    switch (base.type) {
      case `Npc`: {
        update = this.updateNpc(entity)

        const { critter } = entity

        const { location, offset } = base
        //lll('aaa', sprite.iso.isoPosition, dx, dy, offset)
        sprite.setPosition(location.x * 40 + offset.x, location.y * 40 + offset.y)

        if (!update.stage && critter?.movementPath.valid() && critter.movementPath.directionName) {
          update.stage = critter.movementPath.directionName
        }

        break
      }
    }

    if (update) {
      //lle(update)
      let propsChanged = 0
      for (const prop in update) {
        if (classes.current[prop] != update[prop]) {
          lle(prop, classes.current[prop], update[prop])
          classes.current[prop] = update[prop]
          propsChanged++
        }
      }
      if (propsChanged > 0) {
        sprite.change(classes.current)
        //lle(update, classes.current)
      }
    }

    //if (this.getVisualRate(entity) != 1)
    //lle(elapsed, this.getVisualRate(entity))

    // Arcanum.exe 0x0043F7F0 / 0x00502BC0 loops multi-frame Scenery automatically
    // unless Scenery.flags includes NoAutoAnimate (handled above), even when
    // the converted .art header bit 0x2 (Meta.animated) is false.
    const loopOverride = base.type === 'Scenery' && sprite.totalFrames > 1 ? true : undefined
    sprite.update(elapsed, this.getVisualRate(entity), loopOverride)
  }

  /**
   *
   * @param entity
   * @param options
   */
  // changeVisual(entity: Entity, options: Object) {
  //   let { classes } = entity.visual
  //   entity.state.visualUpdate = Object.assign({}, entity.visualUpdate, options)
  // }
}
