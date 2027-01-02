import {paper,papers,sealRange} from './seals'
import type {Hero} from './roster'
import type {Move} from './types'

// Final reach excludes the step. Heights describe the actual path of the
// striking joint, independent of which guard covers the original input.
function strike(startup:number,active:number,recovery:number,reach:number,step:number,from:number,to=from){
  return {startup,active,recovery,reach,step,from,to}
}
function cast(move:keyof typeof papers,startup:number,recovery:number,step=0){
  const {steps,height}=papers[move]
  return strike(startup,steps+1,recovery,sealRange(move),step,height)
}
type Frames=ReturnType<typeof strike>
export const normals:Record<Hero,Partial<Record<Move,Frames>>>={
  // Keep the introductory fighter's timing and cancel tutorial intact.
  ink:{
    jab:strike(7,4,15,110,6,115),cross:strike(7,4,16,116,9,80,89),
    kick:strike(11,4,21,130,14,92,79),heavy:strike(19,5,25,143,10,101,77)
  },
  swift:{
    jab:strike(4,3,12,104,9,109,117),cross:strike(5,3,13,112,15,76,88),
    kick:strike(8,3,17,124,18,76,100),heavy:strike(15,4,24,124,12,83,102),
    advancePalm:strike(7,3,15,104,51,79,95),retreatHook:strike(10,3,17,121,-18,99,80),
    sweep:strike(12,4,21,119,17,20),uppercut:strike(9,4,23,102,16,77,142),
    airKick:strike(5,5,12,114,0,44,24),dive:strike(9,6,15,123,0,16,-6)
  },
  titan:{
    jab:strike(10,5,19,112,5,118,105),cross:strike(9,5,19,118,10,90,73),
    kick:strike(13,5,25,127,14,91,86),heavy:strike(25,6,32,132,15,102,62),
    advancePalm:strike(13,5,22,115,38,84),advanceKick:strike(26,6,33,130,35,102,53),
    retreatHook:strike(16,5,24,119,-8,103,72),retreatKick:strike(21,6,32,131,-13,96,72),
    sweep:strike(19,6,27,124,10,27,14),uppercut:strike(15,6,28,110,11,79,151),
    airKick:strike(10,6,18,117,0,47,16),dive:strike(15,7,21,129,0,23,-8)
  },
  reed:{
    jab:strike(8,3,17,124,9,112),cross:strike(8,3,18,140,8,83),
    kick:strike(12,4,23,153,11,81,92),heavy:strike(20,4,28,168,8,102,84),
    advancePalm:strike(10,3,19,139,33,93),advanceKick:strike(22,4,29,164,26,104,70),
    retreatHook:strike(13,4,21,144,-12,86),retreatKick:strike(16,4,27,178,-32,80),
    sweep:strike(16,4,24,147,9,22),uppercut:strike(13,5,26,122,10,78,149),
    airKick:strike(8,4,16,144,0,32),dive:strike(13,6,19,154,0,21,0)
  },
  kite:{
    jab:strike(6,4,14,108,7,105,124),cross:strike(7,4,15,114,11,70,92),
    kick:strike(10,5,20,122,15,74,125),heavy:strike(18,5,26,138,14,101,62),
    advancePalm:strike(8,4,17,108,44,69,104),advanceKick:strike(19,5,27,138,39,101,57),
    retreatHook:strike(12,4,19,122,-13,68,107),retreatKick:strike(17,5,27,149,-24,77,108),
    sweep:strike(15,4,21,122,15,15,28),uppercut:strike(10,6,23,111,16,75,161),
    airKick:strike(5,8,12,132,0,29,56),dive:strike(10,9,15,145,0,20,-10)
  },
  crane:{
    jab:strike(6,4,16,122,6,108,121),cross:strike(8,4,17,138,10,93,76),
    kick:strike(11,5,22,154,13,85),heavy:strike(21,6,28,161,10,104,53),
    advancePalm:strike(9,4,18,134,34,74,92),advanceKick:strike(23,6,30,162,31,108,52),
    retreatHook:strike(13,4,20,148,-22,103,75),retreatKick:strike(17,5,28,169,-29,93,80),
    sweep:strike(14,6,23,143,14,27,13),uppercut:strike(12,6,26,128,13,75,151),
    airKick:strike(7,7,15,142,0,54,19),dive:strike(11,7,17,151,0,23,-7)
  },
  lock:{
    jab:strike(8,5,16,110,7,111,105),cross:strike(8,5,17,115,12,83,75),
    kick:strike(11,5,23,129,13,94,73),heavy:strike(22,5,30,117,17,99,75),
    advancePalm:strike(11,5,20,111,40,82),advanceKick:strike(23,5,31,124,32,102,63),
    retreatHook:strike(14,5,22,124,-10,96,69),retreatKick:strike(19,5,29,129,-14,91,76),
    sweep:strike(17,5,24,123,12,28,17),uppercut:strike(12,5,24,106,12,76,150),
    airKick:strike(9,5,17,113,0,46,21),dive:strike(14,6,20,122,0,21,-5)
  },
  // Weapon geometry refines the vertical band and retracts the tip.
  // Maru's directional heavies and Swift's two kicks live in their own tables.
  staff:{
    jab:strike(11,3,21,150,3,115),cross:strike(9,5,19,168,7,78),
    kick:strike(14,5,26,180,8,88),heavy:strike(26,6,34,202,9,96),
    advancePalm:strike(12,4,21,161,37,85),retreatHook:strike(16,5,24,173,-20,88),
    sweep:strike(18,6,25,165,7,24),uppercut:strike(14,6,27,144,9,112),
    airKick:strike(10,6,17,167,0,34),dive:strike(15,7,20,170,0,10)
  },
  blade:{
    jab:strike(6,3,16,134,8,114),cross:strike(7,4,17,149,11,78),
    kick:strike(10,4,22,153,14,87),heavy:strike(17,5,27,158,14,102),
    advancePalm:strike(8,3,17,128,47,92),advanceKick:strike(21,5,28,151,34,90),
    retreatHook:strike(11,4,20,121,-17,91),retreatKick:strike(16,4,26,149,-24,81),
    sweep:strike(14,5,23,136,16,24),uppercut:strike(11,5,25,119,14,115),
    airKick:strike(6,5,14,131,0,32),dive:strike(11,6,18,142,0,12)
  },
  seal:{
    jab:cast('jab',10,19),cross:cast('cross',7,18),kick:cast('kick',10,23),
    heavy:cast('heavy',23,29),signature:cast('signature',9,21),
    advancePalm:cast('advancePalm',12,21,18),advanceKick:cast('advanceKick',25,31,16),
    retreatHook:cast('retreatHook',15,22,-21),retreatKick:cast('retreatKick',20,30,-30),
    sweep:cast('sweep',17,25),uppercut:cast('uppercut',13,26),
    lowHook:cast('lowHook',8,18),heel:cast('heel',14,26),
    airKick:cast('airKick',8,14),dive:cast('dive',12,18)
  }
}

