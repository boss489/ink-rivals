import {disc,patch,garment,sleeve,headwear,mantle,cuff,finishWeapon,stamp} from './wardrobe-art'
import type {Look,Motif} from './wardrobe'
import {normals} from './normals'
import {casting,papers,palmOffset} from './seals'
import {bossCostume,bossMantle,bossTorso,bossShoulder,bossHead} from './boss-art'
import type {BossCue,BossSign} from './boss-cues'
import {longThrow,slamTick,superBeat,superHeight,supers} from './supers'
import {actIndex,isBoss} from './story'
import {swiftKick,swiftKicks,heelHeight,directionInfo,isThrow,directionThrow} from './direction'
// Feet, fist and torso keyframes are authored in fight-space units. Positive X
// is always forward. The simulation owns facing, contact and all frame counts.
import {armed,usesWeapon} from './weapons'
import { MOVES,moveData,weaponStrike } from './combat'
import { heroes, arts, routeInfo, type Hero, type ArtId } from './roster'
import type { Fighter, Gear, HitEvent, Move, Skin } from './types'

type Point = [number, number]
type Pose = {
  weapon?:{angle:number,length:number,span:number,tip:Point,staff:boolean,attacking:boolean}
  hip: Point, chest: Point, head: Point,
  rearKnee: Point, rearAnkle: Point, knee: Point, ankle: Point,
  rearElbow: Point, rearHand: Point, elbow: Point, hand: Point,
  tilt: number, twist: number
}
type Ctx = CanvasRenderingContext2D
const { sin, cos, PI, min, max, hypot, atan2 } = Math
const clamp = (n: number) => max(0, min(n, 1))
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const between = (a: Point, b: Point, t: number): Point => [mix(a[0],b[0],t), mix(a[1],b[1],t)]
const offset = (p: Point, x: number, y: number): Point => [p[0]+x, p[1]+y]

function pose(
  hip: Point, chest: Point, head: Point,
  rearKnee: Point, rearAnkle: Point, knee: Point, ankle: Point,
  rearElbow: Point, rearHand: Point, elbow: Point, hand: Point,
  tilt = 0, twist = 9
): Pose {
  return { hip, chest, head, rearKnee, rearAnkle, knee, ankle, rearElbow, rearHand, elbow, hand, tilt, twist }
}
const joints = ['hip','chest','head','rearKnee','rearAnkle','knee','ankle','rearElbow','rearHand','elbow','hand'] as const
// The hands swing in arcs around the elbows, avoiding the loss of forearm
// length that a straight interpolation causes when a punch changes direction.
function swingHand(a: Pose, b: Pose, p: Pose, t: number, rear: boolean): Point {
  const hand = rear ? 'rearHand' : 'hand'
  const elbow = rear ? 'rearElbow' : 'elbow'
  const ax = a[hand][0]-a[elbow][0], ay = a[hand][1]-a[elbow][1]
  const bx = b[hand][0]-b[elbow][0], by = b[hand][1]-b[elbow][1]
  const from = atan2(ay,ax), to = atan2(by,bx)
  const delta = to-from
  // In a reverse swing, drop the free fist under the torso.
  const turn = Math.abs(delta)>PI*1.36 ? delta-Math.sign(delta)*2*PI : delta
  const angle = from+turn*t
  const r = mix(hypot(ax,ay),hypot(bx,by),t)
  return offset(p[elbow],cos(angle)*r,sin(angle)*r)
}
function tween(a: Pose, b: Pose, amount: number) {
  const t = clamp(amount)
  const p = { tilt: mix(a.tilt,b.tilt,t), twist: mix(a.twist,b.twist,t) } as Pose
  for (const j of joints) p[j] = between(a[j],b[j],t)
  if (t>0 && t<1) {
    p.hand = swingHand(a,b,p,t,false)
    p.rearHand = swingHand(a,b,p,t,true)
  }
  return p
}

const ready = pose(
  [-5,-64],[6,-104],[16,-132], [-22,-30],[-54,-7],[34,-53],[42,-7],
  [-12,-74],[16,-99], [37,-80],[52,-110], .03
)

// Lead hands, shoulders and weight-bearing legs are character-specific.
// Feet remain in the same local units as the hurtboxes.
const stances:Record<Hero,Pose>={
  seal:pose([-12,-67],[-23,-110],[-12,-136],[-33,-39],[-46,-7],[23,-50],[54,-7],
    [-54,-106],[-48,-143],[11,-83],[45,-97],-.06),
  ink:ready,
  crane:pose([-4,-71],[-18,-109],[-14,-138],[-13,-39],[-28,-7],[33,-96],[17,-62],
    [-52,-98],[-76,-126],[20,-89],[46,-118],-.15),
  lock:pose([-10,-49],[10,-81],[34,-104],[-47,-25],[-76,-7],[37,-44],[54,-7],
    [-21,-50],[20,-55],[49,-69],[70,-84],.38),
  staff:pose([-16,-62],[-7,-104],[1,-134],[-42,-32],[-69,-7],[31,-48],[48,-7],
    [-39,-76],[4,-68],[32,-75],[52,-103],.12),
  blade:pose([-9,-53],[-12,-94],[1,-121],[-43,-29],[-78,-7],[33,-49],[59,-7],
    [-42,-65],[-63,-89],[21,-65],[53,-77],-.08),
  swift:pose([-16,-54],[9,-88],[29,-109], [-41,-24],[-74,-7],[26,-49],[47,-7],
    [-25,-72],[-45,-45], [40,-72],[57,-99], .15,11),
  titan:pose([-7,-61],[2,-102],[13,-129], [-39,-37],[-57,-7],[34,-44],[57,-7],
    [-36,-77],[-5,-71], [44,-86],[54,-120], .16,13),
  reed:pose([-10,-69],[-14,-113],[-6,-144], [-28,-33],[-52,-7],[32,-57],[53,-7],
    [-40,-84],[-3,-91], [31,-86],[68,-97], .02,11),
  kite:pose([-8,-72],[-13,-111],[-4,-137], [-6,-34],[-19,-7],[31,-89],[17,-52],
    [-49,-99],[-63,-68], [28,-99],[51,-123], -.06,11)
}
const builds:Record<Hero,number>={seal:.92,crane:.9,lock:1.38,staff:1,blade:.94,ink:1,swift:.86,titan:1.32,reed:.96,kite:.9}

// Only the pre-fight portrait uses these poses. Return to the school stance
// before the first live tick, without changing the rig used by strikePoint.
const entrances:Partial<Record<BossSign,Pose>>={
  // Open the seal with both hands raised.
  void:pose([0,-70],[-2,-112],[1,-140],[-24,-38],[-41,-7],[28,-42],[38,-7],
    [-45,-108],[-65,-139],[43,-108],[63,-139],-.08),
  // Settle into a boatman's deep, wide stance under the brim.
  tide:pose([-16,-40],[10,-75],[29,-100],[-51,-31],[-83,-7],[32,-44],[51,-7],
    [-18,-49],[23,-36],[47,-59],[69,-88],.23),
  // Balance on the rear foot with the leading shin folded under the knee.
  mirror:pose([-5,-74],[-23,-111],[-20,-140],[-10,-40],[-13,-7],[34,-100],[5,-71],
    [-59,-103],[-90,-86],[12,-86],[48,-84],-.21),
  // One hammer fist overhead, the other braced against the breastplate.
  kiln:pose([-5,-54],[9,-94],[22,-121],[-41,-37],[-62,-7],[37,-48],[52,-7],
    [-31,-115],[-29,-155],[42,-72],[12,-88],.14,14),
  // Sweep a wing back and reach forward to strike the bell.
  bell:pose([-11,-67],[10,-103],[29,-124],[-46,-43],[-69,-7],[23,-47],[32,-7],
    [-32,-114],[-63,-139],[45,-80],[78,-102],.25),
  // Gatekeeper stance, arms spread to catch the opponent.
  root:pose([0,-74],[-4,-123],[1,-149],[-40,-45],[-57,-7],[41,-45],[57,-7],
    [-48,-105],[-73,-73],[42,-105],[69,-73],.04,15),
  // Hold both pans level, elbows tucked below the beam.
  verdict:pose([0,-68],[0,-107],[4,-135],[-27,-40],[-32,-7],[28,-42],[36,-7],
    [-33,-81],[-68,-99],[34,-81],[69,-99],0,12),
  // Draw the blade low across the petals, free hand high behind.
  flood:pose([-16,-51],[5,-87],[24,-111],[-45,-34],[-80,-7],[28,-45],[43,-7],
    [-35,-92],[-60,-121],[31,-59],[62,-48],.2)
}

const rush = pose(
  [-8,-58],[14,-94],[31,-120], [-31,-27],[-62,-7],[33,-54],[46,-7],
  [-17,-73],[17,-83], [49,-76],[68,-96], .1
)
const shell = pose(
  [-7,-66],[0,-108],[10,-135], [-19,-30],[-46,-7],[29,-51],[34,-7],
  [3,-79],[23,-109], [40,-92],[40,-126], -.03
)
const king = pose(
  [-6,-63],[1,-109],[12,-137], [-35,-34],[-61,-7],[37,-51],[51,-7],
  [-28,-79],[7,-88], [41,-83],[66,-103], .07
)
const block = pose(
  [-11,-60],[-4,-98],[5,-122], [-29,-32],[-54,-7],[28,-53],[42,-7],
  [22,-87],[28,-119], [37,-95],[41,-130], .17
)
const stagger = pose(
  [-13,-59],[-35,-96],[-50,-122], [-30,-24],[-54,-7],[26,-45],[42,-7],
  [-66,-76],[-42,-49], [4,-78],[32,-96], -.55
)
const stun = pose(
  [-7,-52],[15,-88],[36,-105], [-31,-30],[-54,-7],[34,-49],[42,-7],
  [-12,-61],[10,-38], [39,-67],[45,-39], .53
)
const roll = pose(
  [-14,-36],[16,-63],[41,-71], [-35,-11],[-73,-7],[29,-38],[53,-7],
  [-22,-47],[-50,-36], [43,-40],[62,-62], .23
)
// Low poses tuck the rear knee. The standing jab passes over the head while
// the low guard puts a forearm in front of the lead shin.
const crouch = pose(
  [-18,-27],[7,-51],[27,-67], [-43,-14],[-73,-7],[18,-42],[41,-7],
  [-23,-30],[11,-33], [44,-35],[58,-64], .09
)
const lowGuard = pose(
  [-18,-27],[2,-52],[17,-68], [-43,-14],[-73,-7],[18,-42],[40,-7],
  [9,-24],[27,-48], [44,-22],[50,-56], .14
)
// Jump height is applied by the camera, not by the skeleton. The trailing
// leg extends at takeoff, folds under the hips and then reaches for the floor.
const liftOff = pose(
  [-5,-70],[4,-110],[14,-136], [-20,-33],[-53,-10],[35,-76],[27,-36],
  [-28,-83],[-51,-61], [39,-107],[40,-139], -.08
)
const tuck = pose(
  [-6,-57],[12,-91],[30,-111], [-1,-21],[-39,-29],[32,-76],[21,-38],
  [-20,-68],[13,-74], [48,-77],[64,-106], .24
)
const descend = pose(
  [-8,-60],[8,-96],[22,-120], [-24,-28],[-55,-13],[31,-57],[47,-15],
  [-27,-73],[5,-81], [46,-78],[63,-106], .16
)
const landing = pose(
  [-9,-39],[17,-67],[40,-83], [-25,-10],[-64,-7],[31,-45],[51,-7],
  [-24,-44],[-42,-14], [51,-42],[72,-67], .25
)
const pivot = pose(
  [-12,-65],[-26,-100],[-27,-128], [-10,-30],[0,-7],[-41,-45],[-76,-33],
  [-59,-82],[-35,-99], [10,-85],[37,-65], -.05,-11
)
function flight(f: Fighter) {
  const rising = f.vy>0
  return tween(tuck,rising ? liftOff : descend,ease(Math.abs(f.vy)/9.5))
}
// Chamber and contact poses. The shoulders reverse depth in the cross, and
// the lead knee folds high before the heel whips out on the heavy kick.
type Base='jab'|'cross'|'kick'|'heavy'|'sweep'|'uppercut'|'airKick'|'dive'|'special'|'smash'
const chamber: Record<Base,Pose> = {
  jab: pose([-10,-62],[1,-100],[13,-128], [-26,-28],[-54,-7],[30,-53],[42,-7],
    [-8,-69],[19,-95], [22,-76],[37,-105], .08),
  cross: pose([-12,-53],[-2,-91],[10,-115], [-27,-22],[-54,-7],[28,-49],[42,-7],
    [-41,-70],[-7,-66], [38,-78],[56,-104], .11),
  kick: pose([1,-66],[1,-106],[11,-134], [-7,-35],[-27,-7],[42,-70],[24,-35],
    [-27,-74],[3,-89], [36,-79],[44,-111], .08),
  heavy: pose([6,-68],[-14,-103],[-13,-129], [1,-35],[-13,-7],[44,-91],[38,-49],
    [-45,-80],[-9,-91], [20,-85],[34,-114], -.13),
  sweep: pose([-21,-26],[-34,-64],[-22,-88], [-41,-10],[-74,-7],[16,-39],[32,-7],
    [-68,-36],[-91,-12], [8,-52],[23,-80], .06),
  uppercut: pose([-14,-38],[1,-72],[20,-93], [-35,-10],[-68,-7],[25,-45],[44,-7],
    [-32,-48],[-3,-38], [34,-57],[52,-83], .02),
  airKick: pose([-11,-56],[-17,-96],[-8,-122], [-26,-24],[-63,-34],[28,-71],[10,-37],
    [-58,-78],[-29,-92], [20,-81],[37,-111], -.02),
  dive: pose([-8,-59],[1,-97],[17,-120], [-31,-28],[-67,-43],[30,-78],[38,-39],
    [-39,-76],[-62,-98], [38,-80],[52,-109], .32),
  special: pose([-19,-50],[5,-84],[25,-104], [-32,-23],[-68,-7],[22,-53],[42,-7],
    [-37,-70],[-11,-60], [45,-83],[72,-98], .24, 15),
  smash: pose([-23,-57],[-22,-98],[-9,-125], [-51,-37],[-70,-7],[20,-51],[42,-7],
    [-72,-99],[-58,-130], [23,-84],[58,-101], .16, 16)
}
const impact: Record<Base, Pose> = {
  jab: pose([0,-65],[19,-104],[25,-131], [-19,-31],[-54,-7],[38,-50],[42,-7],
    [0,-72],[27,-94], [59,-109],[89,-115], .11),
  cross: pose([6,-57],[27,-91],[39,-115], [-15,-28],[-48,-7],[45,-45],[50,-7],
    [67,-80],[96,-79], [-8,-76],[17,-95], .18, -12),
  kick: pose([20,-72],[-10,-103],[-14,-131], [13,-37],[0,-7],[61,-79],[101,-89],
    [-51,-84],[-77,-105], [22,-83],[46,-106], -.16),
  heavy: pose([27,-77],[-10,-100],[-23,-126], [19,-37],[2,-7],[68,-95],[109,-109],
    [-47,-89],[-76,-75], [18,-76],[40,-98], -.29),
  sweep: pose([17,-33],[-20,-50],[-27,-76], [-11,-12],[-49,-7],[56,-32],[96,-23],
    [-54,-40],[-75,-11], [19,-42],[39,-66], -.14),
  uppercut: pose([11,-76],[32,-112],[36,-141], [-12,-39],[-41,-8],[47,-53],[54,-7],
    [76,-101],[86,-132], [1,-85],[24,-103], -.22,-12),
  airKick: pose([13,-58],[-24,-78],[-33,-104], [-12,-30],[-49,-43],[52,-47],[90,-32],
    [-65,-60],[-96,-71], [15,-74],[30,-104], -.09),
  dive: pose([37,-66],[10,-97],[20,-123], [1,-49],[-33,-59],[72,-40],[108,-15],
    [-32,-94],[-60,-108], [47,-85],[74,-101], .32),
  special: pose([19,-56],[53,-87],[73,-108], [-10,-28],[-48,-7],[59,-48],[79,-7],
    [91,-89],[123,-96], [6,-71],[-19,-57], .25, -13),
  smash: pose([17,-54],[49,-88],[65,-111], [-14,-27],[-52,-7],[59,-46],[75,-7],
    [93,-89],[124,-81], [5,-70],[-26,-64], .14, -14)
}

// A straight punch at full reach becomes a compact hook at chest-to-chest
// range. A knee replaces the outstretched foot at the same point. This is
// purely pose selection; actual collision is owned by the simulation.
const inside: Record<Base, Pose> = {
  jab: pose([-4,-62],[7,-102],[14,-128], [-23,-30],[-54,-7],[35,-48],[42,-7],
    [-12,-71],[16,-91], [36,-79],[50,-108], .12),
  cross: pose([-7,-52],[7,-88],[16,-114], [-25,-24],[-54,-7],[33,-47],[47,-7],
    [39,-57],[53,-84], [-24,-68],[1,-88], .12,-11),
  kick: pose([8,-72],[-17,-104],[-21,-131], [10,-35],[-6,-7],[46,-90],[26,-55],
    [-58,-87],[-84,-107], [17,-84],[33,-113], -.14),
  heavy: pose([16,-75],[-16,-102],[-21,-128], [6,-38],[-9,-7],[42,-111],[48,-76],
    [-47,-88],[-72,-70], [14,-82],[32,-103], -.27),
  sweep: pose([-24,-30],[-58,-52],[-61,-78], [-38,-11],[-76,-7],[14,-35],[50,-23],
    [-84,-36],[-104,-11], [-18,-51],[1,-75], -.08),
  uppercut: pose([-1,-71],[5,-111],[11,-139], [-21,-36],[-51,-7],[38,-49],[45,-7],
    [46,-101],[51,-132], [-25,-86],[-3,-105], -.16,-10),
  airKick: pose([-19,-57],[-53,-78],[-59,-103], [-38,-25],[-77,-31],[18,-48],[50,-31],
    [-95,-64],[-121,-83], [-15,-67],[4,-97], -.07),
  dive: pose([-7,-68],[-35,-99],[-26,-124], [-44,-54],[-76,-63],[25,-44],[53,-16],
    [-76,-94],[-104,-108], [2,-88],[28,-106], .29),
  special: pose([-4,-53],[12,-91],[19,-117], [-21,-26],[-54,-7],[35,-48],[47,-7],
    [44,-73],[53,-99], [-25,-73],[-50,-50], .18,-10),
  smash: pose([-4,-56],[11,-94],[16,-122], [-22,-27],[-58,-7],[39,-49],[48,-7],
    [37,-67],[52,-89], [-22,-70],[-48,-50], .12,-11)
}

// Each extra strike has a loading pose, two distances for actual contact
// and a local brush attached to the joint doing the work. Multi-hit actions
// swap the whole form with each hit, even during a hit-stop.
type Stroke=[number,number,number,number]
type Form={
  load:Pose, close:Pose, far:Pose,
  joint:typeof joints[number], brush:Stroke
}
const clasp=pose([0,-58],[19,-96],[26,-121],[-26,-27],[-58,-7],[35,-47],[45,-7],
  [43,-75],[56,-95],[53,-88],[63,-111],.22,7)
const lift=pose([-4,-68],[4,-111],[14,-136],[-32,-35],[-57,-7],[34,-49],[49,-7],
  [-35,-127],[-26,-157],[36,-138],[15,-162],-.13)
const ground=pose([1,-34],[34,-54],[60,-69],[-31,-20],[-62,-7],[35,-38],[34,-7],
  [52,-34],[66,-10],[74,-39],[78,-11],.65,-8)
const headKick=pose([1,-71],[-18,-107],[-19,-135],[2,-40],[-13,-7],[36,-105],[49,-147],
  [-60,-90],[-85,-113],[16,-87],[35,-112],-.11)
const leap=pose([12,-76],[-14,-108],[-20,-136],[5,-37],[-2,-7],[44,-94],[19,-58],
  [-49,-85],[-74,-107],[17,-86],[35,-113],-.22)
const lunge=pose([18,-48],[44,-82],[62,-103],[-15,-26],[-54,-7],[57,-42],[65,-7],
  [84,-83],[119,-82],[3,-66],[-28,-71],.32,-12)
const plunge=pose([10,-63],[17,-102],[30,-128],[-27,-43],[-64,-61],[47,-45],[74,-11],
  [-26,-110],[-45,-140],[49,-113],[60,-142],.24)
const lowPunch=pose([2,-30],[29,-60],[44,-82],[-28,-9],[-68,-7],[34,-37],[45,-7],
  [68,-49],[94,-71],[-14,-37],[-46,-49],.25,-10)

const jabBurst:Form={load:chamber.jab,close:inside.jab,far:{...impact.jab,hand:[91,-102]},joint:'hand',brush:[-.18,150,21,15]}
const bodyBurst:Form={load:chamber.cross,close:inside.cross,far:impact.cross,joint:'rearHand',brush:[.12,150,-35,16]}
const hookBurst:Form={
  load:chamber.uppercut,close:{...inside.jab,elbow:[33,-65],hand:[56,-95]},
  far:{...impact.cross,elbow:[66,-66],hand:[96,-93],rearElbow:[-8,-67],rearHand:[-34,-88],twist:13},
  joint:'hand',brush:[-.72,133,-76,20]
}
const flurry=[jabBurst,bodyBurst,hookBurst]
const flash:Form[]=[
  // Sink into the ribs, spring up with the other hand, then drive through.
  {load:{...chamber.cross,hand:[32,-117]},close:{...inside.cross,rearHand:[53,-68]},
    far:{...lunge,rearHand:[99,-68],rearElbow:[69,-86]},joint:'rearHand',brush:[.38,151,-46,14]},
  {load:{...chamber.uppercut,hand:[25,-55]},close:{...inside.jab,hand:[51,-109],elbow:[30,-79]},
    far:{...impact.uppercut,hand:[103,-109],elbow:[78,-81],rearElbow:[-4,-72],rearHand:[12,-102]},
    joint:'hand',brush:[-.75,165,-56,16]},
  {load:{...chamber.kick,rearHand:[-18,-76]},close:inside.special,
    far:{...impact.special,rearHand:[116,-90]},joint:'rearHand',brush:[-.03,242,4,27]}
]
const brace=pose([-3,-41],[28,-74],[44,-99],[-34,-20],[-65,-7],[42,-46],[53,-7],
  [59,-61],[71,-91],[51,-78],[76,-73],.5)
