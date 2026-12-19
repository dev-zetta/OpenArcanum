import type { WidgetDefinition, WidgetInstance } from '../../../WidgetTypes.cjs'

const definition = {
  parent: `bottomWin`,
  type: `group`,
  position: [196, 52],
  sprite: `CombineRot`,
  visible: false,

  components: {
    prevDiscBtn: {
      type: `button`,
      position: [14, 18],
      sprite: `SldrButtLArrow`,
      options: { tooltip: `Previous Tech Discipline` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:cycleTechDiscipline`, -1)
        },
      },
    },
    nextDiscBtn: {
      type: `button`,
      position: [364, 18],
      sprite: `SldrButtRArrow`,
      options: { tooltip: `Next Tech Discipline` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:cycleTechDiscipline`, 1)
        },
      },
    },
    openFullSchematicsBtn: {
      type: `button`,
      position: [366, 66],
      sprite: `LilGrnBut`,
      options: { tooltip: `Open Full Schematics Blueprint Book (T)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `schematics`)
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
