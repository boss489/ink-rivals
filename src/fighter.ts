// Feet, fist and torso keyframes are authored in fight-space units. Positive X
// is always forward. The simulation owns facing, contact and all frame counts.
import { MOVES } from './combat'
import type { Fighter, Gear, Move, Skin } from './types'

type Point = [number, number]
type Pose = {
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
const chamber: Record<Move,Pose> = {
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
const impact: Record<Move, Pose> = {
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
const inside: Record<Move, Pose> = {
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
function swingFoot(from: Pose, to: Pose, p: Pose, t: number, fold=0): Point {
  const ax = from.ankle[0]-from.knee[0], ay = from.ankle[1]-from.knee[1]
  const bx = to.ankle[0]-to.knee[0], by = to.ankle[1]-to.knee[1]
  const angle = mix(atan2(ay,ax),atan2(by,bx),t)+fold
  const length = mix(hypot(ax,ay),hypot(bx,by),t)
  const foot = offset(p.knee,cos(angle)*length,sin(angle)*length)
  foot[1] = min(-7,foot[1])
  return foot
}
function animation(f: Fighter, rival: number, time: number, distance: number, targetLow = false) {
  const tick = f.frame
  const beat = time*4.6 + f.id*2
  const bob = sin(beat)*2 + sin(beat*2)*.6
  const stance = f.id === 0 ? ready : [ready,rush,shell,king][rival] || ready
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
      const stepTime = 12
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
      stride.ankle = offset(idle.ankle,step*span,-toe*11)
      stride.rearAnkle = offset(idle.rearAnkle,-step*span,-heel*11)
      stride.knee = offset(idle.knee,step*span*.22,-toe*5+bend+step*9)
      stride.rearKnee = offset(idle.rearKnee,-step*span*.64,-heel*6+bend-step*4)
      for (const j of ['chest','head','rearHand','hand','elbow','rearElbow','hip'] as const) {
        stride[j] = offset(idle[j],direction*(j === 'hip' ? 2 : 6),bend)
      }
      stride.hand = offset(stride.hand,-step*6,step*3)
      stride.rearHand = offset(stride.rearHand,step*4,-step*2)
      p = tween(idle,stride,reach)
      speed = direction*.32
      break
    }
    case 'attack': {
      const { startup,active,recovery,reach } = MOVES[f.move]
      const m = f.move
      const air = m==='airKick' || m==='dive'
      const leg = m==='kick' || m==='heavy' || air
      const charged = m === 'special' || m === 'smash'
      const end = startup+active
      const swing = ease((tick-startup)/(charged || m==='sweep' ? 5 : 4)+1)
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
      const target = tween(inside[m],impact[m],(distance-67)/(reach-67))
      if (m==='heavy') {
        // The heel drops through the standing guard to the crouching guard.
        const drop = targetLow ? 1 : ease((tick-startup+1)/4)
        target.knee = offset(target.knee,2*drop,17*drop*ease((distance-85)/50))
        target.ankle = offset(target.ankle,0,max(0,-82-target.ankle[1])*drop)
      }
      if (m==='kick') {
        const fold = sin(PI*clamp((distance-67)/(reach-67)))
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
      }
      speed = -ease(tick/3)+ease(tick/12)
      break
    case 'stunned':
      p = tween(stun,idle,ease((tick-22)/12))
      p.head = offset(p.head,cos(beat*2)*4,bob)
      break
    case 'ko': {
      const air = pose(
        [-8,-48],[-44,-72],[-67,-88], [21,-22],[40,-9],[29,-56],[68,-39],
        [-73,-48],[-51,-23], [-17,-95],[-3,-122], -.72)
      const floor = pose(
        [-6,-12],[-48,-16],[-76,-20], [34,-10],[70,-8],[23,-35],[53,-8],
        [-79,-9],[-112,-10], [-22,-24],[12,-15], -1.14)
      const reel = tween(idle,stagger,ease((tick+1)/4))
      const impact = clamp((tick-11)/12)**2*(1-ease(f.height/44))
      p = tween(tween(reel,air,ease((tick-3)/8)),floor,impact)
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
  if (f.height<=0 && f.mode!=='ko' && distance<215) {
    // Pull the planted lead foot in during a clinch so opposing shoes never
    // pass through each other. Exclude the lifted foot during kick contact.
    const sweeping = f.mode==='attack' && f.move==='sweep'
    const planted = sweeping ? 1-ease((tick-9)/4)*(1-ease((tick-23)/9)) : ease((p.ankle[1]+44)/21)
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

function disc(c: Ctx, color: string, point: Point, r: number) {
  c.fillStyle = color
  c.beginPath()
  c.arc(...point,r,0,PI*2)
  c.fill()
}
function patch(c: Ctx, color: string, ...path: number[]) {
  c.beginPath()
  c.moveTo(path[0],path[1])
  for (let k=2; k<path.length; k+=2) c.lineTo(path[k],path[k+1])
  c.closePath()
  c.fillStyle = color
  c.fill()
}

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

function fist(c: Ctx, elbow: Point, hand: Point, paint: Palette, color: string, size: number) {
  c.save()
  c.translate(...hand)
  c.rotate(atan2(hand[1]-elbow[1],hand[0]-elbow[0]))
  c.scale(size,size)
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

function mask(c: Ctx, p: Pose, a: Palette, style: number, skin: Skin,
              knocked: boolean, charged: boolean, turn: number) {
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
  if (boss) {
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
const strokes: Record<Move,[number,number,number,number]> = {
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
function swipe(c: Ctx, p: Pose, a: Palette, f: Fighter, opacity: number, reduced: boolean) {
  const m = f.move
  const [angle,length,bend,width] = strokes[m]
  const [x,y] = m==='kick' || m==='heavy'
    ? between(p.ankle,p.knee,ease((p.ankle[1]-p.knee[1])/34))
    : m==='sweep' || m==='airKick' || m==='dive' ? p.ankle
    : m==='jab' ? p.hand : p.rearHand
  const age = f.frame-MOVES[m].startup
  const growth = clamp((age+4)/4)
  c.save()
  c.globalAlpha *= opacity*(reduced ? .63 : 1)
  c.translate(x+6,y)
  // Shorten the arc to the available distance above the floor, especially
  // on a rising fist that first hits a crouching opponent.
  const span = m==='uppercut' ? 140 : m==='airKick' ? 94 : m==='heavy' ? 88 : 0
  if (span && f.height-y<span) c.scale(1,(f.height-y)/span)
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

export function drawFighter(c: Ctx, f: Fighter, rival: number, skin: Skin,
                            time: number, gear: Gear = 'none', distance = Infinity,
                            reduced = false, targetLow = false): void {
  const style = f.id===0 ? -1 : rival
  const boss = style===3, hero = style<0
  const paint = palettes[hero ? skin : boss ? 'boss' : 'rival']
  const { p, speed, streak, windup, turn } = animation(f,rival,time,distance,targetLow)
  const size = boss ? 1.29 : style===2 ? 1.15 : style===1 ? .91 : 1
  const front = offset(p.chest,p.twist,3), back = offset(p.chest,-p.twist,3)
  const neck = between(p.chest,p.head,.36)
  const accent = f.meter >= 100
  const ko = f.mode==='ko'
  const wraps = hero && gear==='wraps' || boss || style===2 ? 2 : 1
  const boots = hero && gear==='boots' || style===1
  c.save()
  c.scale(f.face,1)
  if (streak) swipe(c,p,paint,f,streak,reduced)
  if (windup) {
    const pulse = sin(f.frame*1.7)
    const r = (17+windup*16+pulse*3)*size
    c.save()
    c.translate(...p.rearHand)
    c.globalAlpha *= windup*.8
    disc(c,paint.mid,[0,0],r*.66)
    c.strokeStyle = paint.bright
    c.lineWidth = 3
    for (let i=0;i<3;i++) {
      c.rotate(PI*2/3)
      c.beginPath()
      c.arc(0,0,r,f.frame*.14,f.frame*.14+1.6)
      c.stroke()
    }
    c.restore()
  }
  if (style!==2) tails(c,style===1 || style===0 ? offset(p.head,-16,-6) : neck,
    paint,time*7+f.id,speed,ko && f.frame>17,boss ? 1.4 : style===0 ? .54 : 1,
    -f.vy*.035+turn*.56)
  // Far arm and leg are lighter than their near counterparts to separate
  // intersecting silhouettes even when the guard is closed.
  bone(c,front,p.elbow,9*size,6.5*size,far,paint)
  bone(c,p.elbow,p.hand,7*size,8*size,far,paint,wraps)
  fist(c,p.elbow,p.hand,paint,far,size)
  bone(c,p.hip,p.knee,11*size,8*size,far,paint)
  bone(c,p.knee,p.ankle,9*size,7,far,paint,boots ? 1 : 0)
  const point = f.height>0 ? (f.move==='dive' ? .35 : .09) : -clamp((-p.ankle[1]-22)/76)*.5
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
  patch(c,paint.shade,-12,-7, 12,-4, 11,1, -11,-1)
  patch(c,paint.mid,-10,-2, 12,-7, 12,-4, -11,0)
  if (hero && gear==='charm') {
    patch(c,'#ffd061', -8,-3, -3,3, -8,13, -13,2)
    patch(c,ink, -8,1, -6,3, -8,8, -10,3)
  }
  c.restore()
  if (style!==0 && style!==1) {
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
  mask(c,p,paint,style,skin,ko,accent || windup>.3 || streak>.8,turn)
  bone(c,back,p.rearElbow,9.5*size,7*size,ink,paint,0,true)
  if (style===2 || boss) {
    c.save()
    c.translate(...back)
    c.scale(size,size)
    patch(c,ink,-19,-6, -4,-14, 9,-10, 9,5, -17,11)
    patch(c,glint,-19,-6, -4,-14, 9,-10, -4,-11)
    patch(c,paint.bright,-19,-4, 8,-8, -8,-4, -17,1)
    c.restore()
  }
  bone(c,p.rearElbow,p.rearHand,7.4*size,8*size,ink,paint,wraps)
  fist(c,p.rearElbow,p.rearHand,paint,ink,size)
  c.restore()
}