const signatures:Record<Exclude<Hero,'staff'|'blade'>,Form>={
  seal:{load:{...stances.seal,hand:[0,-88],rearHand:[-8,-74]},close:{...brace,hand:[47,-71],rearHand:[52,-83]},
    far:{...brace,hand:[90,-66],rearHand:[94,-84]},joint:'rearHand',brush:[.02,114,11,15]},
  crane:{load:leap,close:inside.heavy,far:{...impact.kick,ankle:[126,-91]},joint:'ankle',brush:[-.28,176,44,19]},
  lock:{load:clasp,close:brace,far:{...brace,hand:[97,-66],rearHand:[88,-97]},joint:'hand',brush:[.2,156,38,28]},
  ink:{
    load:{...roll,rearElbow:[-24,-68],rearHand:[7,-74]},
    close:{...inside.cross,rearElbow:[49,-91],rearHand:[18,-71]},
    far:{...lunge,rearElbow:[87,-87],rearHand:[54,-70],hand:[32,-103],elbow:[10,-77]},
    joint:'rearElbow',brush:[-.16,162,9,23]
  },
  swift:{load:chamber.kick,close:inside.kick,far:{...impact.kick,ankle:[96,-75]},joint:'ankle',brush:[-.48,144,-76,15]},
  titan:{
    load:{...chamber.smash,rearHand:[-32,-147],rearElbow:[-66,-121]},
    close:{...inside.smash,rearElbow:[15,-101],rearHand:[51,-91]},
    far:{...impact.cross,rearElbow:[62,-114],rearHand:[82,-83]},
    joint:'rearHand',brush:[1.09,133,-52,25]
  },
  reed:{
    load:leap,close:inside.kick,
    far:pose([46,-69],[8,-90],[-2,-117],[22,-42],[1,-7],[91,-70],[134,-77],
      [-31,-68],[-63,-79],[43,-83],[63,-106],-.29),
    joint:'ankle',brush:[-.06,171,8,18]
  },
  kite:{
    load:crouch,close:leap,far:{...leap,hip:[35,-79],knee:[76,-102],ankle:[58,-64],rearKnee:[18,-46],
      chest:[17,-114],head:[22,-142],elbow:[49,-98],hand:[61,-129]},
    joint:'knee',brush:[-1.21,109,-82,21]
  }
}
const secondKick:Form={load:chamber.heavy,close:inside.heavy,far:{...impact.heavy,ankle:[99,-109]},joint:'ankle',brush:[-.26,163,61,18]}
// Crane's first heel is supported by a deep pivot. The second crosses
// the hips above the raised knee, then drops from overhead.
const craneWheel:Form[]=[
  {load:pose([-12,-36],[-42,-57],[-31,-86],[-42,-37],[-55,-7],[28,-53],[8,-16],
    [-57,-37],[-51,-8],[-10,-51],[19,-76],-.24,-12),
    close:{...crouch,hip:[5,-34],chest:[-28,-56],head:[-39,-82],knee:[37,-35],ankle:[65,-23],rearHand:[-51,-11]},
    far:pose([34,-33],[-15,-55],[-26,-79],[8,-30],[-22,-7],[91,-31],[143,-23],
       [-52,-39],[-47,-9],[12,-45],[49,-62],-.48,-14),joint:'ankle',brush:[.04,214,12,15]},
  {load:pose([9,-70],[-13,-103],[-24,-132],[9,-100],[-23,-144],[39,-39],[58,-7],
    [-47,-77],[-72,-102],[14,-72],[37,-98],-.23,-12),
    close:pose([17,-69],[-5,-97],[-16,-121],[46,-129],[60,-103],[16,-35],[4,-7],
    [-38,-73],[-57,-97],[16,-69],[36,-92],-.23,-12),
    far:pose([32,-69],[2,-95],[-12,-121],[103,-130],[158,-103],[13,-34],[0,-7],
    [-33,-72],[-57,-94],[29,-64],[53,-87],-.34,-12),joint:'rearAnkle',brush:[1.04,236,-44,26]}
]
// Lock each release to the palm. The projectile travels on its own after
// release, so the arms never stretch out to the defender's position.
function sealForm(load:Pose,release:Pose):Form{
  return {load,close:release,far:release,joint:'hand',brush:[0,60,0,9]}
}
const finishers:Partial<Record<Hero,Form>>={
  seal:sealForm(
    pose([-22,-65],[-37,-109],[-29,-134],[-46,-35],[-66,-7],[8,-65],[27,-7],
      [-64,-135],[-34,-163],[-5,-126],[-19,-158],-.24),
    pose([-8,-47],[10,-84],[28,-112],[-41,-24],[-76,-7],[39,-45],[58,-7],
      [28,-104],[53,-89],[31,-54],[56,-72],.25)),
  ink:{
    load:pose([-23,-32],[8,-58],[26,-79],[-46,-16],[-76,-7],[21,-44],[38,-7],
      [-27,-46],[-57,-62],[36,-53],[52,-83],.45,14),
    close:{...inside.special,rearElbow:[27,-64],rearHand:[52,-80],hand:[-56,-80]},
    far:{...lunge,rearHand:[125,-80],rearElbow:[87,-82],hand:[-30,-95]},
    joint:'rearHand',brush:[-.06,245,9,27]
  },
  crane:{load:headKick,close:inside.heavy,far:{...impact.heavy,hip:[37,-82],knee:[89,-103],ankle:[143,-107]},joint:'ankle',brush:[.79,234,81,27]},
  lock:{load:roll,close:clasp,far:{...lunge,elbow:[55,-90],hand:[98,-72],rearElbow:[42,-95],rearHand:[91,-98]},joint:'hand',brush:[-.15,184,13,39]},
  titan:{
    load:lift,close:{...ground,rearHand:[43,-17],hand:[54,-14],head:[44,-72]},
    far:{...ground,rearHand:[81,-16],hand:[93,-12],elbow:[86,-44]},
    joint:'hand',brush:[1.16,165,-24,34]
  },
  reed:{load:pose([-19,-65],[-35,-102],[-44,-130],[-37,-35],[-67,-7],[20,-46],[39,-7],
       [-46,-82],[-55,-75],[0,-95],[19,-111],-.18,-10),
    close:{...inside.special,hand:[43,-70],rearHand:[56,-83],elbow:[13,-60],rearElbow:[24,-91]},
    far:{...lunge,hand:[59,-70],rearHand:[116,-83],rearElbow:[78,-97],elbow:[32,-62]},
    joint:'rearHand',brush:[-.025,245,4,19]},
  kite:{load:{...tuck,hip:[-9,-86],rearKnee:[-58,-66],rearAnkle:[-78,-93],knee:[40,-117],ankle:[22,-77]},
    close:pose([4,-79],[-4,-99],[-19,-127],[-31,-44],[-65,-52],[43,-67],[56,-23],
      [-51,-94],[-81,-109],[17,-79],[41,-99],-.19),
    far:pose([29,-78],[14,-102],[1,-130],[-19,-44],[-62,-53],[72,-65],[109,-23],
      [-42,-88],[-75,-113],[31,-85],[56,-108],.18),joint:'ankle',brush:[1.16,211,-35,31]}
}
// Unique authored contact forms, including crossed rear kick, heel drop,
// rising knee, spinning aerial knee and double-foot smash.
const airTrioForms:Form[]=[
 {load:{...tuck,knee:[44,-101],ankle:[11,-71]},close:pose([7,-70],[-17,-101],[-28,-129],[-31,-38],[-52,-56],[48,-85],[83,-51],[-55,-83],[-77,-108],[12,-89],[33,-115],-.24),far:pose([16,-65],[-15,-96],[-29,-123],[-25,-33],[-58,-55],[63,-77],[113,-58],[-56,-83],[-85,-101],[5,-79],[22,-110],-.3),joint:'ankle',brush:[.36,188,29,19]},
 {load:{...tuck,hip:[19,-69],rearKnee:[-16,-98],rearAnkle:[-38,-65]},close:pose([8,-70],[-22,-93],[-31,-121],[40,-80],[78,-104],[-32,-35],[-57,-57],[-61,-84],[-77,-116],[0,-67],[19,-102],-.29),far:pose([18,-66],[-13,-99],[-26,-128],[61,-84],[110,-106],[-25,-40],[-59,-57],[-51,-86],[-84,-112],[6,-61],[29,-86],-.27),joint:'rearAnkle',brush:[-.51,199,-17,22]},
 {load:{...tuck,head:[-24,-137],knee:[38,-123],ankle:[57,-154]},close:pose([-7,-76],[-33,-101],[-44,-129],[-26,-55],[-60,-45],[30,-54],[64,-6],[-62,-113],[-74,-144],[-5,-79],[18,-108],-.31),far:pose([13,-73],[-16,-96],[-29,-124],[-31,-48],[-66,-55],[50,-48],[89,-6],[-56,-101],[-80,-120],[-1,-79],[32,-108],-.18),joint:'ankle',brush:[1.14,212,47,27]}
]
const airVaultForms:Form[]=[
 {load:{...tuck,knee:[39,-82],ankle:[11,-48]},close:{...leap,knee:[56,-114],ankle:[31,-85],rearAnkle:[-53,-54]},far:{...leap,hip:[25,-65],chest:[8,-104],head:[-2,-133],knee:[98,-123],ankle:[67,-88],rearKnee:[-12,-40],rearAnkle:[-52,-26]},joint:'knee',brush:[-1.21,171,-21,24]},
 {load:{...tuck,rearKnee:[23,-105],rearAnkle:[-5,-72]},close:{...airTrioForms[1].close,rearAnkle:[82,-89]},far:{...airTrioForms[1].far,rearKnee:[69,-93],rearAnkle:[116,-119]},joint:'rearAnkle',brush:[-.7,195,-19,23]}
]
const airMeteorForms:Form[]=[
 {load:{...tuck,hip:[12,-78],rearKnee:[-17,-88]},close:{...airVaultForms[0].close,knee:[62,-85],ankle:[42,-54]},far:{...airVaultForms[0].far,knee:[98,-92],ankle:[70,-54]},joint:'knee',brush:[-.62,165,-25,21]},
 {load:{...tuck,knee:[55,-99],rearKnee:[22,-93],rearAnkle:[-9,-78]},close:pose([-22,-72],[-43,-106],[-56,-131],[27,-44],[61,-7],[40,-50],[79,-9],[-60,-87],[-81,-111],[-15,-79],[7,-110],-.2),far:pose([0,-73],[-25,-107],[-40,-132],[42,-48],[86,-7],[60,-48],[104,-7],[-59,-90],[-88,-117],[-6,-77],[14,-110],-.28),joint:'ankle',brush:[1.34,221,40,29]}
]
const flurryFinisher:Form={load:{...chamber.cross,rearHand:[-50,-96],rearElbow:[-35,-63]},close:{...lunge,rearElbow:[45,-88],rearHand:[-16,-98]},far:{...lunge,hip:[33,-56],chest:[75,-77],head:[85,-100],rearElbow:[117,-91],rearHand:[65,-104],hand:[37,-71],elbow:[19,-51]},joint:'rearElbow',brush:[-.08,194,17,27]}
const slideLauncher:Form={load:{...crouch,knee:[56,-24],ankle:[45,-7]},close:{...lift,knee:[52,-109],ankle:[33,-82]},far:{...lift,chest:[12,-105],head:[12,-134],hip:[23,-65],knee:[89,-131],ankle:[62,-93],rearKnee:[-18,-36],rearAnkle:[-46,-7]},joint:'knee',brush:[-1.12,175,-39,24]}
const airClasp=pose([-4,-68],[13,-99],[6,-128],[-33,-43],[-64,-59],[34,-60],[28,-28],
  [24,-73],[55,-79],[49,-114],[62,-94],.28)
const airSqueeze=pose([-6,-65],[-4,-103],[-12,-132],[-24,-38],[-55,-56],[35,-80],[13,-45],
  [3,-66],[41,-81],[36,-112],[31,-88],-.18)
