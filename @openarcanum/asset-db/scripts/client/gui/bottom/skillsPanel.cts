import type { WidgetDefinition, WidgetInstance } from '../../../WidgetTypes.cjs'

const definition = {
  parent: `bottomWin`,
  type: `group`,
  position: [196, 52],
  sprite: `SkillRot`,
  visible: false,

  components: {
    pickLockSkillBtn: {
      type: `button`,
      position: [32, 21],
      size: [32, 32],
      sprite: `SKLPickLock`,
      options: { tooltip: `Pick Locks` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `lockpick`)
        },
      },
    },
    pickPocketSkillBtn: {
      type: `button`,
      position: [95, 21],
      size: [32, 32],
      sprite: `SKLPickPocket`,
      options: { tooltip: `Pick Pocket` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `pickpocket`)
        },
      },
    },
    prowlSkillBtn: {
      type: `button`,
      position: [158, 21],
      size: [32, 32],
      sprite: `SKLConceal`,
      options: { tooltip: `Prowl` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `prowl`)
        },
      },
    },
    trapsSkillBtn: {
      type: `button`,
      position: [221, 21],
      size: [32, 32],
      sprite: `SKLTraps`,
      options: { tooltip: `Spot & Disarm Traps` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `spot-traps`)
        },
      },
    },
    healSkillBtn: {
      type: `button`,
      position: [284, 21],
      size: [32, 32],
      sprite: `SKLHeal`,
      options: { tooltip: `Heal` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `heal`)
        },
      },
    },
    repairSkillBtn: {
      type: `button`,
      position: [347, 21],
      size: [32, 32],
      sprite: `SKLRepair`,
      options: { tooltip: `Repair` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `repair`)
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
