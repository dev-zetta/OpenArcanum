// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric inputs with independently witnessed original-code results.
const values=[
  {
    "aid": 0,
    "direction": -65,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 538624,
    "direction": 12,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 266863103,
    "direction": -56,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 267911200,
    "direction": 21,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 268435456,
    "direction": -65,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 268959759,
    "direction": -47,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 269549567,
    "direction": 30,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 535836672,
    "direction": -38,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 536870912,
    "direction": -65,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 536871039,
    "direction": 39,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 537919520,
    "direction": -29,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 804257793,
    "direction": 48,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 804847615,
    "direction": -20,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 805306368,
    "direction": -65,
    "expected": {
      "aid": 805320721,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 805306368,
    "direction": -1,
    "expected": {
      "aid": 805320721,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 805834240,
    "direction": 57,
    "expected": {
      "aid": 809504256,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1072169087,
    "direction": -11,
    "expected": {
      "aid": 1071659089,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1073217552,
    "direction": -2147483648,
    "expected": {
      "aid": 1073217536,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1073741824,
    "direction": -65,
    "expected": {
      "aid": 1073756160,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1073741824,
    "direction": 10,
    "expected": {
      "aid": 1074270208,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1074266113,
    "direction": -2,
    "expected": {
      "aid": 1074280449,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1074823167,
    "direction": 4096,
    "expected": {
      "aid": 1074808831,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1341132288,
    "direction": 7,
    "expected": {
      "aid": 1341144576,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1341652992,
    "direction": 9,
    "expected": {
      "aid": 1341655040,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1342177280,
    "direction": -65,
    "expected": {
      "aid": 1342177280,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1342177407,
    "direction": -61,
    "expected": {
      "aid": 1342177407,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1342308368,
    "direction": 16,
    "expected": {
      "aid": 1342439440,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1610481665,
    "direction": -52,
    "expected": {
      "aid": 1610088449,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1610579967,
    "direction": 25,
    "expected": {
      "aid": 1610579967,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1610612736,
    "direction": -65,
    "expected": {
      "aid": 1610612736,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1610747392,
    "direction": -43,
    "expected": {
      "aid": 1610747392,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1878655024,
    "direction": 34,
    "expected": {
      "aid": 1878655024,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1878917136,
    "direction": -34,
    "expected": {
      "aid": 1878917136,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1879048192,
    "direction": -65,
    "expected": {
      "aid": 1879062528,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1879572480,
    "direction": 43,
    "expected": {
      "aid": 1882200064,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1880129535,
    "direction": -25,
    "expected": {
      "aid": 1880129535,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2146435583,
    "direction": 52,
    "expected": {
      "aid": 2146443775,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2147483648,
    "direction": -65,
    "expected": {
      "aid": 2147483648,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2147483696,
    "direction": -16,
    "expected": {
      "aid": 2147483696,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2148532239,
    "direction": 61,
    "expected": {
      "aid": 2152202255,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2414870528,
    "direction": -7,
    "expected": {
      "aid": 2414870528,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2415409152,
    "direction": -4096,
    "expected": {
      "aid": 2415409152,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2415919104,
    "direction": -65,
    "expected": {
      "aid": 2415922688,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2415919105,
    "direction": 10,
    "expected": {
      "aid": 2416443393,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2416443903,
    "direction": 2,
    "expected": {
      "aid": 2416443903,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2682781728,
    "direction": 2147483647,
    "expected": {
      "aid": 2682785312,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2683830287,
    "direction": 11,
    "expected": {
      "aid": 2683830287,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2684354560,
    "direction": -65,
    "expected": {
      "aid": 2684354560,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2684878848,
    "direction": -57,
    "expected": {
      "aid": 2684878848,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2685417472,
    "direction": 20,
    "expected": {
      "aid": 2686466048,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2951741951,
    "direction": -48,
    "expected": {
      "aid": 2948596223,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2952790016,
    "direction": -65,
    "expected": {
      "aid": 2952790016,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2952790048,
    "direction": 29,
    "expected": {
      "aid": 2954362912,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2953838607,
    "direction": -39,
    "expected": {
      "aid": 2953838607,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3219718143,
    "direction": 38,
    "expected": {
      "aid": 3219718143,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3220715520,
    "direction": -30,
    "expected": {
      "aid": 3219142656,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3221225472,
    "direction": -65,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3221749887,
    "direction": 47,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3488088096,
    "direction": -21,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3489136641,
    "direction": 56,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3489660928,
    "direction": -65,
    "expected": {
      "aid": 3489675264,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3489726463,
    "direction": -12,
    "expected": {
      "aid": 3489726463,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3491761664,
    "direction": 65,
    "expected": {
      "aid": 3500150272,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3755999359,
    "direction": -3,
    "expected": {
      "aid": 3756013695,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3758096384,
    "direction": -65,
    "expected": {
      "aid": 3758099968,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3758096400,
    "direction": 1025,
    "expected": {
      "aid": 3825205776,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3759144961,
    "direction": 6,
    "expected": {
      "aid": 3759148033,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 4025024511,
    "direction": -62,
    "expected": {
      "aid": 4021354495,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 4026011136,
    "direction": 15,
    "expected": {
      "aid": 4026011136,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 4026531840,
    "direction": -65,
    "expected": {
      "aid": 4026546176,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 4027056255,
    "direction": -53,
    "expected": {
      "aid": 4027070591,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 4293394448,
    "direction": 24,
    "expected": {
      "aid": 4293394448,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 4294443009,
    "direction": -44,
    "expected": {
      "aid": 4291835905,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2849412938,
    "direction": -753732712,
    "expected": {
      "aid": 2849412938,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2122684896,
    "direction": 610241331,
    "expected": {
      "aid": 2122684896,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2938505213,
    "direction": 387401916,
    "expected": {
      "aid": 2938505213,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1503685456,
    "direction": 1474043623,
    "expected": {
      "aid": 1503685456,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 133411152,
    "direction": 1660092363,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 3022734038,
    "direction": 454550960,
    "expected": {
      "aid": 3022734038,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3290984399,
    "direction": 1710710322,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 789397831,
    "direction": 2138787559,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 4024903945,
    "direction": -190765758,
    "expected": {
      "aid": 4024905481,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2626106884,
    "direction": 165254330,
    "expected": {
      "aid": 2626106372,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3505803444,
    "direction": 1801705463,
    "expected": {
      "aid": 3505813684,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3027243160,
    "direction": 1614191980,
    "expected": {
      "aid": 3027243160,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3804079231,
    "direction": -864113035,
    "expected": {
      "aid": 3804081791,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 4213038686,
    "direction": -1708350919,
    "expected": {
      "aid": 4213046878,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 909836409,
    "direction": -1776565154,
    "expected": {
      "aid": 909850705,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 97776413,
    "direction": 1171512752,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1547125713,
    "direction": -1214603815,
    "expected": {
      "aid": 1547125713,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 413712949,
    "direction": 1857794681,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 1296552152,
    "direction": -1424665545,
    "expected": {
      "aid": 1296562392,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 3379957004,
    "direction": 1324696693,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2175358100,
    "direction": 1498996233,
    "expected": {
      "aid": 2175358100,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2455320478,
    "direction": -1997184601,
    "expected": {
      "aid": 2455322526,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 2125880119,
    "direction": 127925284,
    "expected": {
      "aid": 2125882167,
      "numberRangeExceeded": true
    }
  },
  {
    "aid": 1699834870,
    "direction": 1025973784,
    "expected": {
      "aid": 1699834870,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 621663089,
    "direction": 948048527,
    "expected": {
      "aid": 0,
      "numberRangeExceeded": false
    }
  },
  {
    "aid": 2731158577,
    "direction": 434985593,
    "expected": {
      "aid": 2731158577,
      "numberRangeExceeded": true
    }
  }
] as const
module.exports={values}
export type OwnedProjectileArtValues={values:typeof values}