const airCaptured:Pose={...tuck,chest:[6,-93],head:[9,-119],hand:[38,-88],rearHand:[-23,-55]}
const airDrop:Pose={...ground,elbow:[67,-57],hand:[76,-24],rearElbow:[28,-31],rearHand:[58,-17]}
const techniques:Record<Exclude<Move,Base|'signature'>,Form>={
  sealShot:sealForm({...stances.seal,hand:[-11,-77],rearHand:[-18,-94],elbow:[17,-65]},
    pose([-14,-57],[2,-96],[14,-124],[-42,-28],[-67,-7],[32,-45],[51,-7],
      [-31,-121],[-49,-99],[24,-71],[56,-70],.16)),
  sealLow:sealForm({...stances.seal,chest:[-28,-96],head:[-16,-122],rearHand:[-59,-100],hand:[-8,-51]},
    pose([-14,-32],[11,-56],[30,-79],[-40,-16],[-71,-7],[37,-37],[55,-7],
      [-21,-81],[-53,-99],[37,-45],[56,-22],.46)),
  dashDrive:{
    load:pose([-14,-42],[7,-66],[26,-87],[-44,-31],[-66,-7],[34,-38],[38,-7],[-34,-58],[-16,-74],[30,-54],[39,-78],.4),
    close:pose([2,-46],[15,-78],[24,-104],[-26,-30],[-57,-7],[38,-42],[53,-7],[28,-74],[53,-86],[-7,-57],[19,-84],.24),
    far:pose([12,-47],[43,-71],[50,-99],[-25,-29],[-70,-7],[59,-36],[72,-7],[67,-76],[99,-85],[17,-52],[42,-75],.48),
    joint:'rearHand',brush:[-.23,186,-5,23]},
  dashCheck:{
    load:{...ready,hip:[-17,-72],chest:[-29,-100],head:[-32,-127],knee:[27,-102],ankle:[-3,-66]},
    close:pose([-4,-68],[-29,-97],[-32,-123],[-25,-39],[-39,-7],[47,-101],[50,-69],[-56,-82],[-37,-99],[6,-85],[27,-108],-.42),
    far:pose([18,-73],[-18,-94],[-26,-122],[-12,-41],[-33,-7],[74,-83],[127,-75],[-56,-68],[-85,-87],[9,-73],[30,-98],-.54),
    joint:'ankle',brush:[.12,194,24,19]},
  clinch:{load:crouch,close:clasp,far:{...clasp,hand:[95,-93],rearHand:[87,-74]},joint:'hand',brush:[0,68,0,8]},
  advancePalm:{load:{...chamber.cross,rearHand:[-37,-85],rearElbow:[-23,-58]},close:{...inside.special,hand:[46,-87],rearHand:[65,-82]},far:pose([24,-55],[49,-85],[66,-110],[-19,-30],[-60,-7],[53,-37],[63,-7],[34,-70],[3,-95],[80,-89],[122,-92],.27,-8),joint:'rearHand',brush:[-.07,189,-9,20]},
  advanceKick:{load:pose([17,-68],[-5,-100],[-16,-128],[-18,-37],[-31,-7],[48,-128],[66,-181],[-42,-76],[-68,-97],[12,-77],[37,-97],-.17),close:{...leap,knee:[56,-117],ankle:[84,-75]},far:pose([30,-69],[-10,-93],[-24,-119],[-13,-35],[-28,-7],[69,-112],[113,-51],[-51,-85],[-77,-107],[12,-65],[42,-91],-.32),joint:'ankle',brush:[1.16,213,38,25]},
  retreatHook:{load:pose([-16,-65],[-32,-99],[-38,-125],[-29,-35],[-59,-7],[15,-37],[28,-7],[-55,-87],[-10,-103],[-15,-74],[-31,-57],-.24,-14),close:pose([-13,-65],[-6,-96],[-14,-124],[-44,-33],[-63,-7],[27,-41],[45,-7],[42,-105],[78,-100],[-30,-70],[-46,-89],-.08,16),far:pose([-9,-66],[18,-96],[8,-124],[-44,-36],[-70,-7],[31,-43],[48,-7],[69,-110],[123,-102],[-25,-80],[-56,-99],.13,18),joint:'rearHand',brush:[.08,205,49,23]},
  retreatKick:{load:{...ready,hip:[-22,-69],chest:[-36,-104],head:[-40,-130],knee:[24,-104],ankle:[6,-71]},close:{...headKick,knee:[61,-100],ankle:[81,-116]},far:pose([-16,-70],[-42,-102],[-57,-129],[-27,-38],[-61,-7],[69,-105],[133,-118],[-75,-83],[-92,-106],[-10,-67],[19,-98],-.42),joint:'ankle',brush:[-.52,224,-28,25]},
  pushThrow:{load:{...ready,hand:[44,-76],rearHand:[35,-92]},close:clasp,far:{...clasp,hand:[91,-91],rearHand:[85,-77]},joint:'hand',brush:[.08,87,-9,12]},
  reverseThrow:{load:{...pivot,hand:[31,-105],rearHand:[53,-81]},close:clasp,far:{...clasp,hand:[93,-87],rearHand:[82,-100]},joint:'rearHand',brush:[-.4,86,12,12]},
  tripThrow:{load:{...crouch,hand:[31,-49],rearHand:[45,-40]},close:{...crouch,hand:[66,-49],rearHand:[63,-35]},far:{...crouch,hand:[93,-47],rearHand:[77,-27]},joint:'hand',brush:[.4,74,19,11]},
  airTrio:airTrioForms[0],airVault:airVaultForms[0],airMeteor:airMeteorForms[0],flurryEnd:flurryFinisher,slideEnd:slideLauncher,
  airGrab:{load:{...airSqueeze,hand:[46,-118],rearHand:[12,-57]},close:airClasp,
    far:{...airClasp,chest:[24,-94],head:[19,-123],hand:[83,-109],rearHand:[76,-71],rearElbow:[45,-61],elbow:[59,-114]},
    joint:'hand',brush:[.13,72,-24,8]},
  grab:{
    load:{...ready,hand:[41,-62],elbow:[37,-96],rearElbow:[-14,-69],rearHand:[-48,-88]},
    close:clasp,far:{...clasp,chest:[34,-90],head:[49,-110],rearElbow:[62,-68],rearHand:[86,-87],elbow:[72,-92],hand:[91,-113]},
    joint:'rearHand',brush:[.04,68,-29,8]
  },
  lowHook:{
    load:chamber.sweep,close:{...crouch,rearElbow:[23,-39],rearHand:[52,-68],elbow:[-31,-45],hand:[-44,-18],twist:-10},
    far:lowPunch,joint:'rearHand',brush:[-.54,114,-39,16]
  },
  heel:{
    load:headKick,close:{...leap,knee:[43,-88],ankle:[58,-51]},
    far:{...impact.heavy,knee:[63,-93],ankle:[101,-64]},joint:'ankle',brush:[1.31,112,33,21]
  },
  soar:{
    load:{...tuck,rearElbow:[-28,-68],rearHand:[1,-51],hand:[40,-114]},
    close:pose([6,-67],[8,-106],[5,-134],[-24,-42],[-57,-18],[41,-83],[28,-43],
      [45,-121],[54,-155],[23,-71],[47,-94],-.21),
    far:pose([10,-68],[29,-103],[30,-132],[-13,-37],[-48,-14],[47,-79],[33,-40],
      [65,-122],[88,-156],[21,-67],[-9,-83],-.22),joint:'rearHand',brush:[-1.24,187,-68,22]
  },
  eject:{
    load:{...tuck,knee:[43,-117],ankle:[25,-81]},
    close:pose([-4,-70],[-33,-99],[-38,-126],[-30,-39],[-66,-51],[28,-94],[64,-80],
      [-72,-92],[-103,-113],[-6,-78],[14,-106],-.21),
    far:pose([25,-64],[-13,-82],[-26,-110],[-5,-39],[-42,-52],[67,-71],[109,-80],
      [-53,-82],[-85,-103],[9,-53],[35,-80],-.32),joint:'ankle',brush:[-.05,210,15,24]
  },
  nova:{
    load:{...tuck,rearElbow:[-44,-118],rearHand:[-27,-152],elbow:[25,-137],hand:[-5,-156]},
    close:pose([-15,-85],[16,-57],[41,-71],[-48,-63],[-76,-86],[18,-111],[-5,-143],
      [37,-29],[55,-7],[-19,-47],[-54,-58],.9),
    far:pose([14,-93],[47,-67],[74,-80],[-23,-73],[-58,-95],[38,-123],[5,-146],
      [74,-41],[94,-10],[15,-52],[-19,-64],.85),joint:'rearHand',brush:[1.11,209,-31,31]
  },
  skyPalm:{
    load:{...tuck,elbow:[26,-130],hand:[-4,-140]},
    close:{...tuck,elbow:[46,-87],hand:[59,-54]},
    far:pose([3,-55],[31,-86],[54,-104],[-28,-30],[-58,-48],[41,-48],[15,-17],
      [-10,-76],[-34,-99],[74,-82],[95,-57],.39),joint:'hand',brush:[.68,157,-38,16]
  },
  skyFall:{
    load:{...lift,rearKnee:[-28,-35],rearAnkle:[-62,-52],knee:[33,-69],ankle:[25,-31]},
    close:{...ground,hip:[-21,-52],chest:[9,-65],head:[32,-89],rearHand:[46,-13],hand:[58,-13],rearElbow:[22,-37],elbow:[48,-42],rearAnkle:[-75,-45]},
    far:{...ground,hip:[2,-63],chest:[42,-61],head:[68,-80],rearHand:[84,-13],hand:[98,-14],rearElbow:[66,-36],elbow:[86,-41],rearAnkle:[-72,-65],rearKnee:[-35,-39],knee:[34,-82],ankle:[14,-42]},
    joint:'hand',brush:[1.21,160,-29,23]
  },
  rush:{load:roll,close:inside.cross,far:{...impact.cross,rearHand:[85,-84]},joint:'rearHand',brush:[-.06,213,14,21]},
  rise:{
    load:{...chamber.uppercut,rearHand:[-33,-25]},
    close:{...inside.uppercut,rearElbow:[40,-118],rearHand:[52,-153]},
    far:{...impact.uppercut,rearElbow:[72,-123],rearHand:[90,-156]},
    joint:'rearHand',brush:[-1.64,143,-77,23]
  },
  quake:{load:lift,close:{...ground,hand:[51,-11],rearHand:[42,-12]},far:ground,joint:'rearHand',brush:[1.29,145,-43,22]},
  reel:{
    load:{...ready,rearElbow:[-37,-92],rearHand:[-64,-117]},
    close:inside.special,far:{...impact.cross,rearElbow:[66,-93],rearHand:[100,-87]},
    joint:'rearHand',brush:[-.01,131,30,14]
  },
  wheel:{load:headKick,close:inside.heavy,far:{...impact.kick,knee:[61,-101],ankle:[107,-88]},joint:'ankle',brush:[.34,192,42,20]},
  palm:{
    load:{...chamber.special,rearHand:[-21,-91],hand:[-8,-67],elbow:[29,-58]},
    close:{...inside.cross,rearHand:[53,-92],elbow:[35,-63],hand:[55,-81]},
    far:{...impact.special,rearHand:[103,-93],rearElbow:[76,-106],elbow:[77,-62],hand:[101,-79]},
    joint:'hand',brush:[.02,144,29,21]
  },
  counter:{
    load:{...block,hand:[26,-134],rearHand:[49,-63],rearElbow:[22,-93],elbow:[34,-104]},
    close:{...inside.special,rearHand:[54,-106]},far:{...impact.special,rearHand:[120,-114]},
    joint:'rearHand',brush:[-.92,116,-112,19]
  },
  vault:{load:tuck,close:{...inside.airKick,ankle:[55,-43]},far:{...impact.airKick,ankle:[89,-44]},joint:'ankle',brush:[.24,152,67,20]},
  pierce:{load:{...chamber.smash,rearHand:[-42,-72]},close:inside.smash,far:lunge,joint:'rearHand',brush:[.03,204,-6,22]},
  slide:{
    load:crouch,close:{...inside.sweep,knee:[20,-29],ankle:[52,-17]},
    far:{...impact.sweep,chest:[-20,-37],head:[-40,-55],knee:[51,-26],ankle:[92,-18]},
    joint:'ankle',brush:[.05,191,5,13]
  },
  flurry:jabBurst,
  meteor:{
    load:{...tuck,rearKnee:[-47,-52],rearAnkle:[-58,-92]},
    close:{...inside.dive,hand:[-12,-135],elbow:[-4,-100]},far:plunge,joint:'ankle',brush:[1.04,176,-19,23]
  }
}
// Swift's second heavy kick crosses the shoulder line while the planted
// rear foot anchors the pivot on the ground.
const swiftMoonReverse:Form={
 load:pose([5,-66],[-15,-101],[-23,-127],[19,-36],[43,-7],[-8,-106],[-29,-80],[-31,-91],[-52,-112],[9,-87],[27,-120],.3),
 close:pose([17,-69],[-13,-100],[-28,-127],[22,-36],[26,-7],[61,-101],[101,-105],[-44,-90],[-67,-115],[22,-78],[40,-103],-.29),
 far:pose([27,-68],[-7,-104],[-20,-132],[25,-36],[27,-7],[83,-102],[135,-106],[-52,-92],[-76,-111],[23,-79],[41,-108],-.37),
 joint:'ankle',brush:[-.56,184,-16,23]
}
// Distinct normal-chain silhouettes, not recolored stock attacks.
const normalForms:Partial<Record<Hero,Partial<Record<Base,Form>>>>={
 crane:{
  jab:{load:leap,close:{...leap,knee:[53,-106],ankle:[62,-100]},far:{...impact.kick,knee:[56,-106],ankle:[102,-115]},joint:'ankle',brush:[-.42,157,-39,13]},
  cross:{load:pivot,close:{...inside.kick,rearKnee:[36,-78],rearAnkle:[63,-83],knee:[12,-31],ankle:[22,-7]},
    far:{...impact.kick,rearKnee:[73,-79],rearAnkle:[117,-81],knee:[8,-32],ankle:[16,-7]},joint:'rearAnkle',brush:[.15,174,43,19]},
  kick:swiftMoonReverse,
  heavy:{load:headKick,close:inside.heavy,far:{...impact.heavy,knee:[86,-110],ankle:[135,-90]},joint:'ankle',brush:[1.23,218,58,23]}
 },
 lock:{
  jab:{...jabBurst,load:brace,far:{...clasp,hand:[88,-112]}},
  cross:{load:roll,close:brace,far:{...brace,rearElbow:[91,-88],rearHand:[57,-98]},joint:'rearElbow',brush:[.2,133,36,17]},
  kick:signatures.lock,
  heavy:{load:crouch,close:{...brace,elbow:[55,-78]},far:{...brace,elbow:[89,-88],hand:[71,-67]},joint:'elbow',brush:[-.25,186,-35,28]}
 },
 swift:{
  jab:{...jabBurst,load:{...chamber.jab,rearHand:[-7,-126]},far:{...impact.jab,hip:[25,-68],hand:[112,-111]},joint:'hand',brush:[-.28,136,9,12]},
  cross:{...bodyBurst,load:{...roll,rearHand:[-30,-75]},far:{...impact.cross,hip:[28,-59],rearHand:[104,-84],head:[33,-112]},joint:'rearHand',brush:[.28,154,14,15]},
  kick:{load:chamber.kick,close:inside.kick,far:{...impact.kick,ankle:[108,-79],head:[-15,-125]},joint:'ankle',brush:[-.48,151,-76,14]},
  heavy:{...signatures.swift,load:{...chamber.kick,knee:[28,-120],ankle:[-2,-93]},far:{...impact.kick,knee:[61,-91],ankle:[105,-83]},brush:[-.56,168,-54,20]}
 },
 titan:{
  jab:{load:{...chamber.cross,rearElbow:[-42,-94]},close:{...inside.jab,hand:[72,-111]},far:{...impact.jab,hand:[85,-113],chest:[24,-98]},joint:'hand',brush:[-.1,116,0,24]},
  cross:{load:chamber.smash,close:{...inside.cross,rearElbow:[51,-75],rearHand:[14,-51]},far:{...impact.cross,rearElbow:[83,-81],rearHand:[32,-65]},joint:'rearElbow',brush:[.16,145,15,27]},
  kick:{load:{...roll,chest:[-25,-98]},close:{...inside.cross,hand:[60,-86],rearHand:[60,-105]},far:{...lunge,hand:[95,-86],rearHand:[91,-110],elbow:[59,-68],rearElbow:[65,-96]},joint:'hand',brush:[-.16,157,-19,31]},
  heavy:{load:{...lift,hand:[-29,-166],rearHand:[-39,-148]},close:{...inside.smash,hand:[58,-102],rearHand:[32,-108]},far:{...ground,hip:[22,-62],chest:[51,-96],head:[60,-123],hand:[103,-88],rearHand:[85,-97],elbow:[71,-121]},joint:'hand',brush:[1.08,184,-29,34]}
 },
 reed:{
  jab:{load:{...chamber.jab,hand:[-18,-106]},close:inside.jab,far:{...lunge,hand:[116,-111],elbow:[71,-100]},joint:'hand',brush:[-.03,180,8,11]},
  cross:{load:{...leap,rearHand:[-54,-87]},close:inside.cross,far:{...lunge,rearHand:[130,-89],rearElbow:[75,-100]},joint:'rearHand',brush:[-.04,193,0,13]},
  kick:signatures.reed,
  heavy:{load:{...leap,knee:[14,-126],ankle:[-12,-83]},close:{...inside.heavy,ankle:[103,-107]},far:{...signatures.reed.far,knee:[91,-107],ankle:[148,-113],head:[-6,-128]},joint:'ankle',brush:[.42,205,-29,20]}
 },
 kite:{
  jab:{load:{...chamber.jab,hip:[14,-68]},close:inside.jab,far:{...impact.jab,hand:[96,-118],head:[27,-140]},joint:'hand',brush:[-.33,126,0,13]},
  cross:{load:{...roll,rearElbow:[-38,-77],rearHand:[-9,-103]},close:{...inside.cross,rearElbow:[56,-87],rearHand:[23,-78]},far:{...lunge,rearElbow:[79,-82],rearHand:[36,-63]},joint:'rearElbow',brush:[.25,156,11,16]},
  kick:{...signatures.kite,load:{...crouch,knee:[43,-61]},far:{...signatures.kite.far,knee:[87,-118],ankle:[54,-75]},brush:[-1.16,162,-43,22]},
  heavy:{load:{...leap,knee:[44,-126],ankle:[20,-162]},close:{...inside.heavy,ankle:[77,-124]},far:{...impact.heavy,knee:[62,-99],ankle:[108,-98],head:[-14,-118]},joint:'ankle',brush:[1.12,183,-21,24]}
 }
}
// Swift changes level before committing. The rear hand props up the sweep.
// For the cartwheel both palms take the weight and the legs split overhead.
const palmPlant=pose([-8,-52],[12,-46],[39,-51],[-50,-45],[-85,-22],[26,-38],[37,-7],
  [-21,-34],[4,-8],[43,-28],[42,-8],.62)
const cartwheel:Form={
  load:pose([-6,-99],[-3,-57],[-29,-46],[-49,-108],[-88,-96],[7,-141],[30,-177],
    [-26,-32],[-22,-8],[25,-33],[25,-8],.34),
  close:pose([-13,-98],[-21,-56],[-48,-49],[-51,-122],[-78,-157],[4,-142],[42,-119],
    [-39,-32],[-42,-8],[6,-32],[-4,-8],.29),
  far:pose([24,-94],[-5,-57],[-32,-48],[-7,-129],[-32,-164],[61,-121],[108,-119],
    [-32,-32],[-24,-8],[25,-36],[16,-8],.31),
  joint:'ankle',brush:[1.14,126,-44,18]
}
const moonSweep:Form={
  load:pose([-22,-32],[-56,-51],[-41,-75],[-44,-50],[-55,-7],[15,-54],[-7,-17],
    [-84,-34],[-79,-8],[-21,-44],[4,-69],-.15,-9),
  close:pose([-27,-24],[-58,-49],[-43,-72],[-55,-42],[-40,-7],[6,-48],[42,-22],
    [-89,-37],[-79,-8],[-17,-40],[8,-66],-.1,-9),
  far:pose([31,-23],[-7,-43],[3,-69],[2,-47],[-18,-7],[76,-29],[121,-22],
    [-42,-34],[-58,-8],[28,-44],[51,-68],-.25,-9),
  joint:'ankle',brush:[.06,147,-14,13]
}

function swiftMotion(f:Fighter,idle:Pose,distance:number,action:Form):Motion{
  const high=action===cartwheel
  const {startup,active,recovery,step,stepFrames}=high?swiftKicks.advanceKick:swiftKicks.retreatKick
  const age=f.frame-startup
  const stretch=clamp(((f.contact?.distance??distance)-67)/(f.reach-67))
  const target=tween(action.close,action.far,stretch)
  const swing=ease(1+age/(high?6:5))
  const release=ease((age-active+1)/(high?10:8))
  const reset=ease((age-active-7)/(recovery-7))
  let load:Pose
  if(high){
    // Carry the trailing foot over the hips, then let the heel fall through
    // the actual contact point. The victim's pushback cannot extend the leg.
    load=tween(tween(idle,palmPlant,ease(f.frame/11)),action.load,ease((f.frame-13)/6))
    const height=f.contact&&age===f.contact.late?f.contact.height:heelHeight(f.frame)
    target.knee=offset(target.knee,3,(heelHeight(startup)-height)*.64)
    target.ankle[1]=-height
  }else load=tween(idle,action.load,ease(f.frame/5))
  const pivot=high?palmPlant:moonSweep.load
  const strike=tween(load,target,swing)
  const p=tween(tween(strike,pivot,release),idle,reset)
  if(high){
    // Offset both palms by the remaining travel so they stay planted as
    // the hips move past them. Unfold into a low landing before standing.
    const travel=step*clamp(-age/stepFrames)
    const brace=ease((f.frame-6)/5)*(1-release)
    p.rearHand=between(p.rearHand,[target.rearHand[0]+travel,-10],brace)
    p.hand=between(p.hand,[target.hand[0]+travel,-10],brace)
    p.rearElbow=offset(p.rearElbow,0,-3*brace)
  }else{
    p.rearHand=between(p.rearHand,[-74,-10],ease(f.frame/5)*(1-reset))
  }
  const streak=swing*(1-ease((age-active+2)/5))
  return {p,turn:0,speed:swing*(1-release),windup:0,streak}
}

// Recoil, transfer weight and attack from the opposite side. All four
// seal casts end at the real release point rather than the target.
const pursuits:Partial<Record<Hero,Form[]>>={
  ink:[flash[0],flash[1],finishers.ink!],
  swift:flash.slice(1),
  titan:[{...hookBurst,load:brace},finishers.titan!],
  crane:[craneWheel[1],signatures.crane,{...craneWheel[1],load:headKick}],
  kite:[{...finishers.kite!,load:plunge},{...finishers.kite!,load:pivot},finishers.kite!],
  reed:[{...finishers.reed!,load:crouch},{...finishers.reed!,load:chamber.uppercut},finishers.reed!],
  seal:[sealForm(crouch,{...brace,hand:[56,-48],elbow:[28,-66]}),
    sealForm(chamber.cross,{...inside.jab,hand:[56,-106]}),finishers.seal!]
}

// A dropped talisman keeps its own coordinates. The hand only ever points
// to the release position, even at maximum range or on the way down.
function paperForm(move:keyof typeof papers):Form{
  const sheet=papers[move]
  const air=move==='airKick'||move==='dive'
  const low=move==='sweep'||move==='lowHook'
  const broad=move==='heavy'||move==='advanceKick'||move==='heel'
  const retreat=move==='retreatHook'||move==='retreatKick'
  const load:Pose=air?{...tuck,hand:[17,-95],rearHand:[-16,-102]}:
    low||move==='uppercut'?{...crouch,hand:[8,-37],rearHand:[-11,-45]}:
    broad?{...lift,elbow:[38,-120],hand:[6,-158],rearHand:[-18,-153]}:
    retreat?{...stances.seal,hand:[-15,-101],rearHand:[-61,-107],chest:[-30,-97]}:
    {...stances.seal,hand:[7,-98],rearHand:[-9,-115],rearElbow:[-44,-89]}
  const release:Pose=air?{...tuck,chest:[16,-76],head:[34,-100],rearHand:[-45,-101],
      rearElbow:[-18,-75],knee:[23,-52],ankle:[-17,-25],rearAnkle:[-61,-49],tilt:.52}:
    low?{...crouch,rearHand:[-63,-61],rearElbow:[-23,-46]}:
    broad||move==='signature'?{...brace,head:[17,-125],chest:[7,-98],rearHand:[47,-sheet.height-14],rearElbow:[13,-110]}:
    {...stances.seal,chest:[-6,-102],head:[3,-132],rearHand:[-53,-132],rearElbow:[-40,-97],tilt:.12}
  release.hand=[palmOffset,-sheet.height]
  release.elbow=[24,(release.chest[1]-sheet.height)/2+13]
  return sealForm(load,release)
}
const paperForms:Partial<Record<Move,Form>>={}
for(const move of Object.keys(papers) as (keyof typeof papers)[])paperForms[move]=paperForm(move)

// Set a different support foot, guard and rotation before each entry.
// Contact and return still use the actual strike frame and facing.
const shin:Form={load:chamber.sweep,close:inside.sweep,far:impact.sweep,joint:'ankle',brush:[.09,168,15,14]}
const anklePick:Form={
  load:lowGuard,close:{...roll,hand:[52,-23],elbow:[29,-33]},
  far:{...ground,chest:[43,-49],head:[61,-76],elbow:[78,-38],hand:[104,-22],rearHand:[23,-11]},
  joint:'hand',brush:[.39,136,-17,23]
}
const forwardKnee:Form={...signatures.kite,load:chamber.heavy,brush:[-.65,120,-28,18]}
const heelTurn:Form={...swiftMoonReverse,load:pivot,brush:[.38,221,55,21]}
const press:Form={
  load:{...crouch,hand:[4,-75],rearHand:[-10,-60]},
  close:{...clasp,hand:[57,-89],rearHand:[45,-75]},
  far:{...lunge,chest:[37,-95],head:[45,-122],elbow:[73,-76],hand:[104,-94],rearElbow:[41,-65],rearHand:[79,-76]},
  joint:'hand',brush:[-.09,142,7,34]
}
const scoop:Form={load:crouch,close:inside.uppercut,far:impact.uppercut,joint:'rearHand',brush:[-1.13,148,-45,22]}
const airborne:Form={load:chamber.airKick,close:inside.airKick,far:impact.airKick,joint:'ankle',brush:[.34,149,-25,16]}
const plungeKick:Form={load:chamber.dive,close:inside.dive,far:impact.dive,joint:'ankle',brush:[.88,172,29,24]}
const airHammer:Form={
  load:{...tuck,hand:[19,-154],rearHand:[-4,-142],elbow:[31,-121],rearElbow:[-16,-119]},
  close:{...airDrop,rearAnkle:[-57,-33],ankle:[22,-41]},
  far:pose([12,-52],[52,-69],[78,-83],[-24,-29],[-58,-58],[46,-31],[13,-12],
    [75,-40],[91,-26],[89,-39],[108,-12],.84),
  joint:'hand',brush:[1.09,145,-31,32]
}
const entries:Partial<Record<Hero,Partial<Record<Move,Form>>>>={
  seal:paperForms,
  ink:{
    jab:{load:chamber.jab,close:inside.jab,far:impact.jab,joint:'hand',brush:[-.08,108,3,15]},
    cross:{load:{...chamber.cross,rearElbow:[-55,-80]},close:inside.cross,far:impact.cross,joint:'rearHand',brush:[-.24,155,22,20]},
    advancePalm:{...techniques.advancePalm,load:brace,joint:'hand',brush:[-.13,154,12,23]},
    airKick:{...airborne,load:{...tuck,hand:[38,-127],rearHand:[-27,-115]}}
  },
  swift:{
    sweep:{...shin,load:roll,brush:[.03,167,23,11]},
    advancePalm:{...jabBurst,load:roll,far:{...lunge,head:[55,-98],chest:[38,-79]},brush:[-.32,162,-19,12]},
    retreatHook:{...bodyBurst,load:{...rush,hand:[-16,-111]},brush:[.52,138,29,14]},
    uppercut:{...scoop,load:roll,brush:[-.83,132,-19,12]},
    airKick:{...airborne,load:tuck,far:{...impact.airKick,chest:[-12,-83],rearAnkle:[-53,-75]},brush:[.22,113,-9,12]},
    dive:{...plungeKick,load:airSqueeze,far:{...impact.dive,hand:[20,-120],rearHand:[-61,-122]},brush:[.62,163,-21,14]}
  },
  titan:{
    sweep:{...anklePick,load:brace,brush:[.58,163,-29,31]},
    advancePalm:{...press,load:roll,brush:[.03,139,4,38]},
    advanceKick:{...normalForms.titan!.heavy!,load:lift,brush:[1.25,184,-46,36]},
    retreatHook:{...normalForms.titan!.cross!,load:chamber.smash,brush:[.41,142,38,31]},
    retreatKick:{...press,load:shell,brush:[.18,136,15,31]},
    uppercut:{...scoop,load:brace,brush:[-1.29,165,-48,31]},
    airKick:airHammer,dive:{...airHammer,load:{...airHammer.load,knee:[43,-100],ankle:[3,-75]},brush:[1.27,197,17,38]}
  },
  reed:{
    sweep:{...shin,load:crouch,far:{...impact.sweep,hip:[28,-34],knee:[77,-27]},brush:[.03,206,4,13]},
    uppercut:{...scoop,load:lowGuard,brush:[-1,169,-9,13]},
    advancePalm:{...normalForms.reed!.jab!,load:chamber.cross,brush:[-.07,211,0,12]},
    advanceKick:{...normalForms.reed!.heavy!,load:headKick,brush:[.77,203,52,17]},
    retreatHook:{...normalForms.reed!.cross!,load:stances.reed,brush:[.07,194,9,12]},
    retreatKick:{...signatures.reed,load:chamber.heavy,brush:[.06,221,-4,17]},
    airKick:{...airborne,load:liftOff,far:{...impact.airKick,hand:[-21,-126],rearHand:[-89,-89],rearAnkle:[-69,-46]},brush:[.11,207,2,13]},
    dive:{...plungeKick,load:descend,far:{...impact.dive,rearAnkle:[-58,-93]},brush:[.49,196,4,15]}
  },
  kite:{
    sweep:{...shin,load:leap,far:{...impact.sweep,hand:[19,-107]},brush:[-.17,133,-24,17]},
    advancePalm:forwardKnee,advanceKick:{...normalForms.kite!.heavy!,load:liftOff,brush:[1.28,178,47,21]},
    retreatHook:{...forwardKnee,load:pivot,brush:[-.7,160,45,16]},
    retreatKick:{...secondKick,load:leap,brush:[-.54,179,-39,18]},
    uppercut:{...forwardKnee,load:crouch,brush:[-1.3,144,-32,19]},
    airKick:{...airborne,load:liftOff,far:{...impact.airKick,hand:[51,-151],rearHand:[-85,-142],rearAnkle:[-60,-68]},brush:[-.36,173,-41,17]},
    dive:{...plungeKick,load:headKick,far:{...impact.dive,rearKnee:[51,-37],rearAnkle:[89,-6]},brush:[1.17,216,-21,26]}
  },
  crane:{
    sweep:{...shin,load:pivot,far:craneWheel[0].far,brush:[.01,194,38,18]},
    advancePalm:{...normalForms.crane!.jab!,load:chamber.kick,brush:[-.14,174,23,17]},
    advanceKick:{...heelTurn,load:headKick,brush:[1.05,238,71,24]},
    retreatHook:{...normalForms.crane!.cross!,load:pivot,brush:[.29,216,53,17]},
    retreatKick:{...techniques.dashCheck,load:stances.crane,brush:[.14,218,-7,22]},
    uppercut:{...secondKick,load:crouch,far:{...impact.heavy,knee:[68,-118],ankle:[109,-150]},brush:[-1.06,193,-54,21]},
    lowHook:{...techniques.dashCheck,load:chamber.sweep,brush:[-.28,141,-32,15]},
    airKick:{...airborne,load:pivot,far:{...impact.airKick,rearKnee:[-31,-82],rearAnkle:[-73,-92]},brush:[.53,192,59,21]},
    dive:{...plungeKick,load:{...tuck,knee:[34,-114],ankle:[59,-150]},brush:[1.12,202,65,25]}
  },
  lock:{
    sweep:anklePick,heavy:press,advancePalm:{...press,load:stances.lock,brush:[-.11,114,7,23]},
    advanceKick:{...press,load:lift,brush:[1.14,162,-26,32]},
    retreatHook:{...signatures.lock,load:brace,brush:[.32,157,45,21]},
    retreatKick:{...press,load:roll,brush:[.32,145,16,28]},
    uppercut:{...scoop,load:stances.lock,far:{...impact.uppercut,hand:[63,-110],elbow:[48,-78]}},
    airKick:{...airHammer,load:airClasp,far:{...airHammer.far,rearHand:[47,-83],rearElbow:[17,-55]},brush:[.68,139,24,26]},
    dive:{...airHammer,load:airSqueeze,far:{...airHammer.far,hip:[20,-41],chest:[61,-43],head:[89,-59]},brush:[.86,143,34,34]}
  }
}

