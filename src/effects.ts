import {stamp} from './wardrobe-art'
import type {Motif} from './wardrobe'
import {paper,sealFlight,type Seal} from './seals'
import {superBeat,supers} from './supers'
import {isThrow} from './direction'
import {force,kick,type Contact as Burst} from './impact'
import {moveData} from './combat'
import {arts,heroes,type Hero} from './roster'
import type {Fighter,HitEvent,Move} from './types'

type Pen=CanvasRenderingContext2D
const {PI,sin,cos,max,min}=Math
const TAU=2*PI, ink='#130e26', ivory='#fffbd6'
const mix=(x:number)=>max(0,min(1,x))
const moves:Record<Move,{angle:number,tint:string,size:number}>={
  sealShot:{angle:0,tint:'#ff67cb',size:1.02},
  sealLow:{angle:-.1,tint:'#ff90d5',size:1.08},
  dashDrive:{angle:-.23,tint:'#63fadc',size:1.18},
  dashCheck:{angle:.12,tint:'#ffcb73',size:1.13},
  clinch:{angle:1.51,tint:'#ffc069',size:1.26},
  advancePalm:{angle:-.07,tint:'#8effd6',size:1.08},
  advanceKick:{angle:1.16,tint:'#ffe48a',size:1.22},
  retreatHook:{angle:.08,tint:'#a9e8ff',size:1.2},
  retreatKick:{angle:-.52,tint:'#e8adff',size:1.23},
  pushThrow:{angle:.09,tint:'#ffd473',size:1.28},
  reverseThrow:{angle:1.12,tint:'#9effde',size:1.35},
  tripThrow:{angle:1.41,tint:'#ffb174',size:1.19},
  airGrab:{angle:1.54,tint:'#ffbc59',size:1.38},
  grab:{angle:1.39,tint:'#ffac55',size:1.17},
  signature:{angle:-.38,tint:'#ffe786',size:1.12},
  lowHook:{angle:-.57,tint:'#8afbc1',size:.85},
  heel:{angle:1.15,tint:'#ff9743',size:1.21},
  soar:{angle:-1.24,tint:'#6af5ff',size:1.18},
  eject:{angle:-.05,tint:'#ffab50',size:1.31},
  nova:{angle:1.24,tint:'#ffe65b',size:1.47},
  skyPalm:{angle:.75,tint:'#a4eaff',size:.92},
  skyFall:{angle:1.3,tint:'#ffc476',size:1.18},
  airTrio:{angle:.36,tint:arts.wheel.color,size:1.17},
  airVault:{angle:-1.21,tint:arts.vault.color,size:1.19},
  airMeteor:{angle:1.34,tint:arts.meteor.color,size:1.39},
  flurryEnd:{angle:-.08,tint:arts.flurry.color,size:1.29},
  slideEnd:{angle:-1.12,tint:arts.slide.color,size:1.19},
  rush:{angle:-.09,tint:arts.rush.color,size:1},
  rise:{angle:-1.46,tint:arts.rise.color,size:1.11},
  quake:{angle:-1.12,tint:arts.quake.color,size:1.16},
  reel:{angle:PI,tint:arts.reel.color,size:.87},
  wheel:{angle:.33,tint:arts.wheel.color,size:1.05},
  palm:{angle:.05,tint:arts.palm.color,size:1.03},
  counter:{angle:-.63,tint:arts.counter.color,size:1.24},
  vault:{angle:.54,tint:arts.vault.color,size:1},
  pierce:{angle:.01,tint:arts.pierce.color,size:1.2},
  slide:{angle:-.13,tint:arts.slide.color,size:.88},
  flurry:{angle:-.14,tint:arts.flurry.color,size:.79},
  meteor:{angle:1.04,tint:arts.meteor.color,size:1.29},
  jab:{angle:-.13,tint:'#7dfff0',size:.79},
  cross:{angle:.12,tint:'#6fceff',size:.93},
  kick:{angle:-.32,tint:'#d0ff68',size:1.13},
  heavy:{angle:-.45,tint:'#ffb436',size:1.18},
  sweep:{angle:-.05,tint:'#ffcd3c',size:.98},
  uppercut:{angle:-1.24,tint:'#bc81ff',size:1.07},
  airKick:{angle:.53,tint:'#7fecff',size:1},
  dive:{angle:1.02,tint:'#ff8041',size:1.12},
  special:{angle:-.09,tint:'#ffcf32',size:1.32},
  smash:{angle:.17,tint:'#ff2f62',size:1.32}
}

function ray(c:Pen,color:string,x:number,y:number,dx:number,dy:number,width:number){
  const w=width/(Math.hypot(dx,dy)||1)
  c.fillStyle=color
  c.beginPath()
  c.moveTo(x-dy*w,y+dx*w)
  c.lineTo(x+dx,y+dy)
  c.lineTo(x+dy*w,y-dx*w)
  c.lineTo(x+dx*.22,y+dy*.22)
  c.fill()
}
function arc(c:Pen,color:string,r:number,thick:number,a:number,span:number){
  c.beginPath()
  c.arc(0,0,r,a,a+span)
  c.arc(0,0,max(1,r-thick),a+span,a,true)
  c.closePath()
  c.fillStyle=color
  c.fill()
}

// A single burst is entirely determined by the contact event and age. No
// individual particle objects, offscreen blur or full-screen flash is needed.

