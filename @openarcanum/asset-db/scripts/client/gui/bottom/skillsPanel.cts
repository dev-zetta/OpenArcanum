import type { WidgetDefinition, WidgetInstance } from '../../../WidgetTypes.cjs'

const definition = {
  parent: `bottomWin`,
  type: `group`,
  position: [196, 52],
  sprite: `SkillRot`,
  visible: false,

  components: {
    prowlSkillBtn: {
      type: `button`,
      position: [92, 21],
      size: [32, 32],
      sprite: `SKLConceal`,
      options: { tooltip: `Prowl` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `prowl`)
        },
      },
    },
    pickPocketSkillBtn: {
      type: `button`,
      position: [155, 21],
      size: [32, 32],
      sprite: `SKLPickPocket`,
      options: { tooltip: `Pick Pocket` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `pickpocket`)
        },
      },
    },
    trapsSkillBtn: {
      type: `button`,
      position: [218, 21],
      size: [32, 32],
      sprite: `SKLTraps`,
      options: { tooltip: `Spot & Disarm Traps` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `spot-traps`)
        },
      },
    },
    repairSkillBtn: {
      type: `button`,
      position: [281, 21],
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