function form(f:Fighter,hit=f.hitIndex):Form|undefined {
  const m=f.move
  if(f.hero==='swift'&&m==='advanceKick')return cartwheel
  if(f.hero==='swift'&&m==='retreatKick')return moonSweep
  if(m==='signature'&&f.hero==='crane'&&hit)return swiftMoonReverse
  if(armed(f.hero))return isThrow(m)?techniques[m]:undefined
  if(m==='heavy'&&f.hero==='swift'&&hit)return swiftMoonReverse
  const normal=entries[f.hero]?.[m]??normalForms[f.hero]?.[m as Base]
  if(normal)return normal
  if(m==='signature')return f.hero==='swift'&&hit?secondKick:signatures[f.hero]
  if(m==='special'){
    if(hit&&!f.id&&!f.airConfirm)return pursuits[f.hero]?.[hit-1]
    return f.hero==='swift'?flash[hit]:f.hero==='crane'?craneWheel[hit]:finishers[f.hero]
  }
  if(m==='airTrio')return airTrioForms[Math.min(hit,2)]
  if(m==='airVault')return airVaultForms[Math.min(hit,1)]
  if(m==='airMeteor')return airMeteorForms[Math.min(hit,1)]
  if(m==='flurry')return flurry[hit]
  if(m==='wheel'&&hit)return secondKick
  if(m in techniques)return techniques[m as keyof typeof techniques]
}

function swingFoot(from: Pose, to: Pose, p: Pose, t: number, fold=0): Point {
  const ax = from.ankle[0]-from.knee[0], ay = from.ankle[1]-from.knee[1]
  const bx = to.ankle[0]-to.knee[0], by = to.ankle[1]-to.knee[1]
  const angle = mix(atan2(ay,ax),atan2(by,bx),t)+fold
  const length = mix(hypot(ax,ay),hypot(bx,by),t)
  const foot = offset(p.knee,cos(angle)*length,sin(angle)*length)
  foot[1] = min(-7,foot[1])
  return foot
}
// Save the last half of the extension for the final frame of startup.
// Nothing advances through the opponent during hitstop.
const drive=(delta:number,span:number)=>ease(clamp(1+delta/span)**2.4)

function extendedAttack(f:Fighter,action:Form,idle:Pose,distance:number,targetLow:boolean) {
  if(action===cartwheel||action===moonSweep)return swiftMotion(f,idle,distance,action)
  const {startup,active,recovery}=moveData(f)
  const beat=superBeat(f)
  const tick=f.frame,m=f.move,end=startup+active
  const before=f.hitIndex>0?form(f,f.hitIndex-1):undefined
  const waiting=m==='counter'&&!f.armed
  const air=m==='airKick'||m==='dive'||m==='airGrab'||routeInfo(m)?.air||m==='skyFall'||m==='skyPalm'||m==='eject'||m==='nova'||m==='soar'
  const jump=m==='vault'||m==='meteor'||(m==='special'&&f.hero==='kite')
  const turnKick=m==='wheel'||action===secondKick||m==='special'&&f.hero==='crane'||action===swiftMoonReverse||m==='airTrio'&&f.hitIndex===1||m==='airVault'&&f.hitIndex===1||m==='airMeteor'
  const delta=tick-startup
  const chase=beat&&before&&!f.id&&!f.airConfirm
  const swing=waiting?0:chase?ease(1+delta/Math.min(13,startup*.44)):drive(delta,before?3:jump?7:m==='heel'||m==='quake'?6:4)
  const release=ease((tick-end)/(recovery*(air ? .88 : .72)))
  const stretch=clamp(((beat&&f.contact?f.contact.distance:distance)-67)/(f.reach-67))
  const contact=(v:Form)=>tween(v.close,v.far,stretch)
  const rest=air?flight(f):idle
  const low=m==='lowHook'||m==='heel'||m==='sweep'||m==='uppercut'
  const origin=before?contact(before):low?crouch:rest
  const coil=before?beat?ease(tick/(startup-2)):ease((delta+6)/3):ease((tick+1)/(startup*.57))
  const spin=m==='retreatHook'&&(f.hero==='ink'||f.hero==='crane'||f.hero==='swift')
  // Backspin windup turns the head/mask through the reverse side, coils
  // the striking elbow across the body and then unfurls into a backhand.
  // Facing is still the simulation facing, including after a reverse throw.
  const spinTurn=sin(PI*clamp((tick+1)/startup))
  const turn=spin?spinTurn:turnKick?sin(PI*coil):0
  const backSpin=pose([-22,-69],[-41,-100],[-45,-130],[-19,-36],[-8,-7],[-55,-38],[-72,-11],[-12,-109],[-66,-93],[-42,-86],[-9,-66],-.27,-15)
  let load=tween(tween(origin,action.load,coil),spin?backSpin:pivot,turn)
  if(chase){
    const t=clamp(tick/startup)
    const fold=f.hero==='kite'?tuck:f.hero==='crane'?pivot:f.hero==='seal'?stances.seal:
      f.hero==='reed'?ready:landing
    load=tween(tween(origin,fold,ease(t/.38)),action.load,ease((t-.35)/.52))
    // Alternate the tucked leg through each aerial rebound.
    if(f.hero==='kite'&&f.hitIndex===2){
      load.rearKnee=offset(load.rearKnee,48*sin(t*PI),-34*sin(t*PI))
      load.rearAnkle=offset(load.rearAnkle,35*sin(t*PI),-51*sin(t*PI))
    }
  }
  if(beat&&f.hero==='titan'&&!chase){
    // Plant both feet in a squat before raising the joined fists.
    load=tween(tween(idle,brace,ease(tick/6)),lift,ease((tick-6)/10))
  }
  const target=contact(action)
  const rise=ease((delta+1)/active)
  if(m==='special'&&f.hero==='titan'&&f.hitIndex!==1){
    const drop=clamp(delta/active)
    const stop=tween(inside.smash,impact.cross,stretch)
    const y=-superHeight(f)
    for(const j of joints)target[j]=between(stop[j],target[j],drop)
    const x=mix(52,94,stretch)
    target.hand=[x,y]
    target.rearHand=[x-10,y-5]
    target.elbow=[x-30,y-25*drop+9*(1-drop)]
    target.rearElbow=[x-39,y-26*drop+7*(1-drop)]
  }else if(beat){
    target[action.joint][1]=-(f.contact?.height??superHeight(f))
    if(f.hero==='crane'&&f.hitIndex===1){
      target.rearKnee[1]+=Math.max(0,beat.height-superHeight(f))*.65
    }
  }else if(m==='soar'){
    // Make initial contact under the ribs, then carry the fist overhead.
    const sweep=1-ease(delta/(active-1))
    target.rearHand=offset(target.rearHand,sweep*5,sweep*69)
    target.rearElbow=offset(target.rearElbow,-sweep*13,sweep*59)
  }else if(m==='skyPalm'&&f.high){
    // A distinct rising palm in the high route; ordinary air palms keep
    // their original contact form and all collision bands stay unchanged.
    target.chest=offset(target.chest,-8,-15)
    target.head=offset(target.head,-12,-13)
    target.elbow=offset(target.elbow,-2,-20)
    target.hand=offset(target.hand,3,-31)
    target.rearAnkle=offset(target.rearAnkle,-16,8)
    target.ankle=offset(target.ankle,-9,-16)
    target.tilt-=.16
  }else if(m==='nova'){
    const through=ease(delta/3)
    target.rearHand=offset(target.rearHand,0,-25+33*through)
    target.rearElbow=offset(target.rearElbow,0,-13+19*through)
  }else if(m==='rise'){
    const scoop=(1-rise)*(targetLow?1:.47)
    target.rearHand=offset(target.rearHand,-rise*6,72*scoop)
    target.rearElbow=offset(target.rearElbow,-rise*10,47*scoop)
    target.head=offset(target.head,0,21*scoop)
    target.chest=offset(target.chest,0,19*scoop)
    target.hip=offset(target.hip,0,14*scoop)
  }else if(!casting(f)&&(m==='heel'||m==='wheel'||m==='advanceKick'||action===signatures.titan)){
    const drop=rise*(targetLow?34:16)
    target[action.joint]=offset(target[action.joint],-6*rise,drop)
  }else if(m==='reel'){
    const pull=ease((delta-1)/9)
    target.rearHand=offset(target.rearHand,-43*pull,12*pull)
    target.rearElbow=offset(target.rearElbow,-44*pull,8*pull)
    target.head=offset(target.head,-12*pull,0)
  }
  const path=normals[f.hero][m]
  if(path&&!casting(f)){
    const joint=action.joint
    const x=min(f.reach,f.contact?.distance??distance)-(joint==='ankle'?23:18)
    const h=f.contact?.height??mix(path.from,path.to,clamp(delta/(active-1)))
    const dx=x-target[joint][0],dy=-h-target[joint][1]
    const hinge=joint==='ankle'?'knee':joint==='rearAnkle'?'rearKnee':
      joint==='hand'?'elbow':joint==='rearHand'?'rearElbow':joint==='knee'?'ankle':joint==='elbow'?'hand':'rearHand'
    const folded=joint==='elbow'||joint==='rearElbow'||joint==='knee'
    target[hinge]=offset(target[hinge],dx*(folded?1:.55),dy*(folded?1:.55))
    target[joint]=[x,-h]
    if(f.hero==='titan'&&action.joint==='hand'&&m!=='jab'&&m!=='sweep'){
      target.rearHand=[x-12,-h-8]
      target.rearElbow=between(target.rearHand,target.chest,.56)
    }
    if(f.hero==='lock'&&joint==='hand'&&m!=='airKick'&&m!=='sweep'){
      target.rearHand=[x-12,-h-15]
      target.rearElbow=offset(between(target.rearHand,target.chest,.55),0,13)
    }
  }
  if(chase&&f.hero!=='seal'&&f.hero!=='reed'){
    // Match the glove/heel to the swept band, including near the wall.
    const x=Math.min(f.reach,f.contact?.distance??distance)-13
    const j=action.joint
    const hinge=j==='hand'?'elbow':j==='rearHand'?'rearElbow':j==='ankle'?'knee':'rearKnee'
    target[hinge]=offset(target[hinge],(x-target[j][0])*.55,0)
    target[j][0]=x
    if(f.hero==='titan'&&f.hitIndex===2)target.hand=[x+6,target[j][1]+4]
  }
  const lock=tween(load,target,swing)
  const p=tween(lock,rest,release)
  if(action.joint==='ankle'&&swing>0&&m!=='slide'){
    if(tick<end)p.ankle=swingFoot(load,target,p,swing)
    else {
      p.knee=offset(p.knee,0,-sin(release*PI)*17)
      p.ankle=swingFoot(target,rest,p,release,.49*sin(release*PI))
    }
  }
  const speed=(.85+(jump||m==='special'||m==='rush'||f.high ? .52 : 0))*swing*(1-release)
  const streak=swing*(1-ease((tick-end+1)/6))
  const windup=delta<0 && (m==='special'||m==='nova'||m in arts||routeInfo(m)) ? coil*(1-swing)*(m==='special'?1:.67) : 0
  return {p,turn,speed,windup,streak}
}

// The clinch is drawn in a shared space: translate the captured fighter's
// pivot to the thrower's arms, rotate around their own pelvis and arc back
// towards the physical contact point by the slam frame.
const down=pose([-6,-12],[-48,-16],[-76,-20],[34,-10],[70,-8],[23,-35],[53,-8],
  [-79,-9],[-112,-10],[-22,-24],[12,-15],-1.14)
const topple=pose([-8,-48],[-44,-72],[-67,-88], [21,-22],[40,-9],[29,-56],[68,-39],
  [-73,-48],[-51,-23], [-17,-95],[-3,-122], -.72)
// An airborne victim folds at the hips under the blow. The shoulders and
// feet sweep above the pelvis on a plunge, but trail behind a sideways kick.
const plummet=pose([-4,-35],[-43,-53],[-71,-49],[31,-58],[61,-84],[14,-74],[51,-93],
  [-73,-76],[-89,-106],[-7,-72],[18,-101],-1.31)
const tumble=pose([-5,-65],[-48,-68],[-78,-81],[28,-41],[65,-51],[30,-86],[59,-65],
  [-40,-35],[-6,-21],[-20,-97],[12,-105],-1.04)
const seized=pose([-6,-58],[4,-98],[12,-121],[-23,-30],[-57,-7],[25,-45],[38,-7],
  [-22,-76],[9,-90],[32,-84],[52,-108],.25)
const throws:Record<Hero,{lift:Pose,finish:Pose,angle:number,high:number,reach:number}>={
  crane:{lift:leap,finish:impact.sweep,angle:2.8,high:100,reach:52},
  staff:{lift:clasp,finish:ground,angle:-1.8,high:94,reach:71},
  seal:{lift,finish:pivot,angle:3.18,high:116,reach:38},
  blade:{lift:pivot,finish:lunge,angle:3.43,high:109,reach:33},
  lock:{lift:{...lift,hand:[6,-139],rearHand:[-37,-111]},finish:brace,angle:4.13,high:137,reach:13},
  ink:{
    lift:{...landing,elbow:[32,-99],hand:[1,-112],rearElbow:[44,-85],rearHand:[12,-101]},
    finish:{...ground,rearHand:[48,-20],hand:[59,-25]},
    angle:3.18,high:116,reach:20
  },
  swift:{
    lift:{...pivot,rearElbow:[4,-80],rearHand:[32,-98],elbow:[24,-102],hand:[56,-94]},
    finish:{...impact.cross,hand:[48,-68],elbow:[16,-83]},
    angle:-1.12,high:90,reach:46
  },
  titan:{
    lift:{...lift,elbow:[45,-102],hand:[45,-137],rearElbow:[16,-118],rearHand:[20,-148]},
    finish:ground,angle:-2.49,high:147,reach:43
  },
  reed:{
    lift:{...clasp,knee:[32,-68],ankle:[65,-46]},
    finish:{...impact.sweep,chest:[2,-67],head:[13,-92],elbow:[34,-64],hand:[53,-40]},
    angle:-.83,high:66,reach:80
  },
  kite:{
    lift:{...leap,knee:[47,-108],rearElbow:[19,-126],rearHand:[47,-143],hand:[63,-137]},
    finish:{...landing,hand:[77,-53],rearHand:[64,-18],rearElbow:[35,-28]},
    angle:3.75,high:152,reach:59
  }
}
const groundThrows:Record<"pushThrow"|"reverseThrow"|"tripThrow",{lift:Pose,finish:Pose,angle:number,high:number,reach:number}>={
 pushThrow:{lift:{...clasp,hip:[14,-54],chest:[43,-89],head:[54,-115],hand:[92,-91],rearHand:[87,-77]},finish:{...lunge,hand:[122,-79],rearHand:[115,-94]},angle:.75,high:77,reach:32},
 reverseThrow:{lift:{...pivot,hip:[5,-67],chest:[25,-104],head:[45,-126],hand:[-7,-128],rearHand:[-16,-112]},finish:{...landing,chest:[-18,-78],head:[-22,-106],hand:[-54,-54],rearHand:[-36,-25]},angle:3.35,high:128,reach:46},
 tripThrow:{lift:{...clasp,knee:[31,-47],ankle:[62,-9],hand:[65,-58],rearHand:[67,-38]},finish:{...impact.sweep,chest:[13,-58],head:[35,-87],hand:[72,-35]},angle:-1.12,high:47,reach:72}
}
function throwForm(move:Move,hero:Hero):{lift:Pose,finish:Pose,angle:number,high:number,reach:number}{
  if(move==='special'&&hero==='lock')return {lift:{...lift,head:[-12,-155],chest:[-17,-122],hip:[-13,-81],hand:[52,-161],rearHand:[32,-147]},finish:{...ground,hip:[11,-49],hand:[106,-18],rearHand:[86,-23]},angle:-2.7,high:165,reach:44}
  if(move==='clinch')return {lift:{...clasp,hand:[62,-126],rearHand:[51,-108]},finish:landing,angle:-1.83,high:110,reach:52}
  if(move==='airGrab')return {lift:airSqueeze,finish:airDrop,angle:-1.38,high:93,reach:38}
  return directionThrow(move)?groundThrows[move as keyof typeof groundThrows]:throws[hero]
}
// Both skeletons share the same hand-off from shoulder to overhead lift.
// The root jump itself belongs to Match, so pausing freezes the pair.
function carry(t:number){
  const stride=sin(PI*clamp((t-15)/31))
  const dip=ease((t-42)/14)*(1-ease((t-56)/12))
  const raise=.63*ease(t/23)+.37*ease((t-54)/26)-.24*dip
  return {stride,raise,slam:ease((t-80)/(slamTick-80))**2}
}
function caught(f:Fighter,distance:number){
  const t=f.frame,style=throwForm(f.move,f.thrower)
  const {raise,slam}=longThrow(f)?carry(t):{raise:ease((t-3)/12),slam:clamp((t-15)/9)**2}
  const pivot=tween(f.move==='airGrab'?airCaptured:seized,tuck,raise)
  const angle=style.angle*raise
  const xy=between(seized.hip,[distance-style.reach,-style.high],raise)
  for(const j of joints){
    const dx=pivot[j][0]-pivot.hip[0],dy=pivot[j][1]-pivot.hip[1]
    if(j!=='hip')pivot[j]=offset(xy,dx*cos(angle)-dy*sin(angle),dx*sin(angle)+dy*cos(angle))
  }
  pivot.hip=xy
  pivot.tilt+=angle
  // Unwrap the head turn before blending into the grounded pose.
  if(pivot.tilt>PI+down.tilt)pivot.tilt-=2*PI
  let result=tween(pivot,down,slam)
  // The victim passes over the thrower's shoulder before the physics swaps
  // their positions on the impact frame, rather than moving by teleport.
  if(f.move==='reverseThrow'){
    const shift=distance*ease((t-11)/12)
    for(const j of joints)result[j]=offset(result[j],shift,0)
  }
  return result
}
type Reaction=Pick<HitEvent,'move'|'counter'|'kind'>&{age:number}

// Parry switches the attacking actor to stun before the renderer sees it.
// Reconstruct only the contact keyframe, without rewinding combat state.
function parried(f:Fighter):Fighter{
  return {...f,mode:'attack',frame:moveData(f).startup+(f.contact?.late??0),reach:f.reach}
}