function dust(c:Pen,e:Burst,accent:string,reduced:boolean){
  const t=e.age/23
  if(t>=1)return
  const land=e.kind==='land'
  c.save()
  c.translate(e.x,0)
  c.globalAlpha=(1-t)**2*(reduced?.42:.85)
  const spread=(land?62:41)*Math.sqrt(t+.1)
  c.save()
  c.scale(1,.15)
  arc(c,accent,spread*1.6,5,0,TAU)
  c.restore()
  for(const dir of [-1,1]){
    c.save()
    c.scale(dir,1)
    for(let i=0;i<(reduced?3:8);i++){
      const x=spread*(.34+i*.21),y=-sin(t*PI)*((i*7)%13+4)
      ray(c,i%2?'#ffe4ac':ink,x,y,20+t*12,-(i%4)*6,(4-i*.3)*(1-t))
      c.fillStyle=i%2?ink:ivory
      c.fillRect(x,-6-t*(28+i*3)+t*t*23,3,2)
    }
    c.restore()
  }
  c.restore()
}

// Ground effects remain anchored to the floor while the fighters move.
function rupture(c:Pen,e:Burst,accent:string,reduced:boolean){
  const t=e.age
  const scale=e.move==='nova'?1.18:1
  const life=mix((94-t)/37)
  const extent=Math.sqrt(mix((t+1)/9))
  c.save()
  c.translate(e.x,1)
  c.scale(scale,scale)
  c.save()
  c.scale(extent,extent*.23)
  c.globalAlpha=life*.92
  c.fillStyle=ink
  c.beginPath()
  c.ellipse(0,0,62,54,0,0,TAU)
  c.fill()
  for(let i=0;i<12;i++){
    const length=85+(i*29)%83, bend=(i%2?1:-1)*(10+i%3*6)
    c.rotate(TAU/12)
    c.beginPath()
    c.moveTo(25,-12)
    c.lineTo(67,bend-9)
    c.lineTo(93,-5)
    c.lineTo(length,bend)
    c.lineTo(94,6)
    c.lineTo(70,bend+10)
    c.lineTo(45,16)
    c.fill()
    if(t<34){
      c.globalAlpha=(1-t/34)*.94
      ray(c,i%3?accent:ivory,63,bend,length-63,-bend*.4,7)
      c.globalAlpha=life*.92
    }
  }
  c.restore()
  if(!reduced&&t<31){
    const a=t/31,r=54+Math.sqrt(a)*223
    c.save()
    c.scale(1,.16)
    c.globalAlpha=(1-a)**1.35
    arc(c,ink,r+6,21,0,TAU)
    arc(c,accent,r,13,0,TAU)
    arc(c,ivory,r-6,5,0,TAU)
    c.restore()
    // A low splintered crown grows out from the floor, not the airborne
    // hit point. Its two halves leave the falling silhouette clear.
    if(t<17){
      c.save()
      c.globalAlpha=mix(1-t/17)
      for(const side of [-1,1]){
        c.save()
        c.scale(side,1)
        const x=48+t*4
        const height=(e.move==='nova'?117:83)*extent
        for(let j=0;j<3;j++){
          const h=height*(1-.3*j)
          ray(c,ink,x+22*j,0,32+j*22,-h,19-j*3)
          ray(c,j===1?ivory:accent,x+22*j,0,28+j*22,-h*.92,9)
        }
        c.restore()
      }
      c.restore()
    }
    // Pieces follow ballistic arcs. No allocation or random numbers per grain.
    c.globalAlpha=1-a*a
    for(let i=0;i<24;i++){
      const direction=i%2?1:-1, k=(i*7)%19
      const x=direction*(12+(k*11+28)*Math.sqrt(a))
      const y=-(40+(i*43)%91)*a*(1-a)*3
      const w=2+i%5
      ray(c,ink,x,y,direction*14,w*2,w)
      ray(c,i%3?ivory:accent,x,y-1,direction*10,w,w*.46)
      ray(c,i%3?accent:'#ffd596',x*.9,0,direction*24,y*.62,w*.76)
    }
  }
  c.restore()
}

// The fighter remains silhouetted in front of this pool and its rising edges.
function gather(c:Pen,f:Fighter,accent:string,reduced:boolean){
  const k=mix(f.meter/100)
  const t=reduced?0:f.frame
  const radius=60+k*24
  const strength=(.59+k*.33)*mix((f.frame+2)/9)
  c.save()
  c.translate(f.x,0)
  c.globalAlpha=strength*(reduced?.6:1)
  c.save()
  c.scale(1,.16)
  arc(c,ink,radius+12,16,0,TAU)
  arc(c,accent,radius+8,8,0,TAU)
  for(let i=0;i<3;i++)arc(c,ivory,radius+17,4,t*.081+i*TAU/3,1.41)
  c.restore()
  for(const dir of [-1,1]){
    c.save()
    c.scale(dir,1)
    for(let i=0;i<(reduced?1:3);i++){
      const x=radius-i*13,h=-(126+k*42+i*6),w=sin(t*.17+i*2+dir)*9
      c.fillStyle=reduced?accent:i===0?ink:i===1?accent:ivory
      c.beginPath()
      c.moveTo(15,-3)
      c.bezierCurveTo(x+8,-11,x+w+21,-57,x*.43+w,h)
      c.quadraticCurveTo(x+w,-60,x-3,-60)
      c.lineTo(x+5,-83)
      c.quadraticCurveTo(x-20,-16,15,-3)
      c.fill()
    }
    if(!reduced)for(let i=0;i<9;i++){
      const a=((t+17*i+dir*3+60)%53)/53
      const x=radius+21+(i*17%23)-54*a*a
      ray(c,i%3?accent:ivory,x,-a*131,-11*a,-(1-a)*39,1+2*(1-a))
      if(i<4)ray(c,i%2?ink:ivory,radius+49*a,-a*13,31*(1-a),-a*9,3*(1-a))
    }
    c.restore()
  }
  c.restore()
}

