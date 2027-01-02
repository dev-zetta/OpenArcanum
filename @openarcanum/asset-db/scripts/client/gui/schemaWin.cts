import type { WidgetDefinition, WidgetInstance, SchemaWidget } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `SchematicBase`,
  position: `center`,
  visible: false,
  options: {
    title: `Schematics`,
  },

  events: {
    created(this: SchemaWidget) {
      const disciplines: Record<string, { button: string; label: string }> = {
        Herbology: { button: `AnatomicalTab`, label: `Herbology` },
        Chemistry: { button: `ChemistryTab`, label: `Chemistry` },
        Electrical: { button: `ElectricalTab`, label: `Electrical` },
        Explosives: { button: `ExplosivesTab`, label: `Explosives` },
        GunSmithy: { button: `GunSmithyTab`, label: `Gun Smithy` },
        Mechanical: { button: `MechanicalTab`, label: `Mechanical` },
        Smithy: { button: `SmithyTab`, label: `Smithy` },
        Therapeutics: { button: `TheraputicsTab`, label: `Therapeutics` },
      }

      const x = 707
      let y = 17
      let i = 0
      const windowWidget = this
      for (const [name, discipline] of Object.entries(disciplines)) {
        this.createChild({
          id: `disciplineTabBtn${i}`,
          type: `button`,
          position: [x, y],
          sprite: discipline.button,
          options: { tooltip: discipline.label },
          events: {
            click(this: WidgetInstance) {
              windowWidget.showTab(name)
            },
          },
        })
        y += 45
        i += 1
      }

      this.currentDiscipline = `Herbology`
      this.schematicType = `learned`
      this.schematics = []
      this.pageIndex = 0
    },
  },

  methods: {
    showTab(this: SchemaWidget, _caller: WidgetInstance, name: string) {
      this.currentDiscipline = name
      this.pageIndex = 0
      this.emitEvent(`oa:ui:schemaDiscipline`, name, this.schematicType)
    },
    showSchematic(this: SchemaWidget, _caller: WidgetInstance, index: number) {
      this.pageIndex = index
      this.emitEvent(`oa:ui:schemaPage`, index)
    },
    nextPage(this: SchemaWidget, _caller: WidgetInstance) {
      this.emitEvent(`oa:ui:schemaStep`, 1)
    },
    previousPage(this: SchemaWidget, _caller: WidgetInstance) {
      this.emitEvent(`oa:ui:schemaStep`, -1)
    },
    switchToType(this: SchemaWidget, _caller: WidgetInstance, type: string) {
      this.schematicType = type
      this.emitEvent(`oa:ui:schemaDiscipline`, this.currentDiscipline, type)
    },
  },

  components: {
    pcLens: {
      type: `image`,
      position: [50, 26],
      sprite: `schmpclens`,
      style: { pointerEvents: `none` },
    },
    nextBtn: {
      type: `button`,
      position: [687, 16],
      sprite: `SchmRArrow`,
      options: { tooltip: `Next Schematic` },
      events: {
        click(this: WidgetInstance) {
          this.callComponent(`schemaWin`, `nextPage`)
        },
      },
    },

    prevBtn: {
      type: `button`,
      position: [204, 16],
      sprite: `SchmLArrow`,
      options: { tooltip: `Previous Schematic` },
      events: {
        click(this: WidgetInstance) {
          this.callComponent(`schemaWin`, `previousPage`)
        },
      },
    },

    switchToLearnedBtn: {
      type: `button`,
      position: [29, 160],
      sprite: `BGRNBUT`,
      options: { tooltip: `Learned Schematics` },
      events: {
        click(this: WidgetInstance) {
          this.callComponent(`schemaWin`, `switchToType`, `learned`)
        },
      },
    },

    switchToFoundBtn: {
      type: `button`,
      position: [29, 248],
      sprite: `BGRNBUT`,
      options: { tooltip: `Found / Purchased Schematics` },
      events: {
        click(this: WidgetInstance) {
          this.callComponent(`schemaWin`, `switchToType`, `found`)
        },
      },
    },

    combineBtn: {
      type: `button`,
      position: [76, 324],
      sprite: `CombineButt`,
      options: { tooltip: `Assemble Schematic` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:schemaCraft`)
        },
      },
    },

    combinePrevBtn: {
      type: `button`,
      position: [35, 331],
      size: [28, 28],
      style: { background: `transparent`, border: `none`, boxShadow: `none` },
      options: { tooltip: `Previous Schematic` },
      events: {
        click(this: WidgetInstance) {
          this.callComponent(`schemaWin`, `previousPage`)
        },
      },
    },

    combineNextBtn: {
      type: `button`,
      position: [135, 331],
      size: [28, 28],
      style: { background: `transparent`, border: `none`, boxShadow: `none` },
      options: { tooltip: `Next Schematic` },
      events: {
        click(this: WidgetInstance) {
          this.callComponent(`schemaWin`, `nextPage`)
        },
      },
    },

    schemeBlank: {
      type: `image`,
      position: [240, 146],
      sprite: `Blankscheme`,
    },

    schemeImage: {
      type: `image`,
      position: [240, 146],
      sprite: `SInvigorator`,
    },

    schemeItem1: {
      type: `image`,
      position: [579, 181],
      sprite: `SchemHaveItem`,
    },

    schemeItem2: {
      type: `image`,
      position: [579, 277],
      sprite: `SchemHaveItem`,
    },
  },
} satisfies WidgetDefinition

export = definition