// Only the skeleton absorbs the impulse. Vary the point of rotation between
// a folded body blow, a swept shin and the head snapping back on a high hit.
function recoil(p:Pose,f:Fighter,r:Reaction,reduced:boolean) {
  const m=r.move
  const lift=m==='uppercut'||m==='rise'||m==='soar'
  const body=m==='cross'||m==='lowHook'||m==='rush'
  const low=m==='sweep'||m==='slide'
  const power=r.counter||MOVES[m].damage>=16||m==='eject'||f.mode==='ko'
  const pressure=power ? 1 : lift ? .78 : .57
  const hit=pressure*(1-ease(f.frame/5))*(reduced ? .45 : 1)
  if((f.mode==='guard'&&r.kind==='parry'||f.mode==='block'&&r.kind==='guard')&&r.age<8){
    // A parry bats the attack away, a block folds the elbows into the ribs.
    const deflect=f.mode==='guard'?1:-1
    const k=hit*(1-ease(r.age/8))
    p.hand=offset(p.hand,9*deflect*k,-8*deflect*k)
    p.rearHand=offset(p.rearHand,6*deflect*k,-6*deflect*k)
    p.head=offset(p.head,-6*k,4*k)
    p.tilt+=.12*k
    return
  }
  if(f.mode!=='hurt'&&f.mode!=='ko'&&f.mode!=='down')return
  if(!f.height&&f.slamming){
    p.ankle=offset(p.ankle,-3*hit,-15*hit)
    p.hand=offset(p.hand,0,-9*hit)
    return
  }
  if(f.height>0){
    if(f.slamming){
      // The hands and feet trail the spine as the attacker drives through it.
      p.head=offset(p.head,-6*hit,11*hit)
      p.hand=offset(p.hand,0,-15*hit)
      p.ankle=offset(p.ankle,0,-14*hit)
    }
    return
  }
  if(low){
    p.knee=offset(p.knee,-16*hit,-21*hit)
    p.ankle=offset(p.ankle,-43*hit,-28*hit)
  }
  p.hip=offset(p.hip,-9*hit,(lift?-6:4)*hit)
  p.chest=offset(p.chest,(body?-9:-19)*hit,(body?14:lift?-9:3)*hit)
  p.head=offset(p.head,(body?5:-31)*hit,(body?27:lift?-12:-3)*hit)
  p.tilt+=(body ? .68 : -.56)*hit
  p.rearElbow=offset(p.rearElbow,-24*hit,7*hit)
  p.rearHand=offset(p.rearHand,-30*hit,(lift?20:10)*hit)
  p.elbow=offset(p.elbow,-9*hit,5*hit)
  p.hand=offset(p.hand,2*hit,(body?19:lift?14:-9)*hit)
}

type Motion = {p:Pose,speed:number,streak:number,windup:number,turn:number}
// Raise the front knee and cock the shaft over the back shoulder. The
// thrust instead sits on the rear leg with the front heel braced.
const staffRaise=pose([-18,-70],[-27,-113],[-21,-142],[-39,-37],[-53,-7],[24,-90],[19,-47],
  [-37,-124],[30,-112],[3,-130],[8,-143],-.24)
const staffBrace=pose([-33,-51],[-19,-89],[-9,-119],[-68,-45],[-62,-7],[10,-35],[57,-7],
  [-49,-62],[-38,-95],[14,-64],[0,-92],.19)

// Use the simulation's swept band for the contact and both ends of the
// stroke. The shaft slides through two hands. The cutting edge turns at
// the wrist, leaving the other arm free to counterbalance the swing.
function armedMotion(f:Fighter,idle:Pose,distance:number):Motion{
  const path=weaponStrike(f)!
  const {staff,stroke,wind,finish,linear}=path
  const drop=stroke==='drop',poke=stroke==='poke'
  const {startup,active,recovery}=moveData(f)
  const age=f.frame-startup
  const waiting=f.move==='counter'&&!f.armed
  const load=ease((f.frame+1)/(startup*.63))
  const pursuit=f.move==='special'&&f.hitIndex>0&&!f.id&&!f.airConfirm
  const drive=waiting?0:ease(1+age/(pursuit?12:4))
  const release=ease((age-active)/(recovery*.69))
  const followStart=f.contact?.late??(drop||poke?active-1:0)
  const follow=ease((age-followStart)/(active+1))
  const air=f.height>0
  const low=f.low||f.move==='quake'||f.move==='signature'&&staff
  const liftUp=stroke==='lift'||stroke==='return'
  const downstroke=drop||stroke==='slam'||stroke==='slice'
  const rest=air?flight(f):idle
  const base=drop?staffRaise:poke?staffBrace:air?tuck:low?crouch:liftUp?landing:downstroke?lift:roll
  const coil=tween(rest,base,load)
  const gap=Math.min(path.reach,f.contact?.distance??distance)
  const x=gap-12
  const height=f.contact?.height??path.height
  const y=-height+(f.contact?finish*follow*20:0)
  const stretch=clamp((gap-67)/(f.reach-67))
  const target=tween(air?tuck:low?crouch:idle,air?descend:low?landing:lunge,stretch)
  if(air){
    target.knee=[23+12*stretch,-64]
    target.ankle=[-5+12*stretch,-32]
    target.rearKnee=[-30,-49]
    target.rearAnkle=[-62,-68]
  }
  // Lower the shoulders with the grip on ankle sweeps and descending blows.
  const shoulderY=drop?-111+follow*27:poke?-94:low?-58:air&&height<50?-74:liftUp?-100:height>96?-106:-95
  const lean=drop?19+follow*17:poke?stretch*22:Math.min(staff?35:40,stretch*40)+(air?5:0)
  target.chest=[lean,shoulderY]
  target.head=[lean+(downstroke?-4:7),shoulderY-28]
  target.hip=[lean*.41,shoulderY+36]
  target.tilt=stretch*.31
  target.twist=8
  if(drop){
    target.rearAnkle=[-83,-7];target.rearKnee=[-40,-38]
    target.knee=[56,-56+follow*13];target.ankle=[63,-7]
    target.tilt=.21+follow*.29
  }else if(poke){
    target.hip=[-20,-53];target.rearKnee=[-58,-48];target.rearAnkle=[-71,-7]
    target.knee=[23,-37];target.ankle=[68,-7];target.tilt=.17
  }
  const turn=stroke==='draw'||stroke==='sweep'?sin(PI*clamp((f.frame+1)/startup))*.7:0
  let p=tween(tween(coil,target,drive),rest,release)
  const handX=staff?max(12,x*.37):max(5,min(86,x-70))
  const highGrip=downstroke||low||air&&height<50
  const bias=staff?(liftUp?12:downstroke?-15:0):(highGrip?-27:25)
  const handY=drop?shoulderY-19+follow*16:poke?-105:shoulderY+max(-6,min(40,(y-shoulderY)*.54+bias))
  const start:Point=drop||poke?base.hand:linear?[7,shoulderY+9]:liftUp?[25,shoulderY+32]:downstroke?[44,max(-111,shoulderY-24)]:[7,shoulderY-7]
  const grip=between(between(rest.hand,start,load),[handX,handY],drive)
  p.hand=between(grip,rest.hand,release)
  const aim=atan2(y-handY,x-handX)
  const atRest=staff?-.85:-.62
  const turnAngle=mix(mix(atRest,wind,load),aim,drive)
  let angle=mix(turnAngle+finish*follow*(low?.08:.36),atRest,release)
  const length=hypot(x-handX,y-handY)
  let span=mix(mix(staff?87:69,length,drive),staff?87:69,release)
  // Recover the previous grip, then let the full arc wind up.
  if(pursuit&&f.frame<11){
    const prev=supers[f.hero][f.hitIndex-1]
    const previous=armedMotion({...f,frame:prev.startup,hitIndex:f.hitIndex-1,reach:prev.reach},idle,distance).p
    const blend=ease(f.frame/11)
    angle=mix(previous.weapon!.angle,angle,blend)
    span=mix(previous.weapon!.span,span,blend)
    p=tween(previous,p,blend)
  }else if(!pursuit&&f.hitIndex>0&&age < -2){
    const previous=armedMotion({...f,frame:startup,hitIndex:f.hitIndex-1,reach:f.reach},idle,distance).p
    const blend=ease((age+6)/4)
    angle=mix(previous.weapon!.angle,angle,blend)
    span=mix(previous.weapon!.span,span,blend)
    p=tween(previous,p,blend)
  }
  // Keep a descending edge above the floor even on a missed aerial.
  if(angle>0)angle=min(angle,Math.asin(clamp((f.height-p.hand[1])/span)))
  // Long-range ki moves continue past the physical tip as a visible beam.
  const solid=min(span,staff?124:81)
  const tip=offset(p.hand,cos(angle)*span,sin(angle)*span)
  p.weapon={angle,length:solid,span,tip,staff,attacking:true}
  const elbow=(shoulder:Point,hand:Point,side:number):Point=>{
    const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],d=max(1,hypot(dx,dy))
    const bend=Math.sqrt(max(0,34**2-(d/2)**2))
    return offset(between(shoulder,hand,.5),-side*bend*dy/d,side*bend*dx/d)
  }
  p.elbow=elbow(offset(p.chest,8,3),p.hand,1)
  if(staff){
    const back=min(38,154-solid)
    p.rearHand=offset(p.hand,-cos(angle)*back,-sin(angle)*back)
  }else p.rearHand=between(p.rearHand,offset(p.chest,-49,downstroke?-6:26),drive*(1-release))
  p.rearElbow=elbow(offset(p.chest,-8,3),p.rearHand,staff?1:-1)
  const streak=drive*(1-ease((age-active+1)/6))
  return {p,turn,speed:drive*(1-release),streak,windup:age<0?load*(1-drive)*.6:0}
}

function weaponTrail(c:Ctx,p:Pose,f:Fighter,a:Palette,alpha:number,reduced:boolean){
  const w=p.weapon!,path=weaponStrike(f)!
  c.save()
  c.globalAlpha*=alpha*(reduced?.54:.88)
  c.translate(...p.hand)
  c.rotate(w.angle)
  const r=w.span
  if(path.linear){
    for(const side of [-1,1]){
      c.save()
      c.scale(1,side)
      patch(c,a.bright,-39,6,r-24,8,r+2,0,r-22,15)
      patch(c,a.glint,-26,8,r,5,r-18,11)
      c.restore()
    }
  }else{
    // A tapered brush follows the swept edge. Cross cuts retain a faint
    // impression of the first stroke in the opposite diagonal.
    const sweep=path.stroke==='drop'?1.76:path.stroke==='draw'?1.94:path.staff?1.11:1.62
    const sign=path.stroke==='draw'||path.finish>0?1:-1
    c.scale(1,sign)
    const fan=(radius:number,width:number,color:string)=>{
      c.beginPath()
      c.arc(0,0,radius,-sweep,0)
      c.lineTo(radius-width,0)
      c.quadraticCurveTo(radius*.67,-radius*.74,cos(sweep)*radius,-sin(sweep)*radius)
      c.fillStyle=color
      c.fill()
    }
    fan(r+3,path.staff?21:13,a.bright)
    fan(r+2,5,a.glint)
    if(!reduced)fan(r*.82,4,a.mid)
    if(f.move==='heavy'&&!path.staff&&f.hitIndex){
      c.globalAlpha*=.64
      patch(c,a.glint,r-47,48,r+26,-40,r+5,-3)
    }
  }
  c.restore()
}

function animation(f: Fighter, rival: number, time: number, distance: number, targetLow = false,
                   reaction?:Reaction, reduced=false):Motion {
  const tick = f.frame
  const beat = time*4.6 + f.id*2
  const bob = sin(beat)*2 + sin(beat*2)*.6
  const stance = f.id === 0 || rival>=4 || f.hero==='seal' ? stances[f.hero] : [ready,rush,shell,king][rival] || ready
  const idle = { ...stance }
  for (const j of ['chest','head','rearHand','hand','elbow','rearElbow'] as const) {
    idle[j] = offset(stance[j],cos(beat)*1.4,bob)
  }
  idle.hip = offset(stance.hip,cos(beat),bob*.45)
  idle.hand = offset(idle.hand,sin(beat*1.6)*2,sin(beat*1.5)*3)
  idle.rearHand = offset(idle.rearHand,0,cos(beat)*2)
  // Both fighters shorten their guard as they enter pocket range.
  const tight = 1-ease((distance-67)/80)
  if (tight>0) {
    idle.hand = between(idle.hand,[26,-105+bob],tight)
    idle.elbow = between(idle.elbow,[22,-75+bob],tight)
    idle.rearHand = between(idle.rearHand,[4,-96+bob],tight)
    idle.rearElbow = between(idle.rearElbow,[-19,-75+bob],tight)
    for (const j of ['head','chest'] as const) {
      idle[j] = offset(idle[j],-tight*(stance===rush ? 21 : 10),0)
    }
  }
  let p = idle, speed = 0, streak = 0, windup = 0, turn = 0
  switch (f.mode) {
    case 'charge': {
      const breath=sin(tick*.16)
      const brace=pose([1,-49],[4,-90+bob],[13,-118+bob],[-30,-27],[-61,-7],[40,-44],[59,-7],
        [-38,-84],[-18,-58+breath*4],[45,-87],[23,-61+breath*4],.13,11)
      p=tween(idle,brace,ease((tick+1)/7))
      break
    }
    case 'crouch':
      p = tween(idle,crouch,ease((tick+2)/4))
      p.head = offset(p.head,-tight*11,bob*.5)
      p.chest = offset(p.chest,-tight*6,bob*.35)
      p.hand = offset(p.hand,-tight*16,bob)
      break
    case 'jump':
      p = tween(idle,flight(f),ease(f.height/30))
      speed = f.velocity*f.face*.14
      break
    case 'land': {
      // A heavier dive needs longer for the planted legs to absorb momentum.
      const duration = f.move==='dive' ? 12 : f.move==='airKick' ? 8 : 5
      const spring = ease((tick-1)/(duration-1))
      p = tween(landing,idle,spring)
      p.head = offset(p.head,0,-3*sin(PI*spring))
      break
    }
    case 'walk': {
      const direction = f.velocity*f.face < 0 ? -1 : 1
      // Over the support half of a step the foot travels back exactly as
      // fast as the fighter advances. The free foot arcs over the floor.
      const stepTime = f.id===0 || rival>=4 ? 12/heroes[f.hero].speed : 12
      const lane = (tick/stepTime + .5) % 2
      const swing = lane < 1 ? lane : lane-1
      const lift = sin(swing*PI)
      const step = direction*(lane < 1 ? ease(swing)-.5 : .5-swing)*2
      const span = min(22,Math.abs(f.velocity)*stepTime/2)
      const bend = 1.5-lift*4
      const reach = ease(tick/4)
      const stride = { ...idle }
      const toe = lane<1 ? lift : 0
      const heel = lane>=1 ? lift : 0
      stride.ankle = offset(stance===stances.kite||stance===stances.crane ? ready.ankle : idle.ankle,step*span,-toe*11)
      stride.rearAnkle = offset(idle.rearAnkle,-step*span,-heel*11)
      stride.knee = offset(stance===stances.kite||stance===stances.crane ? ready.knee : idle.knee,step*span*.22,-toe*5+bend+step*9)
      stride.rearKnee = offset(idle.rearKnee,-step*span*.64,-heel*6+bend-step*4)
      for (const j of ['chest','head','rearHand','hand','elbow','rearElbow','hip'] as const) {
        stride[j] = offset(idle[j],direction*(j === 'hip' ? 2 : 6),bend)
      }
      stride.hand = offset(stride.hand,-step*6,step*3)
      stride.rearHand = offset(stride.rearHand,step*4,-step*2)
      // Skip on the ball of the foot, shuffle low, or keep a level
      // sightline behind a weapon. The gait never changes collision.
      const hop=f.hero==='kite'?10:f.hero==='crane'?7:f.hero==='swift'?5:0
      const lean=f.hero==='lock'?10:f.hero==='titan'?6:f.hero==='blade'?5:0
      for(const j of ['hip','chest','head','hand','rearHand','elbow','rearElbow'] as const)
        stride[j]=offset(stride[j],lean*direction,lean*.6-hop*lift)
      if(f.hero==='crane'||f.hero==='kite'){
        stride.knee=offset(stride.knee,10*toe,-22*toe)
        stride.ankle=offset(stride.ankle,-11*toe,-19*toe)
      }else if(f.hero==='seal'||f.hero==='staff'||f.hero==='reed'){
        stride.hand=offset(idle.hand,step*3,-lift*3)
        stride.rearHand=offset(idle.rearHand,-step*3,lift*3)
      }
      p = tween(idle,stride,reach)
      speed = direction*.32
      break
    }
    case 'caught':
      p=caught(f,min(distance,108))
      break
    case 'throw': {
      const action=throwForm(f.move,f.hero)
      if(longThrow(f)){
        const {raise,stride,slam}=carry(tick)
        const reset=ease((tick-slamTick-2)/13)
        p=tween(tween(tween(clasp,action.lift,raise),action.finish,slam),idle,reset)
        const step=sin(tick*.45)*stride
        p.ankle=offset(p.ankle,step*32,-max(0,step)*17)
        p.rearAnkle=offset(p.rearAnkle,-step*32,min(0,step)*17)
        p.knee=offset(p.knee,step*19,-max(0,step)*13)
        p.rearKnee=offset(p.rearKnee,-step*19,min(0,step)*13)
        const tuck=ease(f.height/90)
        p.knee=offset(p.knee,20*tuck,-24*tuck)
        p.ankle=offset(p.ankle,-26*tuck,-27*tuck)
        p.rearAnkle=offset(p.rearAnkle,-10*tuck,-20*tuck)
        turn=sin(PI*clamp((tick-54)/47))
        speed=(stride*.6+slam)*(1-reset)
        break
      }
      const lift=ease((tick-3)/12),slam=ease((tick-16)/8)
      const grip=f.move==='airGrab'?tween(airClasp,techniques.airGrab.far,clamp((distance-67)/27)):clasp
      p=tween(tween(tween(grip,action.lift,lift),action.finish,slam),idle,ease((tick-26)/10))
      if(f.hero==='swift'||f.move==='reverseThrow')turn=lift*(1-slam)
      if(f.move==='reverseThrow'&&tick<24){
        const shift=min(distance,108)*ease((tick-15)/9)
        for(const j of joints)p[j]=offset(p[j],shift,0)
      }
      speed=slam*(1-ease((tick-24)/10))
      break
    }
    case 'down': {
      const extra=f.move==='tripThrow'?12:0
      const rise=ease((tick-15-extra)/10)
      const impact=f.slamming?0:9
      const fall=tween(tween(idle,topple,ease((tick+1)/6)),down,ease((tick-5)/4))
      p=tween(tween(f.slamming?down:fall,landing,rise),idle,ease((tick-25-extra)/5))
      const bounce=sin(clamp((tick-impact)/8)*PI)
      p.head=offset(p.head,0,-bounce*11)
      p.knee=offset(p.knee,0,-bounce*14)
      const edge=f.face>0?f.x:960-f.x
      for(const j of joints)p[j][0]+=max(0,105-edge)*(1-rise)*(f.slamming?1:ease(tick/6))
      break
    }
    case 'attack': {
      if(usesWeapon(f)){
        ({p,turn,speed,windup,streak}=armedMotion(f,idle,distance))
        break
      }
      const action=form(f)
      if(action) {
        ({p,turn,speed,windup,streak}=extendedAttack(f,action,idle,distance,targetLow))
        break
      }
      const { startup,active,recovery } = moveData(f)
      const m = f.move as Base
      const air = m==='airKick' || m==='dive'
      const leg = m==='kick' || m==='heavy' || air
      const charged = m === 'special' || m === 'smash'
      const end = startup+active
      const swing = drive(tick-startup,charged || m==='sweep' ? 5 : 4)
      const release = ease((tick-end)/(recovery*(air ? .9 : .72)))
      const coil = ease((tick+1)/(startup*(m === 'smash' ? .55 : .6)))
      const rest = air ? flight(f) : idle
      const start = m==='sweep' || m==='uppercut' ? crouch : rest
      let load = tween(start,chamber[m],coil)
      if (m==='kick') {
        // The third hit turns through the back shoulder. The free foot circles
        // behind, tucks close on the pivot, then extends through the ribs.
        const tuckIn = ease((tick-3)/5)
        turn = ease((tick+1)/4)*(1-tuckIn)
        load = tween(tween(idle,pivot,ease((tick+1)/4)),chamber.kick,tuckIn)
        const fold = sin(PI*tuckIn)
        load.knee = offset(load.knee,-8*fold,-31*fold)
        load.ankle = offset(load.ankle,-11*fold,-18*fold)
      }
      if (charged && tick < startup) {
        windup = clamp((tick+1)/startup)
        load.rearHand = offset(load.rearHand,-windup*4,sin(tick*2)*1.5)
        load.head = offset(load.head,windup*3,sin(tick*2)*windup)
      }
      const target = tween(inside[m],impact[m],(distance-67)/(f.reach-67))
      if (m==='heavy') {
        // The heel drops through the standing guard to the crouching guard.
        const drop = targetLow ? 1 : ease((tick-startup+1)/4)
        target.knee = offset(target.knee,2*drop,17*drop*ease((distance-85)/50))
        target.ankle = offset(target.ankle,0,max(0,-82-target.ankle[1])*drop)
        if(targetLow) {
          // A folded high knee passes above a crouch. Drop it and send
          // the shin forward so the shoe can bite into the low guard.
          const lower=max(0,-90-target.knee[1])
          target.knee=offset(target.knee,-lower*.26,lower)
          target.ankle=offset(target.ankle,lower*.37,lower*.45)
        }
      }
      if (m==='kick') {
        const fold = sin(PI*clamp((distance-67)/(f.reach-67)))
        target.knee = offset(target.knee,-2*fold,-8*fold)
      }
      if (m==='uppercut') {
        const rise = ease((tick-startup+1)/active)
        const low = targetLow ? 1-rise : 0
        target.rearHand = offset(target.rearHand,-rise*9,-rise*28+low*50)
        target.rearElbow = offset(target.rearElbow,-rise*7,-rise*27+low*38)
        target.chest = offset(target.chest,0,low*18)
        target.hip = offset(target.hip,0,low*12)
        target.head = offset(target.head,-rise*4,-rise*5+low*19)
        target.tilt -= rise*.2
      }
      const lock = tween(load,target,swing)
      p = tween(lock,rest,release)
      if (leg && swing>0) {
        if (tick < end) p.ankle = swingFoot(load,target,p,swing)
        else {
          // Fold the leg under the raised knee before planting the foot.
          const fold = sin(release*PI)
          p.knee = offset(p.knee,0,-fold*13)
          p.ankle = swingFoot(target,rest,p,release,fold*.52)
        }
      }
      if (m==='sweep') {
        // Keep the supporting hand and shoe low through the slide, withdraw
        // the heel before lifting the shoulders back into the ready stance.
        const retract = ease((tick-end)/9)
        p = tween(lock,crouch,retract)
        p.ankle = offset(p.ankle,0,-sin(PI*swing)*7)
        p = tween(p,idle,ease((tick-end-8)/11))
      }
      speed = swing*(1-release)*(charged ? 1.4 : .64)
      streak = swing*(1-ease((tick-end+1)/6))
      break
    }
    case 'guard':
      p = tween(f.low ? crouch : idle,f.low ? lowGuard : block,ease((tick+1)/3))
      p.head = offset(p.head,0,bob*.65)
      break
    case 'block':
      p = { ...(f.low ? lowGuard : block) }
      for (const j of ['chest','head','rearHand','hand','elbow','rearElbow'] as const)
        p[j] = offset(p[j],-9*(1-ease(tick/7)),2)
      break
    case 'dodge':
      speed = f.velocity*f.face < 0 ? -1 : 1
      p = tween(idle,speed < 0 ? stagger : roll, ease((tick+1)/4)*(1-ease((tick-10)/9)))
      break
    case 'hurt':
      p = tween(f.low ? crouch : idle,stagger,ease((tick+1)/4)*(1-ease((tick-5)/12)))
      if (f.height>0) {
        const lift = ease(f.height/40)
        p = tween(p,stagger,lift)
        p.ankle = offset(p.ankle,15*lift,-41*lift)
        p.knee = offset(p.knee,-5*lift,-22*lift)
        p.rearAnkle = offset(p.rearAnkle,12*lift,-18*lift)
        p.rearKnee = offset(p.rearKnee,14*lift,-2*lift)
        p.rearHand = offset(p.rearHand,-20*lift,5*lift)
        p.head = offset(p.head,-5*lift,4*lift)
        p.tilt -= lift*.33
        if(f.recoilAngle!==undefined){
          // Fold around the ribs on a downward strike. An uppercut opens
          // the torso first, with the knees trailing until descent.
          const fold=sin(f.recoilAngle)
          const fall=clamp(.5-f.vy/14)
          const roll=(fold*.68+fall*.56-.35)*lift
          const c=cos(roll),s=sin(roll)
          p.knee=offset(p.knee,14*fall*lift,-18*fall*lift)
          p.ankle=offset(p.ankle,26*fall*lift,22*(1-fall)*lift)
          p.hand=offset(p.hand,-18*lift,22*fold*lift)
          for(const j of joints){
            const x=p[j][0]-p.hip[0],y=p[j][1]-p.hip[1]
            p[j]=offset(p.hip,x*c-y*s,x*s+y*c)
          }
          p.tilt+=roll
        }
        if(f.high){
          if(f.slamming){
            const fall=Math.abs(f.velocity)>12?tumble:plummet
            p=tween(p,fall,.32+.68*ease(tick/4))
            p=tween(p,down,1-ease(f.height/65))
          }else{
            p=tween(p,topple,ease((tick+1)/9)*.56)
          }
        }
      }
      speed = -ease(tick/3)+ease(tick/12)
      break
    case 'stunned':
      p = tween(stun,idle,ease((tick-22)/12))
      p.head = offset(p.head,cos(beat*2)*4,bob)
      if(reaction?.kind==='parry'&&f.move===reaction.move&&tick<6&&reaction.age<14){
        const contact=animation(parried(f),rival,time,distance,targetLow)
        p=tween(contact.p,p,ease(tick/6))
        const w=contact.p.weapon
        if(w){
          const angle=mix(w.angle,-1.29,ease(tick/6))
          p.weapon={...w,angle,tip:offset(p.hand,cos(angle)*w.span,sin(angle)*w.span)}
        }
        speed=-sin(PI*tick/6)
      }
      break
    case 'ko': {
      const reel = tween(idle,stagger,ease((tick+1)/4))
      const impact = f.slamming&&!f.height ? 1 : clamp((tick-11)/12)**2*(1-ease(f.height/44))
      p = tween(tween(reel,topple,ease((tick-3)/8)),down,impact)
      if(f.height&&f.slamming){
        const folded=tween(stagger,reaction?.move==='eject'?tumble:plummet,.44+.56*ease(tick/5))
        p=tween(folded,down,1-ease(f.height/95))
      }
      if (tick > 23 && f.height===0) {
        const bounce = sin(clamp((tick-23)/10)*PI)
        p.head = offset(p.head,0,-bounce*9)
        p.knee = offset(p.knee,0,-bounce*4)
        p.rearHand = offset(p.rearHand,0,-bounce*8)
      }
      const edge = f.face > 0 ? f.x : 960-f.x
      const shift = max(0,104-edge)*ease(tick/10)
      for (const j of joints) p[j][0] += shift
      p.rearHand[0] = max(p.rearHand[0],14-edge)
      break
    }
  }
  if (f.mode==='attack'&&!usesWeapon(f)&&!swiftKick(f.hero,f.move)&&f.move!=='grab'&&(f.move!=='counter'||f.armed)) {
    // Store weight in the back leg, then let the shoulder carry past the
    // point of contact. The feet and striking limb stay on their own paths.
    const age=tick-moveData(f).startup
    const load=ease((age+8)/5)*(1-ease((age+3)/3))
    const carry=ease(age/2)*(1-ease((age-2)/5))
    const amount=(MOVES[f.move].damage>=16?1:.63)*(reduced ? .6 : 1)
    // Shift the weight from the planted rear foot at the very end of
    // Reed's extra reach. His named finishers have their own contact poses.
    const reach=f.hero==='reed'&&!normals.reed[f.move]&&f.move!=='special'&&f.move!=='signature'
      ?heroes.reed.reach*ease((distance-80)/(f.reach-80))*ease((age+3)/3)*(1-ease((age-2)/6)):0
    if(reach){
      for(const j of ['elbow','hand','rearElbow','rearHand','knee','ankle'] as const)
        p[j]=offset(p[j],reach,0)
    }
    const x=(carry*6-load*8)*amount+reach*.66
    const y=(load*6+carry*2)*amount
    p.chest=offset(p.chest,x,y)
    p.head=offset(p.head,x*1.15,y)
    p.hip=offset(p.hip,x*.5,y*.5)
    p.tilt+=x*.012
  }
  if(reaction&&reaction.age<18&&f.frame<5)recoil(p,f,reaction,reduced)
  if (f.height<=0 && f.mode!=='ko' && f.mode!=='caught' && f.mode!=='throw' && f.mode!=='down' && distance<215) {
    // Pull the planted lead foot in during a clinch so opposing shoes never
    // pass through each other. Exclude the lifted foot during kick contact.
    const joint=f.mode==='attack'?form(f)?.joint:undefined
    const strike=joint==='ankle'||joint==='knee'
    const sweeping=f.mode==='attack'&&f.move==='sweep'&&!p.weapon
    const planted=strike ? 0 : sweeping ? 1-ease((tick-9)/4)*(1-ease((tick-23)/9)) : ease((p.ankle[1]+44)/21)
    const back = max(0,p.ankle[0]+19-distance/2)*planted
    p.ankle = offset(p.ankle,-back,0)
    p.knee = offset(p.knee,-back*.33,back*.09)
  }
  return { p, speed, streak, windup, turn }
}