function slipstream(c:Pen,f:Fighter,accent:string){
  const speed=mix((Math.abs(f.vy)-4)/12)
  if(!speed)return
  c.save()
  c.globalAlpha=speed*.73
  c.translate(f.x,-f.height-67)
  c.scale(f.face,Math.sign(f.vy))
  for(let i=0;i<11;i++){
    const x=(i*49)%132-66, y=(i*31+f.frame*9)%96-53
    const length=55+(i*57)%128
    ray(c,i%4===0?ivory:i%3===1?accent:ink,x,y,-f.velocity*f.face*4,length,1.6+i%3)
  }
  c.restore()
}

const signatureAngle:Record<Hero,number>={seal:0,crane:-.42,lock:.14,staff:.2,blade:-1,ink:-.17,swift:-.23,titan:1.1,reed:-.1,kite:-1.17}
const specialAngle:Record<Hero,number>={seal:0,crane:-.6,lock:-.2,staff:-.12,blade:.63,ink:-.09,swift:-.19,titan:1.31,reed:-.07,kite:1.06}
function direction(e:Burst,hero:Hero){
  if(e.kind==='wall'||e.kind==='breach')return 0
  if(e.kind==='crash')return PI/2
  if(e.angle!==undefined)return e.angle
  if(e.move==='skyPalm'&&e.y<-220)return -.9
  if(e.move==='signature')return signatureAngle[hero]
  if(e.move==='special')return specialAngle[e.target?hero:'ink']
  if(e.move==='airTrio')return [.36,-.51,1.14][e.phase??0]??1.14
  if(e.move==='airVault')return e.phase===1?-.44:-1.21
  if(e.move==='airMeteor')return e.phase===1?1.34:-.62
  return moves[e.move].angle
}

// A curved ink stroke with a split tip, drawn in the strike's local axes.
function slash(c:Pen,color:string,reach:number,width:number,curve:number){
  c.fillStyle=color
  c.beginPath()
  c.moveTo(0,0)
  c.quadraticCurveTo(reach*.26,-width+curve,reach,curve)
  c.lineTo(reach*.58,curve*.78)
  c.lineTo(reach*.76,curve+width*.17)
  c.quadraticCurveTo(reach*.24,width+curve,0,0)
  c.fill()
}

// A guard absorbs the force on a curved plate. A parry opens outward
// along a sharp diagonal. Both stay readable without trails or camera kick.
function shield(c:Pen,e:Burst,reduced:boolean){
  const parry=e.kind!=='guard', age=e.age
  const progress=Math.sqrt(mix(age/(parry?17:11)))
  const r=42+progress*(parry?49:19)
  const tint=parry?'#ffdf52':'#65dfff'
  c.globalAlpha=mix((parry?20-age:14-age)/8)
  c.save()
  c.scale(parry?.83:.6,1)
  const start=parry?.05:PI*.57, span=parry?PI*.84:PI*.86
  for(let i=0;i<(parry?2:1);i++){
    arc(c,ink,r+5,14,start,span)
    arc(c,tint,r+2,8,start,span)
    arc(c,ivory,r,3,start,span*.94)
    if(!reduced)arc(c,tint,r+10,2,start+.28,span*.71)
    c.rotate(PI)
  }
  c.restore()
  if(parry){
    c.rotate(-1.03)
    const length=(reduced?70:130)*(1-mix((age-4)/12))
    for(let i=0;i<2;i++){
      ray(c,ink,-7,0,length+14,0,13)
      ray(c,tint,-7,0,length+10,0,10)
      ray(c,ivory,-3,0,length,0,5)
      ray(c,ivory,0,0,0,39,6)
      c.rotate(PI)
    }
  }else{
    const x=-r*.54
    for(let i=-1;i<=1;i++)ray(c,ivory,x,i*7,-25,i*16,3)
    arc(c,ivory,21,5,PI*.57,PI*.86)
  }
}

