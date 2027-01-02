import type { WidgetDefinition, WidgetInstance } from '../../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `IntBotom`,
  position: `center-bottom`,
  visible: true,
  style: { borderRadius: `0px` },

  components: {
    collapseTabBtn: {
      type: `button`,
      visible: false,
      position: [0, -13],
      sprite: `FollowerArrowDwn`,
      options: { tooltip: `Toggle Follower Portraits` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleFollowerStack`)
        },
      },
    },

    healthBarBg: {
      type: `image`,
      position: [13.5, 31],
      size: [28, 90],
      sprite: `CLRVIAL`,
    },

    healthBar: {
      type: `gauge`,
      position: [15, 24],
      size: [28, 96],
      sprite: `REDVIAL`,
      value: 100,
      options: {
        placeholder: `healthPoints`,
        orientation: `vertical`,
        max: 100,
        min: 0,
      },
      animation: {
        duration: 1000,
        repeat: -1,
      },
    },
    healthPoints: {
      type: `text`,
      position: [14, 134],
      size: [30, 18],
      value: `100`,
      options: {
        bitmapFont: `cloister18font`,
        zeroPad: 3,
        bitmapAlign: `center`,
      },
      style: {
        textAlign: `center`,
        fontSize: `13px`,
        lineHeight: `18px`,
        color: `#ffffff`,
        zIndex: 12,
        overflow: `visible`,
      },
    },
    goldIcon: {
      type: `icon`,
      position: [56, 68],
      size: [37, 24],
      sprite: `AmmoIconGold`,
    },
    goldNumber: {
      type: `text`,
      position: [99, 70],
      size: [54, 18],
      value: `000000`,
      options: {
        bitmapFont: `cloister18font`,
        zeroPad: 6,
        bitmapAlign: `center`,
      },
      style: { textAlign: `center`, fontSize: `13px`, color: `#ffffff`, zIndex: 12, overflow: `visible` },
    },
    combatBtn: {
      type: `button`,
      position: [86, 16],
      sprite: `CombatButton`,
      options: { tooltip: `Toggle Combat Mode (Space)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:cycleCombatMode`)
        },
      },
    },

    lastSlot1: {
      type: `button`,
      position: [69, 107],
      size: [32, 32],
      sprite: `SKLConceal`,
      options: { tooltip: `Prowl` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `prowl`)
        },
      },
    },
    lastSlot2: {
      type: `button`,
      position: [114, 107],
      size: [32, 32],
      sprite: `SKLPickPocket`,
      options: { tooltip: `Pick Pocket` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:useActiveSkill`, `pickpocket`)
        },
      },
    },
    spellBtn2: {
      type: `button`,
      position: [161, 2],
      size: [35, 36],
      style: { background: `transparent`, border: `none`, boxShadow: `none` },
      options: { tooltip: `Options & Pause Menu (Esc)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `pause`)
        },
      },
    },

    hotSlots: {
      type: `group`,
      position: [197, 4],
      size: [408, 32],
    },

    skillsBtn: {
      type: `button`,
      position: [693, 15],
      sprite: `SkillsButton`,
      options: { tooltip: `Skills` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:switchBottomDrum`, `skillsPanel`)
        },
      },
    },
    spellBtn: {
      type: `button`,
      position: [649, 53],
      sprite: `SpellsButton`,
      options: { tooltip: `Spells` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:switchBottomDrum`, `spellsPanel`)
        },
      },
    },
    schemaBtn: {
      type: `button`,
      position: [693, 98],
      sprite: `SchematicsButton`,
      options: { tooltip: `Schematics (S / T)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `schematics`)
        },
      },
    },

    fatigueBarBg: {
      type: `image`,
      position: [753.5, 31],
      size: [28, 90],
      sprite: `CLRVIAL`,
    },

    fatigueBar: {
      type: `gauge`,
      position: [755, 24],
      size: [28, 96],
      sprite: `BLUVIAL`,
      value: 100,
      options: {
        placeholder: `fatiguePoints`,
        orientation: `vertical`,
        max: 100,
        min: 0,
      },
      animation: {
        duration: 1000,
        repeat: -1,
      },
    },
    fatiguePoints: {
      type: `text`,
      position: [754, 134],
      size: [30, 18],
      value: `100`,
      options: {
        bitmapFont: `cloister18font`,
        zeroPad: 3,
        bitmapAlign: `center`,
      },
      style: {
        textAlign: `center`,
        fontSize: `13px`,
        lineHeight: `18px`,
        color: `#ffffff`,
        zIndex: 12,
        overflow: `visible`,
      },
    },

    xpGauge: {
      type: `gauge`,
      position: [216, 47],
      sprite: `XPGaugeMag`,
      value: 0,
      options: {
        orientation: `horizontal`,
        min: 0,
        max: 100,
      },
    },

    xpPipes: {
      type: `group`,
      position: [211, 37],
      events: {
        created(this: WidgetInstance) {
          const items = [0, 38, 76, 116, 154, 192, 230, 268, 306, 344]
          for (let i = 0; i < items.length; i++) {
            this.createChild({
              id: `xp${i}`,
              type: `icon`,
              position: [items[i], 0],
              sprite: `XPPip${i + 1}`,
              visible: false,
            })
          }
        },
      },
    },

    apBar: {
      type: `group`,
      visible: false,
      position: [222, -30],
      sprite: `APBar`,
      components: {
        endTurnBtn: {
          type: `button`,
          position: [314, 7],
          sprite: `EndTurnBut`,
          options: { tooltip: `End Turn (Enter)` },
          events: {
            click(this: WidgetInstance) {
              this.emitEvent(`oa:ui:endTurn`)
            },
          },
        },
      },
      events: {
        created(this: WidgetInstance) {
          let x = 22
          for (let i = 0; i < 20; i++) {
            this.createChild({
              id: `ap${i}`,
              type: `icon`,
              position: [x, 10],
              sprite: `APGreen`,
            })
            x += i % 5 === 4 ? 19 : 13
          }
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