type Palette = { bright:string, mid:string, shade:string, glint:string }
const palettes: Record<Skin|'rival'|'boss', Palette> = {
  jade:   { bright:'#48ffda', mid:'#09c5ad', shade:'#066264', glint:'#cefff4' },
  gold:   { bright:'#ffd44c', mid:'#f39715', shade:'#824415', glint:'#fff5c9' },
  violet: { bright:'#d899ff', mid:'#9e57ff', shade:'#512896', glint:'#fbe6ff' },
  frost:  { bright:'#d2f7ff', mid:'#5abefa', shade:'#285f97', glint:'#ffffff' },
  rival:  { bright:'#ff583e', mid:'#df231a', shade:'#84192b', glint:'#ffe7cf' },
  boss:   { bright:'#ff5032', mid:'#e12117', shade:'#81132c', glint:'#ffdb87' }
}
const ink = '#070b16'
const far = '#171e2d'
const glint = '#334157'

// Draw in a bone's own axes so wraps and plates turn with the limb.
function bone(c: Ctx, a: Point, b: Point, r: number, s: number, color: string,
              paint: Palette, wrap = 0, edge = false) {
  const dx = b[0]-a[0], dy = b[1]-a[1]
  const l = hypot(dx,dy)
  disc(c,color,a,r)
  disc(c,color,b,s)
  if (l<1) return
  c.save()
  c.translate(...a)
  c.rotate(atan2(dy,dx))
  patch(c,color, 0,-r, l,-s, l,s, 0,r)
  patch(c,color===ink ? '#131c2b' : '#263145',
    0,-r+.4, l,-s+.4, l*.65,-s+1.9, l*.22, -r+3)
  if (edge) patch(c,paint.shade, 0,-r, l*.85,-s, l*.25,-r+1.8)
  if (wrap) {
    const a = l*.34, b = l*.85
    patch(c,paint.shade, a,-r-1, b,-s-1, b+1,s+1, a+3,r+1)
    patch(c,color === ink ? paint.bright : paint.mid,
      a,-r-1, b,-s-1, b-.2,2, a+2,r-1)
    patch(c,ink, a+3,-r-1, a+5,-r-1, a+8,r+1, a+7,r+1)
    patch(c,paint.glint, b-4,-s-1, b,-s-1, b-1,-s+1, b-8,-s+1.6)
    if (wrap>1) {
      patch(c,ink, -2,-r-2, a+1,-r-2, a+5,r+2, 0,r+2)
      patch(c,paint.bright, -2,-r-2, 1,-r-2, 4,r+2, 2,r+2)
      patch(c,paint.bright, 3,-r-2, 5,-r-2, 8,r+2, 6,r+2)
    }
  }
  c.restore()
}

function shoe(c: Ctx, foot: Point, theta: number, paint: Palette, color: string) {
  c.save()
  c.translate(...foot)
  c.rotate(theta)
  patch(c,color, -8,-6, 4,-7, 16,0, 19,5, 12,7, -9,7)
  patch(c,glint, 4,-6, 15,0, 6,-2)
  patch(c,paint.mid, -9,5, 15,5, 11,7, -9,7)
  c.restore()
}

function fist(c: Ctx, elbow: Point, hand: Point, paint: Palette, color: string, size: number, open=false) {
  c.save()
  c.translate(...hand)
  c.rotate(atan2(hand[1]-elbow[1],hand[0]-elbow[0]))
  c.scale(size,size)
  if(open){
    patch(c,color,-9,-7,2,-10,10,-20,14,-18,11,-4,17,-10,20,-7,11,6,2,10,-9,6)
    patch(c,paint.bright,-2,-8,10,-19,5,-4,14,-7,3,1)
    patch(c,paint.glint,-6,3,5,3,2,6,-6,6)
    c.restore()
    return
  }
  patch(c,color, -9,-8, -2,-11, 7,-10, 11,-6, 10,6, 5,10, -7,9, -10,5)
  patch(c,glint, -6,-9, 4,-10, 8,-8, 1,-7)
  patch(c,paint.bright, 6,-10, 10,-7, 10,-3, 8,-6)
  patch(c,paint.shade, -7,5, 3,2, 5,4)
  c.restore()
}

// Two cut ribbons with offset waves. Anchor and direction follow the neck,
// stretch follows a strike. Their paths stay independent of hit geometry.
function tails(c: Ctx, origin: Point, palette: Palette, phase: number,
               speed: number, fall: boolean, length: number, angle: number) {
  c.save()
  c.translate(...origin)
  c.rotate(angle)
  c.scale(length,fall ? .15 : 1)
  for (let i=1;i>=0;i--) {
    const pulse = phase-i*1.7
    const y = 15*sin(pulse)+speed*13+(i ? 20 : -5)
    const h = 6*cos(pulse)+speed*8+(i ? 15 : -8)
    const w = 90 + speed*15 + cos(pulse)*6 - i*14
    c.beginPath()
    c.moveTo(0,-4)
    c.bezierCurveTo(-35,-21,-w*.6,h+16,-w,y-4)
    c.lineTo(-w+11,y+4)
    c.lineTo(-w-9,y+2)
    c.bezierCurveTo(-w*.69,h+26,-34,-7,0,11)
    c.fillStyle = i ? palette.shade : palette.mid
    c.fill()
    c.beginPath()
    c.moveTo(0,-4)
    c.bezierCurveTo(-35,-21,-w*.6,h+16,-w,y-4)
    c.bezierCurveTo(-w*.6,h+19,-31,-16,0,3)
    c.fillStyle = i ? palette.mid : palette.bright
    c.fill()
    patch(c,i ? palette.mid : palette.bright,-w-4,y, -w-18,y-6, -w-9,y)
  }
  c.restore()
}


// Wearable silhouettes rotate in the axes of the joints, so a headpiece
// doesn't float off during a sweep and the hip pennants follow the pelvis.
const heroPaint:Record<Hero,Palette>={
  crane:{bright:heroes.crane.color,mid:'#8bbe27',shade:'#46612b',glint:'#fcffcb'},
  lock:{bright:heroes.lock.color,mid:'#c26948',shade:'#753428',glint:'#fff0bc'},
  staff:{bright:heroes.staff.color,mid:'#3296ac',shade:'#144165',glint:'#eaffff'},
  seal:{bright:heroes.seal.color,mid:'#c33188',shade:'#502367',glint:'#fff3c7'},
  blade:{bright:heroes.blade.color,mid:'#cb5061',shade:'#702557',glint:'#fff9ea'},
  ink:palettes.jade,
  swift:{bright:heroes.swift.color,mid:'#e84b9d',shade:'#882464',glint:'#fff0f4'},
  titan:{bright:heroes.titan.color,mid:'#df8427',shade:'#903d23',glint:'#fff6ca'},
  reed:{bright:heroes.reed.color,mid:'#5881f0',shade:'#36477e',glint:'#e0fcff'},
  kite:{bright:heroes.kite.color,mid:'#8a60ee',shade:'#513685',glint:'#fff4ff'}
}

function regalia(c:Ctx,p:Pose,a:Palette,hero:Hero,t:number,speed:number,fallen:boolean){
  c.save()
  c.translate(...p.head)
  c.rotate(p.tilt)
  if(hero==='seal'){
    // Three folded paper streamers, with a separate hinge on each pleat.
    c.translate(-17,1)
    c.scale(1,fallen?.28:1)
    for(let i=0;i<3;i++){
      c.save()
      c.rotate(.15+i*.39+sin(t*.46+i)*.075+speed*.28)
      const length=70+i*9
      patch(c,ink,-11,0,10,-9,10,length-12,0,length+4,-10,length-10)
      patch(c,i===1?a.glint:a.bright,-7,0,7,-4,7,length-14,0,length,-7,length-12)
      patch(c,a.shade,0,0,7,-5,7,length-13,0,length)
      for(const y of [25,43,51])patch(c,ink,-7,y,6,y-4,6,y+1,-7,y+4)
      c.restore()
    }
  }else if(hero==='swift'){
    // Hair sweeps up behind the skull and arcs back in two curved ink tips.
    c.translate(-11,-14)
    const h=sin(t*2)*6+speed*13
    c.scale(1,fallen ? .34 : 1)
    c.fillStyle=ink
    c.beginPath()
    c.moveTo(0,0)
    c.bezierCurveTo(-24,-22,-51,-18+h,-84,-4+h)
    c.quadraticCurveTo(-57,-7+h,-35,6+h)
    c.lineTo(-59,2+h)
    c.quadraticCurveTo(-24,15,2,7)
    c.fill()
    patch(c,a.mid, -3,0, -25,-9, -55,-9+h, -89,2+h, -44,-5+h)
    patch(c,a.bright,-8,2, -33,-6,-62,-5+h, -41,-3+h)
    patch(c,a.bright,-6,-6,2,-5,-4,11,-8,8)
  } else if(hero==='titan'){
    disc(c,ink,[-9,-23],11)
    patch(c,a.mid,-21,-21,-2,-23,0,-16,-16,-13)
    patch(c,a.bright,-22,-21,-4,-23,-11,-20,-21,-18)
  } else if(hero==='kite'){
    for(let i=0;i<3;i++){
      const x=-39+i*8,y=-19-i*9
      patch(c,ink,-4,-4,x-8,y,x+17,y+4,7,-9)
      patch(c,a.bright,-8,-9,x,y,x+9,y+3)
    }
  }
  c.restore()
  if(hero==='reed'||hero==='kite'){
    c.save()
    c.translate(...p.hip)
    c.rotate(p.tilt*.38)
    c.scale(1,fallen ? .17 : 1)
    const lift=sin(t)*5-speed*15
    if(hero==='reed'){
      patch(c,ink,8,-12,-12,-13,-42,14+lift,-72,34+lift,-47,31+lift,-55,44+lift,-8,35,21,27)
      patch(c,glint,-8,-4,-22,-2,-54,29+lift,-32,18)
      patch(c,a.mid,-16,-2,-47,27+lift,-30,16)
      patch(c,a.bright,2,2,-18,34,10,29,-11,27)
    }else{
      for(let j=0;j<4;j++){
        const x=-76+j*12,y=-14+j*16+lift
        patch(c,ink,-1,-8,x-8,y,x+17,y+3,x+5,y+9,8,10)
        patch(c,j%2?a.mid:a.bright,-4,-3,x,y,x+18,y+5)
        patch(c,a.glint,-14,1,x+33,y*.7,x+17,y+2)
      }
    }
    c.restore()
  }
}

function headpiece(c:Ctx,hero:Hero,a:Palette){
  if(hero==='seal'){
    patch(c,ink,-20,-5,-33,-33,-11,-24,0,-45,11,-23,25,-30,17,-5)
    patch(c,a.bright,-17,-6,-28,-29,-7,-15,0,-39,9,-13,21,-26,15,-6)
    patch(c,a.glint,-8,-16,0,-38,6,-17,-1,-3)
    patch(c,a.shade,-4,-17,0,-28,4,-17,0,-12)
    patch(c,a.mid,-20,-10,17,-11,19,-5,-20,-2)
  }else if(hero==='reed'){
    patch(c,ink,-49,-4,-37,-12,-7,-35,38,-8,44,-3,10,-5,-25,-1)
    patch(c,glint,-42,-8,-7,-32,9,-21,-17,-17)
    patch(c,a.bright,-50,-6,-10,-11,45,-5,17,-4,-4,-7)
    patch(c,a.shade,-8,-32,-21,-12,-13,-14)
    patch(c,a.mid,-34,-6,-36,17,-32,28,-31,17)
  }else if(hero==='swift'){
    patch(c,ink,-16,-5,-36,-19,-7,-10,20,-5,23,1,-6,-2)
    patch(c,a.bright,-4,-5,-34,-16,-16,-7)
    patch(c,a.mid,-8,9,20,7,10,18,0,21)
    patch(c,a.glint,-3,9,18,8,2,11)
  }else if(hero==='titan'){
    patch(c,ink,-21,0,-10,9,22,5,22,18,16,23,-9,24,-19,16)
    patch(c,a.mid,-22,3,-9,10,23,6,17,16,-4,18)
    patch(c,a.bright,-15,6,-1,10,24,6,17,10,0,13)
    for(let x=-4;x<15;x+=7)patch(c,ink,x,10,x+4,11,x+3,17,x,17)
  }else if(hero==='kite'){
    patch(c,a.bright,-21,-7,-9,-11,5,-3,22,-7,8,1,-4,-2)
    patch(c,a.mid,-5,6,15,5,23,10,12,9,5,15)
  }
}