function impact(c:Pen,e:Burst,accent:string,reduced:boolean,hero:Hero,behind=false){
  const t=e.age,move=moves[e.move]
  if(t>=23||e.kind==='dodge')return
  const wall=e.kind==='wall'
  const block=e.kind==='guard'||e.kind==='parry'||e.kind==='tech'
  const power=force(e)
  const strong=power>=5
  if(behind&&(e.superHero||block||!strong||e.weapon&&!e.finish&&power<8))return
  const counter=e.counter||e.kind==='break'||e.move==='counter'
  const tint=e.finish?'#ff522d':counter?'#ff582b':wall?'#ffdc83':move.tint
  const color=counter?'#ffed65':accent
  const factor=(wall?1.04:block?1:strong?min(1.13,move.size):move.size)*(reduced?.77:1)
  const hold=strong?4:2
  const age=max(0,t-hold)
  const fade=mix(1-age/(strong?18:11))
  if(!fade)return
  c.save()
  c.translate(e.x,e.y)
  c.scale((e.dir??(e.target?1:-1))*factor,factor)
  if(e.kind==='catch'){
    c.globalAlpha=fade
    for(let i=0;i<4;i++){
      const a=i*PI/2+.13
      arc(c,ink,43-t,9,a,1.31)
      arc(c,'#ffd458',41-t,5,a,1.14)
      ray(c,ivory,cos(a)*(33-t),sin(a)*(33-t),cos(a)*17,sin(a)*17,3)
    }
  }else if(block)shield(c,e,reduced)
  else{
    const angle=direction(e,hero)
    const vertical=Math.abs(sin(angle))>.75
    c.rotate(angle)
    const swell=1+min(t,hold)*.035
    c.scale(swell,swell)
    if(behind){
      // Keep the broadest strokes behind silhouettes. Darken a *local*
      // patch of scenery for decisive blows without flashing the screen.
      c.globalAlpha=fade**2
      const radius=87+power*11
      const shade=c.createRadialGradient(0,0,12,0,0,radius)
      shade.addColorStop(0,'#140c27b8')
      shade.addColorStop(.55,power>=7?'#170c2999':'#240e2d66')
      shade.addColorStop(1,'#140f2400')
      c.fillStyle=shade
      c.fillRect(-radius,-radius,radius*2,radius*2)
      const length=(vertical?66:91)+power*(vertical?6:10)
      c.globalAlpha*=.88
      for(const s of [-1,1]){
        c.save()
        c.scale(wall?-1:1,s)
        // Leave a gap around the defender's head. The distant brush
        // comes apart first, then the short contact mark.
        c.scale(1+age*.025,.86)
        slash(c,ink,length,36,length*.26)
        slash(c,tint,length*.91,19,length*.25)
        slash(c,ivory,length*.96,7,length*.23)
        ray(c,color,0,0,length*.73,12,6)
        ray(c,ink,0,0,length*.86,length*.57,8)
        if(e.finish||counter)ray(c,'#ff652f',0,0,-length*.85,length*.14,12)
        c.restore()
      }
      c.save()
      c.scale(.67,1)
      const r=53+Math.sqrt(t+1)*11+age*2.5
      for(let i=0;i<3;i++){
        const start=i*TAU/3+.28+t*.058
        arc(c,ink,r+6,10,start,1.75)
        arc(c,tint,r+4,6,start,1.54)
        arc(c,ivory,r+1,3,start,1.13)
        if(power>=7)arc(c,color,r*1.26,4,start-.4,1.09)
      }
      c.restore()
    }else{
      // The short, hard contact remains planted for the first frames
      // of hitstop. On release only the broken tips carry momentum.
      c.globalAlpha=fade
      const n=reduced?3:e.weapon?5:strong?12:6
      for(let i=0;i<n;i++){
        const a=(i%2?1:-1)*(.28+(i*19%35)*.046)
        const u=cos(a)*(wall?-1:1),v=sin(a)
        const d=24+Math.sqrt(t+.1)*(i*13%22+5)+age*3
        const x=d*u,y=d*v+t*t*.04
        const len=(10+i*7%19)*fade
        ray(c,ink,x,y,u*len,v*len,4*fade)
        ray(c,i%3?tint:ivory,x,y,u*len*1.25,v*len*1.25,2*fade)
      }
      if(e.weapon==='blade'){
        const len=31+age*2
        ray(c,ink,-len*.38,0,len*1.65,0,7*fade)
        ray(c,'#fff8da',-len*.38,0,len*1.65,0,3*fade)
        if(e.phase)ray(c,'#ffd7a8',0,-23,0,46,3*fade)
      }
      if(e.weapon==='staff'||e.move==='cross'||e.move==='lowHook'){
        // A compressed chest hit sends a short, almost circular ripple.
        const radius=29+Math.sqrt(t+1)*9
        arc(c,ink,radius,7,-1.38,2.78)
        arc(c,tint,radius-1,4,-1.38,2.78)
      }
      const compression=1-mix(age/(strong?7:4))
      if(compression>0){
        const size=(e.weapon?.31:wall?.65:strong?.76:.84)*compression
        c.scale(size,size)
        const span=strong?51:power===3?42:33
        for(let i=0;i<(strong?7:5);i++){
          const a=i*TAU/(strong?7:5)+.04
          const len=i===0?span*1.53:span*(i%2?.67:.97)
          const x=len*cos(a),y=len*sin(a)
          ray(c,ink,0,0,x*1.08,y*1.08,16)
          ray(c,i%2?color:tint,0,0,x,y,12)
          ray(c,ivory,0,0,x*.86,y*.86,7)
        }
        ray(c,'#fff',-span*.75,0,span*1.89,0,8)
        ray(c,'#fff',-3,span*.52,8,-span,8)
      }
    }
  }
  c.restore()
}
// Painted behind both fighters, anchored at the sampled fist. The floor
// remains y=0 even for a delayed hit on a crouching or falling opponent.
// The head, petals and wake use the same live simulation sample. No
// wall-clock phase can move a projectile during stop or while paused.
function blossom(c:Pen,r:number,angle:number,color:string){
  c.save()
  c.rotate(angle)
  for(let i=0;i<8;i++){
    c.rotate(PI/4)
    const l=i%2?r*.7:r
    for(const [fill,k,w] of [[ink,1,.27],[color,.93,.21],[ivory,.73,.08]] as const){
      c.fillStyle=fill
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(l*.48,l*w)
      c.lineTo(l*k,0)
      c.lineTo(l*.48,-l*w)
      c.fill()
    }
  }
  c.fillStyle=ivory
  c.fillRect(-r*.13,-r*.13,r*.26,r*.26)
  c.restore()
}
export function drawSeal(c:Pen,s:Seal,reduced:boolean,motif?:Motif){
  const special=s.move==='special',low=s.move==='sealLow'
  const color=heroes.seal.color,t=s.age
  const length=min(t*sealFlight[s.move].speed,special?185:102)
  c.save()
  c.translate(s.x,-s.height)
  c.scale(s.dir,1)
  const sheet=paper(s.move)
  if(sheet){
    const broad=s.move==='heavy'||s.move==='advanceKick'
    const r=broad?19:12
    c.rotate(-Math.atan2(sheet.dy,sheet.speed))
    for(let i=-1;i<=1;i++){
      const y=i*r*.53
      ray(c,i?color:ink,0,y,-length*(i?.7:1),i*3,i?3:8)
    }
    if(broad)arc(c,color,r+5,3,t*.24,PI*1.55)
    c.rotate(reduced?0:sin(t*.7)*.21)
    c.fillStyle=ink;c.fillRect(-r-2,-r*.64-2,2*r+4,r*1.28+4)
    c.fillStyle=ivory;c.fillRect(-r,-r*.64,2*r,r*1.28)
    c.fillStyle=color;c.fillRect(-r,-r*.64,r*.3,r*1.28)
    c.rotate(PI/4)
    c.fillStyle=ink;c.fillRect(-r*.43,-r*.43,r*.86,r*.86)
    c.fillStyle=color;c.fillRect(-r*.24,-r*.24,r*.48,r*.48)
    if(motif)stamp(c,motif,r*.61)
    c.restore()
    return
  }
  if(length){
    for(let i=-1;i<=1;i++){
      const y=i*(special?23:9)
      ray(c,i?color:ink,0,0,-length,y,i?4:special?17:9)
      ray(c,i?ivory:color,0,0,-length*.85,y,i?1:special?10:4)
    }
    if(!reduced)for(let j=0;j<9;j++){
      const x=(j*23+t*5)%length
      ray(c,j%3?ivory:color,-x,sin(j+t*.33)*(special?27:13),-10,3,2)
    }
  }
  if(special){
    for(let i=0;i<6;i++){
      const a=i*PI/3+(reduced?0:t*.2)
      c.save()
      c.translate(23*cos(a),34*sin(a))
      blossom(c,12,a,color)
      c.restore()
    }
    arc(c,ivory,34,2,t*.13,PI*1.6)
  }
  if(low)c.scale(1.24,.78)
  blossom(c,special?32:22,reduced?0:t*.23,color)
  if(motif)stamp(c,motif,special?14:10)
  c.restore()
}
function sealEffect(c:Pen,b:Burst,reduced:boolean){
  const t=b.age,launch=b.seal==='launch',fade=b.seal==='fade',clash=b.seal==='clash'
  if(t>15)return
  c.save()
  c.translate(b.x,b.y)
  c.globalAlpha*=mix(1-t/16)
  const r=(b.move==='special'?31:16)+t*(reduced?1:2)
  if(launch)c.scale(.45,1)
  if(!fade)arc(c,clash?ivory:heroes.seal.color,r,3,0,TAU)
  for(let i=0;i<(reduced?4:8);i++){
    c.rotate(PI/4)
    const x=fade?r*.48:r
    ray(c,i%2?ivory:heroes.seal.color,x,0,fade?6:14,clash?0:5,3)
  }
  c.restore()
}
function superMark(c:Pen,b:Burst){
  const hero=b.superHero!,t=b.age
  const color=b.target?heroes[hero].color:'#ff745c'
  const spread=Math.sqrt(t+1)
  c.save()
  c.translate(b.x,b.y)
  c.scale(b.dir??1,1)
  const finale=b.finish||b.superHits===(b.phase??0)+1
  c.globalAlpha=finale?mix((26-t)/12):.46*mix((17-t)/12)
  c.fillStyle='#130d27a6'
  c.fillRect(-1200,-660,2400,1320)
  if(!finale)c.scale(.62,.62)
  if(hero==='seal'){
    // A single confirmed burst opens three layers of the paper rosette.
    const radius=88+spread*36
    blossom(c,radius,t*.027,color)
    blossom(c,radius*.63,PI/8-t*.031,'#ffae55')
    for(let i=0;i<16;i++){
      c.rotate(PI/8)
      arc(c,i%2?ivory:color,radius*.82,4,0,.26)
      c.save()
      c.translate(radius*(i%2?.88:1.12),0)
      blossom(c,17+spread*3,t*.09,color)
      c.restore()
    }
  }else if(hero==='ink'){
    // A long unfurling wake, broken into dry brush tips and ink beads.
    c.rotate(-.06)
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      for(let i=-2;i<=2;i++){
        const length=(side<0?345:192)+spread*29-27*Math.abs(i)
        const curve=i*(39+6*spread)
        slash(c,ink,length,59,curve)
        slash(c,color,length*.91,18,curve*.98)
        slash(c,ivory,length*.86,5,curve)
        for(let j=0;j<4;j++){
          c.fillStyle=j%2?color:ink
          c.beginPath()
          c.ellipse(length*.8+j*26,curve+i*j*4,14-j*2,5-j,i*.18,0,TAU)
          c.fill()
        }
      }
      c.restore()
    }
  }else if(hero==='swift'){
    // Each punch adds a blade of light, crossing at the last contact.
    for(let i=0;i<=(b.phase??0);i++){
      c.save()
      c.rotate(supers.swift[i].angle)
      for(const side of [-1,1]){
        c.scale(-1,-1)
        const length=(i===2?395:251)+spread*21
        slash(c,ink,length,56,side*22)
        slash(c,color,length,36,side*22)
        slash(c,ivory,length*.97,10,side*21)
        ray(c,color,22,29,length*.73,side*35,3)
      }
      c.restore()
    }
  }else if(hero==='reed'){
    // Long, narrow pressure rings race from the beam's clean endpoint.
    c.rotate(-.025)
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      const length=(side<0?480:240)+spread*27
      slash(c,ink,length,50,0);slash(c,color,length*.95,22,0);slash(c,ivory,length*.93,6,0)
      for(let i=0;i<4;i++){
        c.save();c.translate(28+i*52+spread*12,0);c.scale(.38,1.1)
        arc(c,i%2?ivory:color,29+i*13,4,-PI*.65,PI*1.3);c.restore()
      }
      c.restore()
    }
  }else if(hero==='kite'){
    // A falling comet, then a ground halo centered beneath the hit.
    c.rotate(1.16)
    for(const side of [-1,1]){
      c.save();c.scale(1,side)
      slash(c,ink,304+spread*26,65,42*side);slash(c,color,284+spread*23,28,32*side)
      slash(c,ivory,254+spread*24,10,22*side);c.restore()
    }
    c.rotate(-1.16);c.translate(0,-b.y);c.scale(1,.23)
    arc(c,color,86+spread*29,13,0,TAU)
    arc(c,ivory,56+spread*20,5,0,TAU)
  }else if(hero==='lock'){
    // Slam: a broad crown of radial slabs and two floor expansion rings.
    c.translate(0,-b.y)
    for(let i=0;i<10;i++){
      c.save();c.rotate(-PI+i*PI/9);slash(c,ink,140+spread*32,24,17);slash(c,color,125+spread*30,12,15);c.restore()
    }
    c.scale(1,.23);arc(c,ink,95+spread*35,22,0,TAU);arc(c,color,95+spread*35,10,0,TAU);arc(c,ivory,48+spread*29,7,0,TAU)
  }else if(hero==='staff'){
    const phase=b.phase??0
    c.rotate(supers.staff[phase].angle)
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      slash(c,ink,365+spread*23,37,0);slash(c,color,350+spread*22,18,0);slash(c,ivory,320+spread*19,5,0)
      for(let i=0;i<3;i++){c.save();c.translate(40+i*58+spread*10,0);c.scale(.36,1);arc(c,color,43+i*7,5,-PI*.65,PI*1.3);c.restore()}
      c.restore()
    }
    if(phase){c.rotate(-supers.staff[phase].angle);c.translate(0,-b.y);c.scale(1,.2);arc(c,ivory,160+spread*18,8,0,TAU)}
  }else if(hero==='blade'){
    // Two opposed cutting planes form a luminous X only after second contact.
    for(let i=0;i<=(b.phase??0);i++){
      c.save();c.rotate(supers.blade[i].angle)
      for(const side of [-1,1]){
        c.save();c.scale(side,1);slash(c,ink,332+spread*24,47,side*26);slash(c,color,310+spread*23,24,side*26);slash(c,ivory,294+spread*20,5,side*25);c.restore()
      }
      c.restore()
    }
  }else if(hero==='crane'){
    // Footwork makes a windmill: the low half-ring grows into a high
    // crescent on the confirmed second kick.
    const angle=supers.crane[b.phase??0].angle
    c.rotate(angle)
    for(let i=0;i<3;i++){
      const r=101+i*44+spread*16
      arc(c,ink,r,29-i*4,-1.64,PI*1.54)
      arc(c,color,r,15-i*2,-1.58,PI*1.38)
      arc(c,ivory,r,5,-1.45,PI*1.08)
    }
    if(b.phase){c.rotate(-angle);slash(c,color,285+spread*19,32,45);slash(c,ivory,256+spread*18,9,44)}
  }else{
    // The blow drives a vertical fissure into the boards; splinters
    // spring upward from either side and fall under their own weight.
    c.translate(0,-b.y)
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      for(let i=0;i<6;i++){
        const x=36+i*34+spread*8
        const y=-max(0,(i*37%73+35)*spread*.61-t*t*.36)
        ray(c,ink,x,y,18+i*6,-46,16)
        ray(c,color,x,y,17+i*6,-43,7)
        ray(c,ivory,x,y,11+i*4,-30,2)
      }
      slash(c,color,194+spread*45,24,-4)
      c.rotate(-1.39)
      slash(c,ink,420,106,22)
      slash(c,color,385,53,28)
      slash(c,ivory,331,15,28)
      c.restore()
    }
  }
  c.restore()
}
export class Effects {
  private bursts:Burst[]=[]
  private crater?:Burst
  private ready?:Burst
  private origin=0
  private impulse?:Burst
  private superImpact?:Burst
  private now=0