// Keep pad captions short enough for the compact landscape layout.
const names:Partial<Record<Hero,Partial<Record<Move,string>>>>={
  ink:{jab:'앞손',heavy:'돌려차기'},
  swift:{jab:'속권',heavy:'쌍월각',advancePalm:'파고들기',retreatHook:'되치기',airKick:'제비차기',dive:'사선각'},
  titan:{jab:'철권',heavy:'낙철권',advancePalm:'밀치기',advanceKick:'쌍망치',retreatHook:'팔꿈치',retreatKick:'철벽장',airKick:'공중추',dive:'낙석'},
  reed:{jab:'손날',heavy:'창풍각',advancePalm:'긴 손날',advanceKick:'쪼개기',retreatHook:'찔러치기',retreatKick:'밀어차기',airKick:'뻗어차기',dive:'창끝차기'},
  kite:{jab:'올려치기',heavy:'학익각',advancePalm:'무릎치기',advanceKick:'학익찍기',retreatHook:'무릎반격',retreatKick:'올려차기',uppercut:'무릎차기',airKick:'날개차기',dive:'양발찍기'},
  crane:{jab:'앞차기',heavy:'도끼차기',advancePalm:'딛고차기',advanceKick:'감아찍기',retreatHook:'뒤차기',retreatKick:'옆차기',uppercut:'올려차기',airKick:'가위차기',dive:'뒤꿈치'},
  lock:{jab:'손바닥',heavy:'양손 밀기',advancePalm:'밀어붙임',advanceKick:'내리밀기',retreatHook:'빗장손',retreatKick:'버팀장',airKick:'공중장',dive:'덮치기'},
  staff:{jab:'봉 찌르기',heavy:'내리치기',sweep:'봉 쓸기',dive:'찍어치기'},
  blade:{jab:'칼끝',heavy:'교차 베기',sweep:'발목베기',dive:'내리꽂기'}
}
export function normalName(hero:Hero,move:Move){
  return hero==='seal'?paper(move)?.name:names[hero]?.[move]
}