function mask(c: Ctx, p: Pose, a: Palette, style: number, skin: Skin,
              knocked: boolean, charged: boolean, turn: number, archetype: Hero) {
  const boss = style===3
  const hero = style<0
  c.save()
  c.translate(...p.head)
  c.rotate(p.tilt)
  if (boss) c.scale(1.09,1.09)
  if (style===1) {
    patch(c,ink, -6,-12, -40,-27, -33,-16, -47,-19, -25,-5, -3,0)
    patch(c,a.bright, -20,-11, -45,-17, -36,-13, -21,-8)
  }
  disc(c,ink,[0,0],21)
  // Cut highlights and a single luminous slit leave the head reading as a
  // simple filled circle at phone sizes.
  c.beginPath()
  c.arc(0,0,20.6,PI*.93,PI*1.85)
  c.quadraticCurveTo(-14,-17,-20.2,5)
  c.fillStyle = '#1b283c'
  c.fill()
  c.beginPath()
  c.arc(0,0,20.9,PI*1.1,PI*1.86)
  c.arc(0,0,19.7,PI*1.86,PI*1.1,true)
  c.fillStyle = a.mid
  c.fill()
  if (style===0 || style===1 || hero && skin==='gold') {
    patch(c,a.mid, -21,-6, -14,-11, 18,-10, 20,-6, -7,-5, -21,0)
    patch(c,a.bright, -21,-6, -14,-11, 17,-10, -12,-9)
  }
  if (style===2 || hero && skin==='frost') {
    patch(c,'#273449', -20,0, 5,9, 21,6, 15,19, 5,23, -13,17)
    patch(c,a.bright,-19,0, 5,8, 22,5, 6,11)
    for (let i=0;i<3;i++) patch(c,ink,2+4*i,12, 4+4*i,12, 3+4*i,20)
  }
  if (boss && archetype==='ink') {
    patch(c,ink,-2,-7, 18,-19, 24,-34, 25,-19, 20,-7)
    patch(c,a.bright,16,-10, 24,-30, 25,-23, 23,-14)
    patch(c,ink,-8,1, -29,-13, -38,-37, -22,-22, 0,-9)
    patch(c,a.bright,-6,-2,-26,-15,-35,-33,-20,-19)
    patch(c,a.glint,-10,-7,-28,-19,-35,-33,-25,-21)
    patch(c,a.mid, -15,4, 3,11, 20,9, 15,17, 13,13, 9,21, 6,14)
  }
  if (hero && skin==='violet') {
    patch(c,a.mid,-4,2, -30,-11, -16,-8, -26,-21, -7,-10)
    patch(c,a.glint,-3,1, -23,-14, -11,-9)
  }
  if (hero||boss||archetype==='seal') headpiece(c,archetype,a)
  if (!knocked) {
    if (turn) c.scale(cos(turn*PI),1)
    if (charged) patch(c,a.mid,19,4, 8,2, -42,-10, -6,1, -14,1, 14,7)
    patch(c,a.bright, -1,-3, 19,2, 14,6, 7,5)
    patch(c,a.glint, 4,0, 19,2, 13,4)
    patch(c,a.mid, -3,-3, -10,-5, -6,-3)
  }
  c.restore()
}

// Brush coordinates are local to the striking limb. Each stroke follows a
// quadratic spine y=bend*t², so the cut tips and flecks follow the same arc.
// Parameters: tip tangent, length, signed curvature, half width.
const strokes: Record<Base,Stroke> = {
  jab:      [-.12,115,  6,14],
  cross:    [ .08,139, 21,17],
  kick:     [-.36,189,-61,19],
  heavy:    [-1.1,118,-69,20],
  special:  [-.06,215, 15,24],
  smash:    [ .16,231, 32,26],
  sweep:    [-.13,163,-23,13],
  uppercut: [-1.75,107,-94,19],
  airKick:  [ .03,133, 64,17],
  dive:     [ .74,189, -8,23],
}
// Use a knee instead of the boot when the lower leg is folded at close
// range. The paint trail and the hit effect share the same surface point.
function tip(p:Pose,f:Fighter):Point{
  const m=f.move
  const weapon=weaponPose(f,p)
  if(weapon?.attacking)return weapon.tip
  const joint=form(f)?.joint??(m==='jab'?'hand':
    m==='kick'||m==='heavy'||m==='sweep'||m==='airKick'||m==='dive'?'ankle':'rearHand')
  if(joint==='ankle'){
    const fold=m==='kick'||m==='heavy'||m==='wheel'||m==='signature'
      ?ease((p.ankle[1]-p.knee[1])/34)*(1-ease((p.ankle[0]-p.knee[0]-8)/22)):0
    return between(offset(p.ankle,13,0),offset(p.knee,9,0),fold)
  }
  if(joint==='hand'||joint==='rearHand'){
    const [x,y]=p[joint]
    const [ex,ey]=joint==='hand'?p.elbow:p.rearElbow
    const t=9/max(1,hypot(x-ex,y-ey))
    return [x+(x-ex)*t,y+(y-ey)*t]
  }
  return offset(p[joint],8,0)
}

export function strikePoint(attacker:Fighter,target:Fighter,rival:number,time:number){
  const m=attacker.move
  if(attacker.mode==='stunned'&&attacker.frame===0)attacker=parried(attacker)
  // Projectiles, ground waves and throws land away from the hand. These
  // keep the simulation's own intersection with the defender.
  if(casting(attacker)||attacker.mode!=='attack'||isThrow(m)||!usesWeapon(attacker)&&(m==='pierce'||m==='palm'||m==='reel'||m==='quake')||
     m==='special'&&attacker.hero==='reed')return
  const gap=Math.abs(target.x-attacker.x)
  const {p}=animation(attacker,rival,time,gap,target.low)
  const [x,y]=tip(p,attacker)
  return {x:attacker.x+attacker.face*x,y:y-attacker.height}
}

function swipe(c: Ctx, p: Pose, a: Palette, f: Fighter, opacity: number, reduced: boolean) {
  const m = f.move
  const action=form(f)
  const [angle,length,bend,width] = action?.brush??strokes[m as Base]
  const [x,y]=tip(p,f)
  const age = f.frame-moveData(f).startup
  const growth = clamp((age+4)/4)
  c.save()
  c.globalAlpha *= opacity*(reduced ? .63 : 1)*(1-.74*ease((age-1)/4))
  c.translate(x,y)
  // Shorten the arc to the available distance above the floor, especially
  // on a rising fist that first hits a crouching opponent.
  const dy=cos(angle)*bend-sin(angle)*length
  const span=m==='uppercut'||m==='rise' ? 140 : action ? max(0,dy)
    : m==='airKick' ? 94 : m==='heavy' ? 88 : 0
  if (span && f.height-y<span) c.scale(1,(f.height-y)/span)
  // Overhand blows begin under the HUD, even when the camera is tight.
  if (action && dy<0 && -dy>178+y) c.scale(1,max(.21,(178+y)/-dy))
  c.rotate(angle)
  c.scale(.38+.62*growth, .7+.3*growth)
  function stroke(color: string, bias: number, size: number, t: number, tip: number) {
    const top = bias*width
    const edge = size*width
    const h = bend*t*t
    c.beginPath()
    c.moveTo(tip,top*.4)
    c.quadraticCurveTo(-length*t*.36,top-edge*1.4,-length*t,h+top-edge*.18)
    c.lineTo(-length*t*.78,h*.61+top)
    c.lineTo(-length*t*.91,h*.83+top+edge*.18)
    c.quadraticCurveTo(-length*t*.32,top+edge*1.3,tip,top*.4)
    c.fillStyle = color
    c.fill()
  }
  // The speed smear collapses to a fine brush line on recovery.
  // Keep the actual fist visible in front of the trailing silhouette.
  if(!reduced&&age>=-1&&age<3){
    const stretch=1-ease(age/3)
    stroke(ink,.03,1.75*stretch,1.04,7)
    stroke(a.glint,.5,1.12*stretch,.78,4)
  }
  stroke(a.shade,.1,1.15,1.02,9)
  stroke(a.mid,-.1,.89,.96,11)
  stroke(a.bright,-.6,.44,.86,10)
  stroke(a.glint,-.62,.15,.55,12)
  if (!reduced) {
    stroke(a.bright,.97,.14,.9,5)
    stroke(a.bright,-1.21,.1,.66,0)
    stroke(a.glint,1.25,.08,.45,-5)
    // Deterministic dry brush grain. Hitstop holds the entire stroke still.
    for (let i=0;i<10;i++) {
      const t = .26+(i*7%11)*.065+age*.016
      const h = bend*t*t + width*(i%2 ? 1 : -1)*(.9+(i*3%7)*.085)
      const k = min(1.2,t+.04+(i%4)*.02)
      patch(c,i%3===0 ? a.glint : a.mid,
        -length*t,h, -length*k,h+bend*(k*k-t*t),-length*t+5,h+1.6)
    }
  }
  c.restore()
}


// Local-space projections leave the actual hand or shoe. Their reach and
// release are driven by the same action as the hit, including multi-hit
// rewinds, idle counter stance and frozen frames.
function crescent(c:Ctx,a:Palette,x:number,y:number,r:number,angle:number,w:number,stretch=1){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(stretch,1)
  for(let i=0;i<3;i++){
    const width=w*(1-.36*i)
    c.fillStyle=i===0?a.shade:i===1?a.bright:a.glint
    c.beginPath()
    c.moveTo(-r*.29,-r)
    c.bezierCurveTo(r*.72+width,-r*.77,r*.72+width,r*.68,-r*.38,r)
    c.bezierCurveTo(r*.72-width,r*.68,r*.72-width,-r*.77,-r*.29,-r)
    c.fill()
  }
  c.restore()
}

function projection(c:Ctx,p:Pose,a:Palette,f:Fighter,alpha:number,reduced:boolean){
  const m=f.move,t=f.frame-moveData(f).startup
  const ultimate=m==='special'
  const beam=m==='pierce'||ultimate&&f.hero==='reed'
  const pound=m==='quake'||ultimate&&f.hero==='titan'
  const dive=m==='meteor'||ultimate&&f.hero==='kite'
  c.save()
  c.globalAlpha*=alpha*(reduced ? .65 : .93)
  const route=routeInfo(m)
  if(m==='dashDrive'||m==='dashCheck'){
    c.translate(...p[form(f)!.joint])
    if(m==='dashDrive'){
      c.rotate(-.23)
      patch(c,a.bright,-144,12,-73,-5,-9,-8,18,0,-28,8)
      if(!reduced)patch(c,a.glint,-110,-14,-35,-12,6,-4,-40,-6)
    }else{
      crescent(c,a,-21,-3,42,.18,9,.51)
      if(!reduced)crescent(c,a,-34,-7,51,.24,5,.43)
    }
  }else if(directionInfo(m)&&!isThrow(m)){
    const action=form(f)!
    c.translate(...p[action.joint])
    c.rotate(action.brush[0])
    if(swiftKick(f.hero,m)){
      // A short crescent follows the descending heel. Flatten the low arc
      // along the floor so the ink never hides the supporting hand.
      c.scale(.76,m==='retreatKick'?.32:.82)
      crescent(c,a,-21,0,45,.03,8,.65)
      if(!reduced)crescent(c,a,-33,0,60,.03,4,.7)
      c.restore()
      return
    }
    const length=m==='retreatHook'?175:m==='advanceKick'||m==='retreatKick'?155:115
    for(let i=0;i<(reduced?1:3);i++){
      patch(c,i===0?a.glint:i===1?a.bright:a.shade,-length-i*16,-9-i*3,-23,-16-i*3,15,0,-26,12+i*4)
      crescent(c,a,-13-i*8,0,35+i*9,0,4+i,.44)
    }
  }else if(route){
    const phase=f.hitIndex
    const origin=form(f)?.joint??'ankle'
    c.translate(...p[origin])
    const angle=m==='airTrio'?[.36,-.51,1.14][phase]:m==='airMeteor'?(phase?1.34:-.62):m==='airVault'?(phase?-.7:-1.21):m==='slideEnd'?-1.12:-.08
    c.rotate(angle)
    const span=phase===route.hits-1?142:108
    for(let i=0;i<(reduced?1:3);i++){
      const length=span+i*19, w=14+i*5
      patch(c,i===0?a.glint:i===1?a.bright:a.shade,-length,-w,-31,-w-10,17,0,-34,w)
      crescent(c,a,-20-i*10,0,34+i*14+t,0,5+i,.42)
    }
    if(!reduced)for(const sign of [-1,1])patch(c,a.bright,-14,sign*26,-105,sign*45,-63,sign*11)
  }else if(m==='skyPalm'&&f.high){
    c.translate(...p.hand)
    c.rotate(-.9)
    const r=50+max(0,t)*2
    crescent(c,a,-7,9,r,-.2,11,.76)
    if(!reduced){
      crescent(c,a,-42,16,r*1.42,-.12,5,.57)
      for(const sign of [-1,1]){
        patch(c,a.shade,5,0,-49,sign*22,-158,sign*47,-99,sign*11)
        patch(c,a.bright,6,0,-35,sign*14,-143,sign*38,-86,sign*8)
      }
    }
  }else if(m==='nova'||m==='soar'||m==='eject'||m==='skyFall'&&f.high){
    const nova=m==='nova',side=m==='eject'
    const origin=side?p.ankle:m==='skyFall'?p.hand:p.rearHand
    c.translate(...origin)
    c.rotate(side?-.05:m==='soar'?-1.2:1.19)
    const r=(nova?62:43)+max(t,0)*2.1
    crescent(c,a,-10,0,r,0,11,.65)
    if(!reduced){
      crescent(c,a,-39-t*2,0,r*1.36,0,5,.45)
      if(side||nova)for(const sign of [-1,1]){
        const dy=sign*r
        patch(c,a.shade,3,0,-24,dy*.5,-183,dy,-129,dy*.5,-199,dy*.55)
        patch(c,nova?'#ffbb38':a.bright,2,0,-38,dy*.42,-174,dy*.89,-119,dy*.42)
        patch(c,a.glint,2,0,-47,dy*.37,-149,dy*.72)
      }
    }
  }else if(ultimate&&f.hero==='ink'){
    // A hollow ink vortex folds back along the punching arm.
    c.translate(...p[form(f)!.joint])
    c.rotate(superBeat(f)!.angle)
    const r=42+max(0,t)*2.5
    for(const sign of [-1,1]){
      c.save()
      c.scale(1,sign)
      for(let i=0;i<(reduced?1:3);i++){
        const h=r+9*i,l=155+24*i
        c.fillStyle=i===0?a.glint:i===1?a.bright:ink
        c.beginPath()
        c.moveTo(10,-6)
        c.bezierCurveTo(4,-h,-73,-h*1.7,-l,-h*.6)
        c.bezierCurveTo(-l*.56,-h*.97,-27,-h*1.13,10,-6)
        c.fill()
      }
      c.restore()
    }
    crescent(c,a,0,0,r,0,10,.59)
  }else if(ultimate&&f.hero==='swift'){
    // Each fist writes a distinct cut. The last, straighter stroke binds
    // the two earlier diagonals to the current fist as the combo completes.
    c.translate(...(f.hitIndex===1?p.hand:p.rearHand))
    for(let i=reduced?f.hitIndex:0;i<=f.hitIndex;i++){
      c.save()
      c.rotate(supers.swift[i].angle)
      if(i!==f.hitIndex)c.globalAlpha*=.46
      const w=i===2?18:10
      patch(c,a.shade,-211,-w*.5,-24,-w,12,0,-73,w)
      patch(c,a.bright,-193,0,-17,-w*.59,16,0,-61,w*.56)
      patch(c,a.glint,-124,0,-29,-3,14,0,-32,4)
      crescent(c,a,-8,0,34+i*9+t,0,6,.64)
      c.restore()
    }
  }else if(ultimate&&f.hero==='lock'){
    c.translate(...p.hand)
    for(let i=0;i<(reduced?1:3);i++){
      const r=30+14*i+t
      crescent(c,a,-8-i*10,0,r,-.21,8,.83)
      patch(c,i%2?a.shade:a.bright,-114-i*18,-r*.8,-20,-r*.71,12,0,-42,r*.17)
    }
  }else if(ultimate&&f.hero==='crane'){
    const joint=f.hitIndex%2?p.rearAnkle:p.ankle
    c.translate(...joint)
    c.rotate(superBeat(f)!.angle)
    for(let i=0;i<(reduced?1:3);i++){
      const span=(f.hitIndex?102:76)+i*14
      crescent(c,a,-12-i*7,0,span,0,12-i*2,.79)
      patch(c,i===0?a.glint:i===1?a.bright:a.shade,-174-i*14,-6,-36,-16,10,0,-38,13)
    }
  }else if(m==='palm'||m==='reel'||beam){
    const retract=m==='reel'?ease((t-3)/9):0
    const origin=m==='palm'?between(p.hand,p.rearHand,.5):p.rearHand
    const length=max(12,f.reach-origin[0]-17)*ease((t+4)/4)*(1-retract)
    c.translate(...origin)
    if(m==='reel'){
      crescent(c,a,length+3,0,26-t*.42,PI,4,.71)
      for(const sign of [1,-1]){
        const r=(12+t*.68)*sign
        c.beginPath()
        c.moveTo(0,0)
        c.bezierCurveTo(length*.23,-r,length*.7,r,length,0)
        c.quadraticCurveTo(length*.62,sign*22,length*.33,-r*.1)
        c.strokeStyle=a.bright
        c.lineWidth=3
        c.stroke()
      }
      for(let j=0;j<5;j++){
        const x=length*(1-((j+t/8+1)%5)/5)
        patch(c,a.glint,x-7,0,x+3,-4,x,0,x+3,4)
      }
    }else if(ultimate){
      // A travelling collar traces the active reach of the piercing beam.
      // The centre line finishes at the opponent-facing edge of the hitbox.
      const end=length+13, width=15+sin(t*.4)*3
      patch(c,ink,-81,3,-6,-width-4,end*.76,-15,end+3,0,end*.81,18,-4,width+4)
      patch(c,a.mid,-57,0,0,-width,end*.8,-9,end,0,end*.8,10,0,width)
      patch(c,a.bright,-11,1,4,-10,end,0,0,8)
      patch(c,a.glint,-11,0,6,-4,end,0,9,5)
      for(let i=0;i<(reduced?1:3);i++){
        const phase=((t+4)*.09+i/3)%1
        crescent(c,a,length*phase,0,38+phase*19,-.05,6,.27)
      }
      if(!reduced)for(const dir of [-1,1]){
        patch(c,a.glint,-21,dir*38,length*.24,dir*22,length,dir*16,length*.26,dir*26)
      }
    }else if(beam){
      patch(c,a.shade,-102,17,-30,-6,length+16,-2,length+29,1,-39,7)
      patch(c,a.bright,-81,1,-19,-6,length+19,0,-18,6)
      patch(c,a.glint,-23,-3,length+13,0,-27,2)
      for(let j=0;j<(reduced?1:3);j++){
        const x=(length+37)*((j+t*.11+3)%3)/3-37
        crescent(c,a,x,0,25+8*j,-.18,3,.46)
      }
    }else{
      const radius=38+2*t
      patch(c,a.shade,-28,-3,7,-15,length*.72,-18,length+8,-2,length*.76,21,6,13)
      patch(c,a.bright,-21,1,length*.73,-11,length+2,-1,length*.73,12)
      patch(c,a.glint,0,0,length*.74,-5,length+4,0,length*.74,4)
      for(let i=0;i<3;i++)crescent(c,a,length*(.45+i*.26),0,radius*(.52+i*.26),0,6+i)
    }
  }else if(pound&&ultimate&&t<3){
    const [x,y]=p.rearHand
    crescent(c,a,x,y,57+t*4,1.12,12,.45)
    crescent(c,a,x-16,y-29,72,1.07,8,.29)
  }else if(pound){
    // Short, blunt double-fist burst vs. the longer row of eruptions on
    // the ground-wave technique.
    const edge=(f.reach-12)*ease((t+3)/3)
    const base=ultimate?p.rearHand[0]-36:p.rearHand[0]-10
    if(ultimate){
      c.save()
      c.translate(base,0)
      c.scale(1,.16)
      c.lineWidth=9
      c.strokeStyle=a.bright
      c.beginPath()
      c.arc(0,0,67+t*9,0,2*PI)
      c.stroke()
      c.restore()
    }
    const count=reduced?4:8
    patch(c,a.bright,-6,0,base,-5,edge,0,base,5)
    patch(c,a.glint,-6,1,base,-2,edge,0,base,2)
    for(let i=0;i<count;i++){
      const x=mix(base,edge,i/count)
      const h=(ultimate?64:13)+(i*13%23)+max(0,t)*1.25
      const lean=ultimate?(i/count-.5)*83:18
      patch(c,ink,x-14,-1,x+lean,-h-7,x+5,-h*.29,x+12,-1)
      patch(c,a.bright,x-6,0,x+lean,-h,x+6,-1)
      patch(c,a.glint,x-3,0,x+lean*.6,-h*.73,x+2,-2)
    }
    crescent(c,a,base,-5,72,-PI*.5,7,.24)
  }else if(dive){
    c.translate(...p.ankle)
    c.rotate(-.4)
    if(ultimate){
      crescent(c,a,-2,0,64+t*2,PI/2,11,.44)
      if(!reduced)for(const dir of [-1,1]){
        c.save()
        c.scale(dir,1)
        for(let i=0;i<4;i++){
          const x=40+i*24,dy=-144+i*18
          c.beginPath()
          c.moveTo(0,0)
          c.quadraticCurveTo(x*.65,-49,x,dy)
          c.quadraticCurveTo(x*.71,-45,37,-21)
          c.lineTo(20,-23)
          c.fillStyle=i%2?a.bright:a.glint
          c.fill()
        }
        c.restore()
      }
    }
    for(const sign of [-1,1]){
      const d=sign*(22+f.frame%3)
      patch(c,a.shade,0,0,d,-97,d*2,-127,d*1.39,-59,d*1.64,-65)
      patch(c,a.bright,0,0,d,-69,d*1.89,-116,d*1.6,-68)
      patch(c,a.glint,0,0,d*1.69,-92,d,-42)
    }
  }else if(m==='wheel'||m==='counter'||m==='heel'){
    crescent(c,a,29,-84,84,m==='counter'?-.55:.48,6)
  }else if(m==='rise'){
    crescent(c,a,25,-102,68,-1.03,6)
  }else if(m==='flurry'){
    for(const sign of [-1,1]){
      const y=-91+sign*28+sin(t+f.hitIndex)*8
      patch(c,a.mid,-94,y+sign*21,76,y-5,96,y-8,-35,y+7)
      patch(c,a.glint,-49,y+sign*9,90,y-7,25,y)
    }
  }
  c.restore()
}