  reset(){
    this.bursts=[]
    this.crater=this.ready=undefined
    this.origin=0
    this.impulse=this.superImpact=undefined
    this.now=0
  }
  // Existing marks are in local fight-space. Rebase them once when the
  // boundary moves, never when the camera pans or changes zoom.
  align(origin:number){
    const delta=origin-this.origin
    if(!delta)return
    for(const e of this.bursts)e.x-=delta
    if(this.crater)this.crater.x-=delta
    if(this.ready)this.ready.x-=delta
    this.origin=origin
  }
  emit(e:HitEvent){
    if(e.kind==='charge'||e.kind==='swing')return
    if(e.kind==='full'){
      this.ready={...e,x:e.x+18*(e.dir??(e.target?1:-1)),age:0,finish:false}
      return
    }
    if(e.kind==='crash'||e.kind==='hit'&&isThrow(e.move)){
      this.crater={...e,age:0,finish:false}
      if(e.kind==='crash'){
        this.impulse=this.crater
        return
      }
    }
    if(e.kind==='wall'){
      // Match the outside face projected by Art.fight.
      this.add({...e,x:e.x+42*(e.dir??(e.target?1:-1)),age:0,finish:false})
      return
    }
    if(e.seal&&e.seal!=='contact'){
      this.add({...e,age:0,finish:false})
      return
    }
    if(e.kind==='breach'||e.kind==='special'||e.kind==='whiff'||e.kind==='cast')return
    if(e.kind==='tech')this.bursts=this.bursts.filter(b=>b.kind!=='catch')
    if(e.kind==='ko'){
      const last=this.bursts.at(-1)
      if(last&&last.target===e.target&&last.age===0)last.finish=true
      return
    }
    this.add({...e,age:0,finish:false})
  }
  private add(b:Burst){
    if(this.bursts.length>=9)this.bursts.shift()
    this.bursts.push(b)
    if(force(b))this.impulse=b
    if(b.superHero)this.superImpact=b
  }
  reaction(id:0|1){
    for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i]
      if(b.age>14&&!b.finish)continue
      if(b.kind==='parry'||b.target===id&&(b.kind==='hit'||b.kind==='guard'||b.kind==='break'))return b
    }
  }
  advance(){
    if(this.crater&&++this.crater.age>=94)this.crater=undefined
    if(this.ready&&++this.ready.age>=22)this.ready=undefined
    for(const b of this.bursts)b.age++
    while(this.bursts.length&&this.bursts[0].age>=32)this.bursts.shift()
    if(this.impulse&&this.impulse.age>=17)this.impulse=undefined
    if(this.superImpact&&this.superImpact.age>=26)this.superImpact=undefined
    this.now++
  }
  // Camera, lettering and marks share the age of a real contact. They
  // decay through hitstop without another clock or a combat callback.
  focus(reduced:boolean){
    const b=this.superImpact
    if(!b?.superHero||reduced)return 1
    const stop=b.finish||b.superHits===(b.phase??0)+1?10:4
    return 1+min(.14,stop*.012)*mix((b.age+1)/4)*mix((stop+11-b.age)/11)**2
  }
  superTitle(c:Pen,h:number){
    const b=this.superImpact
    if(!b?.superHero)return
    const style=heroes[b.superHero],beats=supers[b.superHero]
    const tint=b.target?style.color:'#ff745c'
    c.save()
    c.globalAlpha=mix((26-b.age)/9)
    c.translate(787,h*.401)
    c.rotate(-.065)
    c.transform(1,0,-.14,1,0,0)
    c.fillStyle=ink
    c.beginPath()
    c.moveTo(-124,-19)
    c.lineTo(140,-26)
    c.lineTo(116,-16)
    c.lineTo(133,-16)
    c.lineTo(111,17)
    c.lineTo(-135,25)
    c.lineTo(-115,12)
    c.closePath()
    c.fill()
    ray(c,tint,-136,24,254,-6,5)
    c.font='900 28px Pretendard,sans-serif'
    c.textAlign='center'
    c.fillStyle=ivory
    c.fillText(style.ultimate,-2,9)
    for(let i=0;i<(b.superHits??beats.length);i++){
      c.fillStyle=i<=(b.phase??0)?tint:ink
      c.fillRect(-110+i*26,-31,22,8)
    }
    c.restore()
  }
  offset(c:Pen,h:number,hero:Hero,top:number){
    if(!this.impulse)return top
    const k=kick(this.impulse,direction(this.impulse,hero),h)
    if(!k)return top
    c.translate(480+k.x,h/2+k.y)
    c.scale(k.scale,k.scale)
    c.translate(-480,-h/2)
    return h/2+(top-h/2-k.y)/k.scale
  }
  // A finishing blow or charged technique pulls peripheral streaks towards
  // the action. They stop before the central silhouettes and the HUD.
  rush(c:Pen,h:number,actors:Fighter[]){
    const finish=this.bursts.some(e=>e.finish&&e.age<16)
    const source=actors.find(f=>f.mode==='attack'&&!superBeat(f)&&(f.move==='special'||f.move==='nova'||f.move==='smash')
      &&Math.abs(f.frame-moveData(f).startup)<12)
    if(!finish&&!source)return
    c.save()
    c.translate(480,h*.5)
    c.globalAlpha=finish?.76:.5
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      for(let i=0;i<23;i++){
        const y=h*(i/22-.5)*.69
        const dx=38+((i*41+this.now*19)%204)
        ray(c,i%3?ink:ivory,485,y,-dx,-y*dx/480,i%3?3:1.5)
      }
      c.restore()
    }
    c.restore()
  }
  charge(c:Pen,f:Fighter,accent:string,reduced:boolean){
    if(f.mode==='charge')return gather(c,f,accent,reduced)
    if(!reduced&&f.high&&f.height>0)slipstream(c,f,accent)
    if(f.mode!=='attack'||(f.move!=='special'&&f.move!=='nova'&&f.move!=='smash'))return
    const t=f.frame-moveData(f).startup
    if(t>12)return
    const power=t<0?(f.frame+1)/moveData(f).startup:1-t/13
    c.save()
    c.translate(f.x,-f.height-83)
    c.scale(f.face,1)
    c.globalAlpha=power*(reduced?.48:.94)
    if(t < -6){
      if(f.move==='nova')c.translate(-17,-68)
      else if(f.move==='smash'||f.hero==='reed')c.translate(-54,-40)
      else if(f.hero==='titan')c.translate(-7,-69)
      else if(f.hero==='kite')c.translate(32,34)
      else c.translate(-16,23)
      // Ink spirals compress into the rear fist before the forward burst.
      c.globalAlpha=Math.sqrt(power)*(reduced?.45:.95)
      const radius=90-power*40
      for(let j=0;j<3;j++){
        const a=t*.19+TAU*j/3
        arc(c,ink,radius+4,7,a,1.64)
        arc(c,accent,radius+2,4,a+.2,1.54)
        arc(c,ivory,radius-1,2,a+.24,1.17)
      }
      if(!reduced){
        for(let i=0;i<12;i++){
          const dx=-126+16*i,dy=52-(i*19+t*5+400)%80
          ray(c,i%2?accent:ink,dx,dy,9,-32*power,2.1)
        }
      }
      for(let i=0;i<(reduced?4:16);i++){
        const a=i*2.39+t*.09,d=63+((i*11-t*6)%78)
        ray(c,i%2?accent:ivory,cos(a)*d,sin(a)*d*.62,-cos(a)*28,-sin(a)*19,2)
      }
    }else{
      if(f.move==='special')c.rotate(superBeat(f)?.angle??specialAngle[f.hero])
      else if(f.move==='nova')c.rotate(1.19)
      for(let i=0;i<(reduced?5:18);i++){
        const y=(i*37)%115-57
        const l=74+(i*67)%164
        ray(c,i%4===0?ink:i%3?accent:ivory,31,y,-l,y*.35,i%3+2)
      }
      c.scale(.48,1)
      arc(c,accent,81+t,6,PI*.45,PI*1.1)
      arc(c,ivory,75+t,2,PI*.6,PI*.8)
    }
    c.restore()
  }
  backdrop(c:Pen,playerColor:string,hero:Hero){
    if(this.superImpact)superMark(c,this.superImpact)
    if(this.crater)rupture(c,this.crater,this.crater.target?playerColor:'#ff583e',false)
    if(this.ready){
      const t=this.ready.age
      c.save()
      c.translate(this.ready.x,-76)
      c.globalAlpha=1-t/22
      for(let i=0;i<6;i++){
        arc(c,i%2?playerColor:ivory,59+t*3,6,t*.06+i*PI/3,.89)
      }
      c.restore()
    }
    for(const e of this.bursts){
      if(e.kind==='hit'||e.kind==='break'||e.kind==='wall')impact(c,e,e.target?playerColor:'#ff583e',false,hero,true)
    }
  }
  draw(c:Pen,playerColor:string,reduced:boolean,hero:Hero){
    if(reduced&&this.crater)rupture(c,this.crater,this.crater.target?playerColor:'#ff583e',true)
    for(const e of this.bursts){
      if(e.seal){
        sealEffect(c,e,reduced)
        if(e.seal!=='contact')continue
      }
      if(e.kind==='jump'||e.kind==='land')dust(c,e,e.target?'#ff583e':playerColor,reduced)
      else impact(c,e,e.target?playerColor:'#ff583e',reduced,hero)
    }
  }
  labels(c:Pen,player:Fighter,enemy:Fighter,top:number){
    for(let i=0;i<this.bursts.length;i++){
      const e=this.bursts[i]
      if(e.kind==='jump'||e.kind==='land'||e.kind==='wall'||e.kind==='cast'||e.kind==='whiff')continue
      // Only the newest number for a target is visible during rapid chains.
      if(this.bursts.some((b,j)=>j>i&&e.target===b.target&&b.kind!=='jump'&&b.kind!=='land'&&b.kind!=='cast'&&b.kind!=='whiff'))continue
      const label=e.kind==='hit'?(e.counter?'COUNTER  ':'')+e.damage:
        e.kind==='catch'?(e.move==='airGrab'?'AIR GRAB!':'GRAB!'):e.kind==='tech'?'ESCAPE!':e.kind==='parry'?'PARRY!':e.kind==='break'?'BREAK!':e.kind==='dodge'?'DODGE':'GUARD'
      const f=e.target?enemy:player,dir=e.dir??(e.target?1:-1)
      const airborne=f.height>8||e.y< -145
      c.save()
      c.translate(f.x+dir*(airborne?91:51),max(top,-f.height-(f.low?106:170)-min(14,e.age)))
      c.transform(1,0,-.14,1,0,0)
      c.globalAlpha=min(1,(32-e.age)/10)
      c.font='800 '+(label.length>3?19:28)+'px "Barlow Condensed"'
      c.textAlign='center'
      c.lineWidth=5
      c.lineJoin='round'
      c.strokeStyle='#10101b'
      c.fillStyle=e.kind==='guard'||e.kind==='parry'||e.kind==='tech'?'#89efff':e.kind==='catch'?'#ffd458':e.counter?'#ffd354':'#fff8dc'
      c.strokeText(label,0,0)
      c.fillText(label,0,0)
      c.restore()
    }
  }
}
