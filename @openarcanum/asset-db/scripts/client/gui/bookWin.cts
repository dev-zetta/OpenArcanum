import type { WidgetDefinition, WidgetInstance, BookWidget } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  visible: false,
  position: `center`,
  style: { marginLeft: `calc(50% - 235px)`, marginRight: `auto` },
  sprite: `BookMain`,
  options: {
    title: `Logbook`,
    icon: `MMSkull`,
  },

  components: {
    bookSide: {
      type: `image`,
      sprite: `BookSide`,
      position: [-165, 0],
    },
    pcLens: {
      type: `image`,
      sprite: `pcwincvr`,
      position: [-140, 24],
      style: { pointerEvents: `none` },
    },
    prevPageBtn: {
      type: `button`,
      sprite: `PageTurnL`,
      position: [26, 356],
      options: { tooltip: `Previous Page` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:bookPage`, -1)
        },
      },
    },
    nextPageBtn: {
      type: `button`,
      sprite: `PageTurnR`,
      position: [494, 356],
      options: { tooltip: `Next Page` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:bookPage`, 1)
        },
      },
    },
  },

  events: {
    created(this: BookWidget) {
      const tabs = [
        { name: `Note`, label: `Rumors & Field Notes`, button: `TabNote` },
        { name: `Quest`, label: `Quests`, button: `TabQuest` },
        { name: `Rep`, label: `Reputations & Kills`, button: `TabRep` },
        { name: `BlessCurse`, label: `Blessings & Curses`, button: `TabBlessCurse` },
        { name: `EgoInjure`, label: `Injuries & Scars`, button: `TabEgoInjure` },
        { name: `BackGrnd`, label: `Character Background`, button: `TabBackGrnd` },
        { name: `Keys`, label: `Keyring & Contacts`, button: `TabKeys` },
      ]

      const self = this
      this.currentTab = tabs[0]

      this.switchTo = (index: number) => {
        this.currentTab = tabs[index]
        this.emitEvent(`oa:ui:bookTab`, tabs[index]?.name ?? `Quest`)
      }

      this.onTabClick = (_index: number) => {}

      const x = 531
      let y = 43
      for (let i = 0; i < tabs.length; i++) {
        const tab = tabs[i]
        this.createChild({
          id: `${tab.name}Switch`,
          type: `button`,
          position: [x, y],
          sprite: tab.button,
          options: { tooltip: tab.label },
          events: {
            click(this: WidgetInstance) {
              self.switchTo(i)
            },
          },
        })
        y += 45
      }
    },
  },
} satisfies WidgetDefinition

export = definition