function grapple(c:Ctx,f:Fighter,a:Palette,reduced:boolean){
  const t=longThrow(f)?(f.frame<80?f.frame*.17:14+(f.frame-80)*10/(slamTick-80)):f.frame,key=throwForm(f.move,f.hero)
  const sweep=ease((t-6)/15)
  c.save()
  c.globalAlpha*=sweep*(1-ease((t-23)/9))*(reduced ? .51 : 1)
  const start=f.move==='pushThrow'?.25:f.move==='reverseThrow'?-2.34:f.move==='tripThrow'?1.4:f.hero==='reed'?1.39:f.hero==='swift' ? .4 : -1.62
  const span=f.hero==='swift' ? .38 : .9
  const y=f.hero==='reed'?-36:-key.high*.67
  c.beginPath()
  c.rect(-150,-300,450,304)
  c.clip()
  crescent(c,a,43,y,92,start+sweep*1.34,11,span)
  if(!reduced)crescent(c,a,34,y,101,start+sweep*1.67,4,span)
  if(t>=21)crescent(c,a,68,-2,95,-PI*.5,8,.24)
  c.restore()
}

function wrist(c:Ctx,m:Motif,elbow:Point,hand:Point,size:number){
  const dx=hand[0]-elbow[0],dy=hand[1]-elbow[1]
  c.save()
  c.translate(elbow[0]+dx*.56,elbow[1]+dy*.56)
  c.rotate(atan2(dy,dx))
  c.scale(min(size,hypot(dx,dy)/30),size)
  cuff(c,m)
  c.restore()
}

export function drawFighter(c: Ctx, f: Fighter, rival: number, appearance: Skin|Look,
                            time: number, gear: Gear = 'none', distance = Infinity,
                            reduced = false, targetLow = false, reaction?:Reaction,
                            cue?:BossCue,enraged=f.hp<=f.maxHp/2): void {
  const style = f.id===0 ? -1 : rival<4?rival:isBoss(rival)?3:f.hero==='titan'||f.hero==='reed'?2:f.hero==='swift'||f.hero==='kite'?1:0
  const boss = style===3, hero = style<0
  const look=hero&&typeof appearance!=='string'?appearance:undefined
  const skin=typeof appearance==='string'?appearance:appearance.dye
  const cuffs=!armed(f.hero)&&f.hero!=='seal'?look?.tool:undefined
  const costume=boss?bossCostume(rival):undefined
  const paint = costume?.palette??(!hero&&rival>=4?liveries[(rival+actIndex(rival))%liveries.length]:hero && skin==='jade' ? heroPaint[f.hero] : palettes[hero ? skin : boss ? 'boss' : 'rival'])
  const { p:live, speed, streak, windup, turn } = animation(f,rival,time,distance,targetLow,reaction,reduced)
  const entrance=boss&&cue&&!cue.shift&&cue.remaining>0?entrances[cue.sign]:undefined
  const p=entrance&&cue?tween(live,entrance,reduced?1:ease(cue.age/18)*ease(cue.remaining/16)):live
  const titan = f.hero==='lock'||f.hero==='titan'
  const size = hero||rival>=4 ? builds[f.hero]*(boss?1.14:1) : boss ? 1.29 : style===2 ? 1.15 : style===1 ? .91 : 1
  const front = offset(p.chest,p.twist,3), back = offset(p.chest,-p.twist,3)
  const neck = between(p.chest,p.head,.36)
  const accent = f.meter >= 100
  const ko = f.mode==='ko'
  const wraps = hero && gear==='wraps' || boss || style===2 ? 2 : 1
  const boots = f.hero==='crane'||hero && gear==='boots' || style===1
  c.save()
  c.scale(f.face,1)
  const route=routeInfo(f.move)
  const trail=route?{...paint,bright:arts[route.art].color}:f.move in arts?{...paint,bright:arts[f.move as ArtId].color}:paint
  if(f.mode==='throw')grapple(c,f,paint,reduced)
  if(f.invuln>0)crescent(c,paint,-15,-71,88,0,3,.85)
  if(f.mode==='attack'&&f.move==='counter'&&!f.armed&&f.frame>=2&&f.frame<MOVES.counter.startup)
    crescent(c,trail,16,-87,58,-.12,6)
  if(!p.weapon&&f.mode==='attack'&&f.move==='retreatHook'&&['ink','crane','swift'].includes(f.hero)){
    const n=f.frame/moveData(f).startup
    if(n>.15&&n<1.56){
      c.save()
      c.translate(p.hip[0],p.chest[1]+7)
      const fade=ease((n-.15)/.24)*(1-ease((n-1.12)/.44))
      c.globalAlpha*=fade*(reduced?.54:.82)
      c.rotate(-.07)
      c.scale(1,.44)
      for(const [color,width,r] of [[paint.shade,17,86],[paint.bright,9,90],[paint.glint,3,92]] as const){
        c.strokeStyle=color;c.lineWidth=width;c.beginPath()
        const angle=-2.8+n*4.6
        c.arc(0,0,r,angle,angle+2.18)
        c.stroke()
      }
      if(!reduced){
        c.globalAlpha*=.45;c.strokeStyle=paint.bright;c.lineWidth=3;c.beginPath()
        c.arc(0,0,109,-3.2+n*4.8,-1.35+n*4.8);c.stroke()
      }
      c.restore()
    }
  }
  if (streak&&p.weapon)weaponTrail(c,p,f,trail,streak,reduced)
  else if (streak && !casting(f) && f.move!=='airGrab') {
    swipe(c,p,trail,f,streak,reduced)
    projection(c,p,trail,f,streak,reduced)
  }
  if (windup) {
    const pulse = sin(f.frame*1.7)
    const r = (17+windup*16+pulse*3)*size
    c.save()
    c.translate(...(p.weapon?p.hand:p[form(f)?.joint??'rearHand']))
    c.globalAlpha *= windup*.8
    disc(c,paint.mid,[0,0],r*.66)
    c.strokeStyle = trail.bright
    c.lineWidth = 3
    for (let i=0;i<3;i++) {
      c.rotate(PI*2/3)
      c.beginPath()
      c.arc(0,0,r,f.frame*.14,f.frame*.14+1.6)
      c.stroke()
    }
    c.restore()
  }
  const fallen=(ko && (f.frame>17||f.slamming))||f.mode==='down'&&f.frame<21&&(f.slamming||f.frame>=7)
  if(look?.back){
    c.save()
    c.translate(...neck)
    c.scale(1,fallen?.15:1)
    mantle(c,look.back,reduced?0:sin(time*6)*.07+speed*.13)
    c.restore()
  }
  if(costume)bossMantle(c,costume,p.chest,p.tilt,size,fallen)
  else if ((hero||rival>=4||f.hero==='seal') && f.hero!=='ink') regalia(c,p,paint,f.hero,time*6,speed,fallen)
  if (!look?.back && !costume && f.hero!=='seal' && style!==2 && (!hero||f.hero==='ink')) tails(c,style===1 || style===0 ? offset(p.head,-16,-6) : neck,
    paint,time*7+f.id,speed,fallen,boss ? 1.4 : style===0 ? .54 : 1,
    -f.vy*.035+turn*.56)
  // Far arm and leg are lighter than their near counterparts to separate
  // intersecting silhouettes even when the guard is closed.
  bone(c,front,p.elbow,9*size,6.5*size,far,paint)
  bone(c,p.elbow,p.hand,(titan?10:7)*size,(titan?11:8)*size,far,paint,wraps)
  if(cuffs)wrist(c,cuffs,p.elbow,p.hand,size)
  const open=casting(f)||f.hero==='lock'&&(f.mode==='idle'||f.mode==='attack'&&form(f)?.joint==='hand')
  if(!armed(f.hero))fist(c,p.elbow,p.hand,paint,far,size,open)
  bone(c,p.hip,p.knee,11*size,8*size,far,paint)
  bone(c,p.knee,p.ankle,9*size,7,far,paint,boots ? 1 : 0)
  const point = f.height>0 ? (f.move==='dive'||f.move==='meteor' ? .35 : .09) : -clamp((-p.ankle[1]-22)/76)*.5
  shoe(c,p.ankle,ko ? -.8 : point,paint,far)
  bone(c,p.hip,p.rearKnee,11.5*size,8*size,ink,paint)
  bone(c,p.rearKnee,p.rearAnkle,9*size,7,ink,paint,boots ? 1 : 0,true)
  shoe(c,p.rearAnkle,ko ? -.55 : f.height>0 ? .57 : 0,paint,ink)
  bone(c,p.chest,p.hip,15*size,10*size,ink,paint,0,true)
  bone(c,p.chest,p.head,11*size,8*size,ink,paint)
  c.save()
  c.translate(...p.hip)
  c.rotate(atan2(p.hip[1]-p.chest[1],p.hip[0]-p.chest[0])-PI/2)
  c.scale(size,size)
  if(look?.outfit)garment(c,look.outfit,hypot(p.hip[0]-p.chest[0],p.hip[1]-p.chest[1])/size,fallen)
  patch(c,paint.shade,-12,-7, 12,-4, 11,1, -11,-1)
  patch(c,paint.mid,-10,-2, 12,-7, 12,-4, -11,0)
  if (hero && gear==='charm') {
    patch(c,'#ffd061', -8,-3, -3,3, -8,13, -13,2)
    patch(c,ink, -8,1, -6,3, -8,8, -10,3)
  }
  c.restore()
  if(costume)bossTorso(c,costume,p.chest,p.hip,size)
  else if (style!==0 && style!==1) {
    c.save()
    c.translate(...neck)
    c.rotate(p.tilt)
    c.scale(size,size)
    patch(c,paint.shade,-19,-7, 11,-9, 16,3, 6,16, -17,7)
    patch(c,paint.mid,-20,-7, 10,-6, 14,1, -9,7)
    patch(c,paint.bright,-21,-6, -4,-7, 7,-2, -13,-1)
    patch(c,paint.bright,-11,4, 10,1, 1,6)
    c.restore()
  }
  if(costume)bossHead(c,costume,p.head,p.tilt,ko,accent||windup>.3||streak>.8,turn,enraged)
  else {
    mask(c,p,paint,style,skin,ko,accent || windup>.3 || streak>.8,turn,f.hero)
    crest(c,p,f,hero?-1:rival,boss,paint)
    if(look?.head){
      c.save()
      c.translate(...p.head)
      c.rotate(p.tilt)
      headwear(c,look.head)
      c.restore()
    }
  }
  if(armed(f.hero)){
    drawWeapon(c,p,f,paint,look?.tool)
    fist(c,p.elbow,p.hand,paint,far,size)
  }
  bone(c,back,p.rearElbow,9.5*size,7*size,ink,paint,0,true)
  if(look?.outfit){
    c.save()
    c.translate(...back)
    c.rotate(atan2(p.rearElbow[1]-back[1],p.rearElbow[0]-back[0]))
    c.scale(size,size)
    sleeve(c,look.outfit)
    c.restore()
  }
  if(costume)bossShoulder(c,costume,back,p.tilt,size)
  else if (titan) {
    c.save()
    c.translate(...back)
    c.rotate(p.tilt*.5)
    patch(c,ink,-26,-6,-9,-17,8,-15,18,4,-1,16,-34,16)
    patch(c,glint,-26,-6,-9,-17,8,-15,14,-5,-13,-9)
    patch(c,paint.mid,-27,-4,15,-6,16,1,-29,6)
    for(const x of [-21,-7,7])disc(c,paint.glint,[x,-x*.12],2)
    c.restore()
  } else if (style===2 || boss) {
    c.save()
    c.translate(...back)
    c.scale(size,size)
    patch(c,ink,-19,-6, -4,-14, 9,-10, 9,5, -17,11)
    patch(c,glint,-19,-6, -4,-14, 9,-10, -4,-11)
    patch(c,paint.bright,-19,-4, 8,-8, -8,-4, -17,1)
    c.restore()
  }
  bone(c,p.rearElbow,p.rearHand,(titan?10:7.4)*size,(titan?11:8)*size,ink,paint,wraps)
  if(cuffs)wrist(c,cuffs,p.rearElbow,p.rearHand,size)
  fist(c,p.rearElbow,p.rearHand,paint,ink,size,open)
  if(f.hero==='seal'&&(f.mode==='idle'||casting(f)&&f.frame<moveData(f).startup)){
    const cast=casting(f)
    const paper=cast&&paperForms[f.move]
    const r=paper?7+f.frame*.41:cast?8+f.frame*.62:10
    const center=paper?offset(p.hand,13,-8):cast?between(p.hand,p.rearHand,.5):offset(p.hand,5,-23+sin(time*4)*3)
    c.save()
    c.translate(...center)
    if(paper){
      c.rotate(-.26)
      for(let i=f.move==='heavy'||f.move==='advanceKick'?2:0;i>=0;i--){
        c.save()
        c.rotate(-i*.53)
        patch(c,ink,-r*.7,5,-r*.7,-r*2.1,r*.7,-r*2.1,r*.7,5)
        patch(c,paint.glint,-r*.55,3,-r*.55,-r*1.95,r*.55,-r*1.95,r*.55,3)
        patch(c,paint.mid,-r*.45,-r,0,-r*1.75,r*.45,-r,0,1)
        if(look?.tool){c.translate(0,-r);stamp(c,look.tool,r*.54)}
        c.restore()
      }
    }else{
    c.rotate(reduced?0:time*1.6)
    for(let i=0;i<4;i++){
      c.rotate(PI/2)
      patch(c,ink,-r*.65,0,0,-r*1.65,r*.65,0,0,r*.2)
      patch(c,paint.bright,-r*.4,0,0,-r*1.45,r*.4,0,0,r*.2)
    }
    if(look?.tool)stamp(c,look.tool,r*1.1)
    else disc(c,paint.glint,[0,0],r*.46)
    }
    c.restore()
  }
  if(f.mode==='charge'){
    // Keep the core between both palms even at point-blank range, where
    // the other fighter can obscure the outer wind and dust.
    const k=f.meter/100,r=5+k*8
    c.translate(...(armed(f.hero)?weaponPose(f,p)!.tip:between(p.hand,p.rearHand,.5)))
    c.globalAlpha*=ease(f.frame/8)
    disc(c,paint.shade,[0,0],r+2)
    disc(c,paint.bright,[0,0],r)
    disc(c,paint.glint,[0,0],r*.6)
    if(!reduced)c.rotate(f.frame*.12)
    for(let i=0;i<3;i++){
      c.rotate(2*PI/3)
      patch(c,paint.glint,0,-r*.5,-2,-r,r*.45,-1.75*r,2,-r)
    }
  }
  c.restore()
}

const liveries:Palette[]=[
 {bright:'#ff9062',mid:'#df4331',shade:'#861631',glint:'#fff4ad'},
 {bright:'#ffdc54',mid:'#cf762c',shade:'#804437',glint:'#fff8cd'},
 {bright:'#dcabff',mid:'#8d56e7',shade:'#482371',glint:'#fff0ff'},
 {bright:'#ff779a',mid:'#ce2364',shade:'#74243e',glint:'#ffe9da'},
 {bright:'#adf7ff',mid:'#508dde',shade:'#282e79',glint:'#eefaff'},
 {bright:'#afff85',mid:'#44ae73',shade:'#245054',glint:'#ffffb8'},
 {bright:'#f6f5ff',mid:'#9ba4cb',shade:'#343355',glint:'#ffcb8a'}
]

function weaponPose(f:Fighter,p:Pose){
  if(p.weapon)return p.weapon
  if(!armed(f.hero)||f.mode==='throw'||f.mode==='caught'||f.mode==='attack'&&isThrow(f.move))return
  const staff=f.hero==='staff',length=staff?87:69
  const fallen=f.mode==='down'||f.mode==='ko'
  const angle=fallen?-3.05:f.mode==='idle'||f.mode==='walk'?(staff?-.85:-.62):f.mode==='charge'?-.55:-1.29
  return {angle,length,span:length,staff,attacking:false,tip:offset(p.hand,cos(angle)*length,sin(angle)*length)}
}
function drawWeapon(c:Ctx,p:Pose,f:Fighter,a:Palette,finish?:Motif){
  const weapon=weaponPose(f,p)
  if(!weapon)return
  const {length:l,angle,staff,attacking}=weapon
  c.save()
  c.translate(...p.hand)
  c.rotate(angle)
  if(staff){
    const tail=max(l-158,sin(angle)<-.01?(p.hand[1]-f.height+5)/-sin(angle):-158)
    patch(c,ink,tail,-5,l,-5,l,5,tail,5)
    patch(c,'#b57336',tail,-3,l,-3,l,3,tail,3)
    patch(c,'#ffda8a',tail,-3,l,-3,l,-1,tail,0)
    for(const x of [tail+1,l-15]){
      patch(c,a.bright,x,-5,x+14,-5,x+14,5,x,5)
      patch(c,a.glint,x,-5,x+14,-5,x+11,-2,x,-2)
    }
    for(let j=14;j<min(42,-tail);j+=7)patch(c,a.shade,-j,-5,4-j,-5,-j,5,-4-j,5)
    if(finish)finishWeapon(c,finish,true,l,tail)
  }else{
    patch(c,ink,-25,-4,8,-4,8,4,-25,4)
    patch(c,a.mid,-21,-2,4,-2,4,1,-21,1)
    patch(c,ink,4,-10,l*.55,-4,l*.84,-4,l+4,-3,l-8,9,l*.54,13,5,8)
    patch(c,'#f9f9ff',7,-7,l*.58,-1,l-1,0,l-11,7,l*.55,10,7,6)
    patch(c,a.mid,7,-6,l*.57,0,l-5,1,l*.58,5,7,2)
    patch(c,ink,5,-16,14,-14,11,18,3,13)
    patch(c,'#ffe399',7,-13,12,-12,10,14,5,12)
    if(finish)finishWeapon(c,finish,false,l,-25)
  }
  if(weapon.span>l){
    patch(c,a.bright,l-12,-7,weapon.span,0,l-12,7)
    patch(c,a.glint,l,-3,weapon.span,0,l,3)
  }
  if(attacking&&Math.abs(f.frame-moveData(f).startup)<5)disc(c,a.glint,[weapon.span,0],4)
  c.restore()
}

// Chapter crests are rigidly attached to the head. Wide-brimmed rain hats,
// antlers, kiln fins, bells, lotus leaves, court boards and a broken halo.
function crest(c:Ctx,p:Pose,f:Fighter,id:number,boss:boolean,a:Palette){
  if(id>=0&&id<4)return
  const shape=boss?actIndex(id)-3:id>=4?(id*3+actIndex(id))%7:
    f.hero==='staff'?0:f.hero==='crane'?4:f.hero==='lock'?2:f.hero==='blade'?3:-1
  if(shape<0)return
  c.save()
  c.translate(...p.head);c.rotate(p.tilt)
  if(!boss)c.scale(.8,.8)
  if(shape===0){
    patch(c,ink,-58,-7,-6,-44,54,-6,2,-8)
    patch(c,a.mid,-48,-11,-6,-39,43,-11,4,-17)
    patch(c,a.glint,-60,-7,-6,-19,56,-6,2,-13)
    patch(c,a.bright,-26,-10,-36,42,-15,16)
  }else if(shape===1){
    for(const s of [-1,1]){
      c.save();c.scale(s,1)
      patch(c,ink,8,-11,26,-38,25,-58,35,-34,51,-48,43,-25,13,-3)
      patch(c,a.bright,12,-8,29,-40,30,-26,46,-39,39,-27)
      c.restore()
    }
  }else if(shape===2){
    for(let i=0;i<4;i++){
      const x=-28+i*11
      patch(c,ink,x-15,-38-i*4,x+7,-22,x+8,-10,x,-10)
      patch(c,a.bright,x-13,-36-i*4,x+3,-21,x+1,-14)
    }
    patch(c,a.mid,-24,-17,24,-17,20,-8,-20,-6)
  }else if(shape===3){
    patch(c,ink,-37,-10,-17,-36,0,-45,17,-36,35,-11)
    patch(c,a.mid,-37,-10,0,-36,35,-11,0,-18)
    for(const x of [-34,-27,29]){
      const y=x===-27?29:15
      patch(c,a.glint,x,-12,x+2,-12,x+2,y,x,y)
      disc(c,a.bright,[x,y],5)
    }
  }else if(shape===4){
    for(let i=0;i<5;i++){
      c.save();c.rotate((i-2)*.59)
      patch(c,ink,-12,-19,0,-52,12,-19,0,-9)
      patch(c,i%2?a.mid:a.bright,-8,-20,0,-46,6,-25,0,-14)
      c.restore()
    }
  }else if(shape===5){
    patch(c,ink,-24,-13,-28,-42,12,-46,19,-14)
    patch(c,a.mid,-56,-37,36,-47,42,-39,-52,-30)
    patch(c,a.glint,-3,-38,5,-30,-2,-21,-9,-29)
  }else{
    c.lineWidth=6;c.strokeStyle=a.bright
    for(let i=0;i<5;i++){
      c.beginPath();c.arc(-7,-7,37,i*1.26,i*1.26+1.05);c.stroke()
    }
  }
  if(boss){
    patch(c,a.mid,-21,2,6,11,23,7,9,25,-12,18)
    patch(c,a.glint,-21,2,7,10,23,7,9,15)
    if(f.hp<=f.maxHp/2)for(let i=0;i<3;i++)patch(c,a.glint,-12,-4-i*7,-78+i*9,-35-i*10,-32,-7-i*7)
  }
  c.restore()
}
