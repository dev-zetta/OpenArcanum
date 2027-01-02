import type { WidgetDefinition, WidgetInstance, TabbedWidget, CollegeWidget } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `CharMaint`,
  position: `center`,
  visible: false,
  options: {
    title: `Character Sheet`,
  },

  listeners: {
    ':switchTab': function (this: TabbedWidget, id: string) {
      for (const tabId of [`skillsTab`, `disciplinesTab`, `spellsTab`, `schemeTab`]) {
        const child = this.getChild(tabId)
        if (!child) continue
        if (tabId === id) {
          child.show()
          child.bringToFront()
          this.currentTab = child
        } else {
          child.hide()
          child.bringToBack()
        }
      }
      this.emitEvent(`oa:ui:charMainTabChanged`, id)
    },
  },

  components: {
    alignIndicator: {
      type: `image`,
      sprite: `align`,
      position: [54, 145],
      style: { backgroundRepeat: `no-repeat`, pointerEvents: `none` },
    },

    alignmentValue: {
      type: `text`,
      position: [43, 198],
      size: [28, 18],
      value: `0`,
      options: {
        bitmapFont: `cloister18font`,
        bitmapAlign: `center`,
      },
      style: { textAlign: `center`, fontSize: `11px`, color: `#ffffff`, zIndex: 12, overflow: `visible` },
    },

    skillsTabBtn: {
      options: { tooltip: `Combat, Thieving, Social & Tech Skills` },
      type: `button`,
      position: [527, 11],
      sprite: `charCommonSkills`,
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`characterEditor:switchTab`, `skillsTab`)
        },
      },
    },

    disciplinesTabBtn: {
      options: { tooltip: `Technological Disciplines & Degrees` },
      type: `button`,
      position: [595, 11],
      sprite: `charTechSkills`,
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`characterEditor:switchTab`, `disciplinesTab`)
        },
      },
    },

    spellsTabBtn: {
      options: { tooltip: `16 Magick Colleges & Spells` },
      type: `button`,
      position: [663, 11],
      sprite: `charSpellsSkills`,
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`characterEditor:switchTab`, `spellsTab`)
        },
      },
    },

    schemaSkillsTabBtn: {
      type: `button`,
      position: [754, 21],
      sprite: `charSchemSkills`,
      options: { tooltip: `Auto-Level Character Scheme` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`characterEditor:switchTab`, `schemeTab`)
        },
      },
    },

    schemeTab: {
      type: `group`,
      visible: false,
      position: [503, 63],
      sprite: `schemerot`,
    },

    skillsTab: {
      type: `group`,
      visible: true,
      position: [503, 63],
      sprite: `SkillsWindow`,
      events: {
        created(this: WidgetInstance) {
          const categories: readonly { id: string; label: string; button: string; x: number }[] = [
            { id: `combat`, label: `Combat Skills`, button: `CombatBut`, x: 21 },
            { id: `thieving`, label: `Thieving Skills`, button: `ThievingBut`, x: 75 },
            { id: `social`, label: `Social Skills`, button: `SocialBut`, x: 129 },
            { id: `tech`, label: `Technological Skills`, button: `TechnologicalBut`, x: 185 },
          ]
          for (let i = 0; i < categories.length; i++) {
            const cat = categories[i]
            this.createChild({
              id: `skillCatBtn${i}`,
              type: `button`,
              position: [cat.x, 17],
              sprite: cat.button,
              options: { tooltip: cat.label },
              events: {
                click(this: WidgetInstance) {
                  this.emitEvent(`oa:ui:skillCategory`, cat.id)
                },
              },
            })
          }

          const initialSkills: readonly [string, string][] = [
            [`bow`, `Bow`],
            [`dodge`, `Dodge`],
            [`melee`, `Melee`],
            [`throwing`, `Throwing`],
          ]
          let y = 85
          for (let i = 0; i < 4; i++) {
            const [skillId, title] = initialSkills[i]
            this.createChild({
              id: `skillTabGauge${i}`,
              type: `property-gauge`,
              position: [18, y],
              size: [203, 30],
              value: 0,
              options: {
                title,
                skillId,
              },
            })
            y += 66
          }
        },
      },
    },

    disciplinesTab: {
      type: `group`,
      visible: false,
      position: [503, 63],
      sprite: `CharSkillTech`,
      events: {
        created(this: WidgetInstance) {
          const disciplines: readonly { id: string; label: string; sprite: string; pos: [number, number] }[] = [
            { id: `herbology`, label: `Herbology`, sprite: `AnatomicalBut`, pos: [8, 7] },
            { id: `electric`, label: `Electrical`, sprite: `ElectricalBut`, pos: [62, 7] },
            { id: `gun-smithy`, label: `Gun Smithy`, sprite: `GunSmithyBut`, pos: [117, 7] },
            { id: `smithy`, label: `Smithy`, sprite: `SmithyBut`, pos: [171, 7] },
            { id: `chemistry`, label: `Chemistry`, sprite: `ChemistryBut`, pos: [34, 29] },
            { id: `explosives`, label: `Explosives`, sprite: `ExplosivesBut`, pos: [89, 29] },
            { id: `mechanical`, label: `Mechanical`, sprite: `MechanicalBut`, pos: [143, 29] },
            { id: `therapeutics`, label: `Therapeutics`, sprite: `TherapeuticsBut`, pos: [198, 29] },
          ]
          for (let i = 0; i < disciplines.length; i++) {
            const d = disciplines[i]
            this.createChild({
              id: `discSwitch${i}`,
              type: `button`,
              position: d.pos,
              sprite: d.sprite,
              options: { tooltip: d.label },
              events: {
                click(this: WidgetInstance) {
                  this.emitEvent(`oa:ui:charSelectDiscipline`, d.id)
                },
              },
            })
          }
        },
      },
    },

    spellsTab: {
      type: `group`,
      visible: false,
      position: [503, 63],
      sprite: `CharSpells`,
      components: {
        spellsGroup: {
          type: `group`,
          position: [13, 15],
          events: {
            created(this: CollegeWidget) {
              const colleges: Record<string, { button: string; runePrefix: string }> = {
                Conveyance: { button: `SConveyance`, runePrefix: `SConveyance` },
                Divination: { button: `SDivination`, runePrefix: `SDivination` },
                Air: { button: `SAir`, runePrefix: `SAir` },
                Earth: { button: `SEarth`, runePrefix: `SEarth` },
                Fire: { button: `SFire`, runePrefix: `SFire` },
                Water: { button: `SWater`, runePrefix: `SWater` },
                Force: { button: `SForc`, runePrefix: `SForce` },
                Mental: { button: `SMental`, runePrefix: `SMental` },
                Meta: { button: `SMeta`, runePrefix: `SMeta` },
                Morph: { button: `smorph`, runePrefix: `SMorph` },
                Nature: { button: `SNature`, runePrefix: `SNature` },
                GoodNecro: { button: `SGoodNecro`, runePrefix: `SGoodNecro` },
                EvilNecro: { button: `SEvilNecro`, runePrefix: `SEvilNecro` },
                Phantasm: { button: `sphantasm`, runePrefix: `SPhantasm` },
                Summoning: { button: `SSummoning`, runePrefix: `SSummoning` },
                Temporal: { button: `STemporal`, runePrefix: `STemporal` },
              }

              const self = this
              this.currentCollege = `Conveyance`

              this.switchTo = (name: string) => {
                this.currentCollege = name
                this.emitEvent(`oa:ui:collegeSelect`, name)
              }

              this.onSpellClick = (index: number) => {
                this.emitEvent(`oa:ui:spellClick`, this.currentCollege, index)
              }

              const row1X = [0, 25, 50, 75, 100, 124, 149, 174] as const
              const row2X = [12, 37, 62, 87, 112, 136, 161, 186] as const
              let idx = 0
              for (const [name, college] of Object.entries(colleges)) {
                const x = idx < 8 ? row1X[idx]! : row2X[idx - 8]!
                const y = idx < 8 ? 0 : 25
                this.createChild({
                  id: `${name}Switch`,
                  type: `button`,
                  position: [x, y],
                  sprite: college.button,
                  options: { tooltip: name },
                  events: {
                    click(this: WidgetInstance) {
                      self.switchTo(name)
                    },
                  },
                })
                idx++
              }
            },
          },
        },
      },
    },

    magicApt: {
      type: `text`,
      position: [753, 64],
      size: [28, 18],
      value: `0`,
      options: {
        bitmapFont: `cloister18font`,
        bitmapAlign: `center`,
      },
      style: { textAlign: `center`, fontSize: `11px`, color: `#ffffff`, zIndex: 12, overflow: `visible` },
    },
    aptNeedle: {
      type: `image`,
      position: [775, 220],
      size: [14, 6],
      sprite: `MTApt`,
      style: { pointerEvents: `none`, zIndex: 12 },
    },
    techApt: {
      type: `text`,
      position: [753, 370],
      size: [28, 18],
      value: `0`,
      options: {
        bitmapFont: `cloister18font`,
        bitmapAlign: `center`,
      },
      style: { textAlign: `center`, fontSize: `11px`, color: `#ffffff`, zIndex: 12, overflow: `visible` },
    },

    strengthSpinner: {
      type: `number-spinner`,
      position: [170, 117],
      size: [75, 20],
      options: { statId: `strength` },
    },
    constitutionSpinner: {
      type: `number-spinner`,
      position: [170, 157],
      size: [75, 20],
      options: { statId: `constitution` },
    },
    dexteritySpinner: {
      type: `number-spinner`,
      position: [170, 197],
      size: [75, 20],
      options: { statId: `dexterity` },
    },
    beautySpinner: {
      type: `number-spinner`,
      position: [170, 237],
      size: [75, 20],
      options: { statId: `beauty` },
    },
    intelligenceSpinner: {
      type: `number-spinner`,
      position: [314, 117],
      size: [75, 20],
      options: { statId: `intelligence` },
    },
    willpowerSpinner: {
      type: `number-spinner`,
      position: [314, 157],
      size: [75, 20],
      options: { statId: `willpower` },
    },
    perceptionSpinner: {
      type: `number-spinner`,
      position: [314, 197],
      size: [75, 20],
      options: { statId: `perception` },
    },
    characterSpinner: {
      type: `number-spinner`,
      position: [314, 237],
      size: [75, 20],
      options: { statId: `charisma` },
    },
    healthSpinner: {
      type: `number-spinner`,
      position: [410, 144],
      size: [75, 20],
      options: { statId: `hitPoints`, variant: `htft` },
    },
    fatigueSpinner: {
      type: `number-spinner`,
      position: [410, 215],
      size: [75, 20],
      options: { statId: `fatigue`, variant: `htft` },
    },
  },
} satisfies WidgetDefinition

export = definition
