import {MOVES} from './combat'
import {arts,type Hero} from './roster'
import type {Fighter,HitEvent,Move} from './types'

type Pen=CanvasRenderingContext2D
const {PI,sin,cos,max,min}=Math
const TAU=2*PI, ink='#130e26', ivory='#fffbd6'
const mix=(x:number)=>max(0,min(1,x))
const moves:Record<Move,{angle:number,tint:string,size:number}>={
  grab:{angle:1.39,tint:'#ffac55',size:1.17},
  signature:{angle:-.38,tint:'#ffe786',size:1.12},
  lowHook:{angle:-.57,tint:'#8afbc1',size:.85},
  heel:{angle:1.15,tint:'#ff9743',size:1.21},
  skyPalm:{angle:.75,tint:'#a4eaff',size:.92},
  skyFall:{angle:1.3,tint:'#ffc476',size:1.18},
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
type Burst=HitEvent & {age:number,finish:boolean}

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

const signatureAngle:Record<Hero,number>={ink:-.17,swift:-.23,titan:1.1,reed:-.1,kite:-1.17}
const specialAngle:Record<Hero,number>={ink:-.09,swift:-.19,titan:1.31,reed:-.07,kite:1.06}
function impact(c:Pen,e:Burst,accent:string,reduced:boolean,hero:Hero,behind=false){
  const t=e.age,move=moves[e.move]
  if(t>=25||e.kind==='dodge')return
  const block=e.kind==='guard'||e.kind==='parry'||e.kind==='tech'
  if(e.kind==='catch'){
    if(t>15)return
    c.save()
    c.translate(e.x,e.y)
    c.globalAlpha=mix(1-t/16)
    for(let i=0;i<4;i++){
      const a=i*PI/2+.13
      arc(c,ink,43-t,9,a,1.31)
      arc(c,'#ffd458',41-t,5,a,1.14)
      ray(c,ivory,cos(a)*(33-t),sin(a)*(33-t),cos(a)*17,sin(a)*17,3)
    }
    c.restore()
    return
  }
  const big=e.finish||e.move==='special'||e.move==='smash'||e.move==='grab'||e.move==='meteor'||e.move==='quake'
  // Split the strongest impacts across the fighters. The outer wave and
  // long brush strokes radiate behind the head, the contact spark in front.
  const layered=big&&!block&&!reduced
  if(behind&&!layered)return
  const color=block?'#78e8ff':move.tint
  const factor=(block?.81:move.size)*(e.finish?1.22:1)*(reduced?.76:1)
  const fade=mix(1-t/25)
  c.save()
  c.translate(e.x,e.y)
  c.scale((e.target?1:-1)*factor,factor)
  const angle=e.move==='signature'?signatureAngle[hero]:e.move==='special'?specialAngle[hero]:move.angle
  c.rotate(block?0:angle)
  c.globalAlpha=fade
  if(block){
    c.save()
    c.scale(.56,1)
    arc(c,ink,50+t,10,PI*.59,PI*.82)
    arc(c,color,49+t,6,PI*.6,PI*.8)
    arc(c,ivory,46+t,2,PI*.69,PI*.62)
    c.restore()
  }
  if(!reduced&&behind===layered){
    // Split wave expanding perpendicular to the striking limb.
    c.save()
    c.globalAlpha=fade**1.4
    c.translate(t*.85,0)
    c.scale(.7,1)
    const r=17+Math.sqrt(t+1)*(big?21:13)
    for(let i=0;i<3;i++){
      const a=t*.115+i*TAU/3
      arc(c,i===1?accent:ink,r,4*fade,a,1.44)
      arc(c,i===2?color:ivory,r+2,2*fade,a+.17,1.1)
      if(big)arc(c,accent,r*1.24,2,a-.27,.75)
    }
    c.restore()
  }
  const count=reduced?9:big?32:21
  for(let i=0;i<count;i++){
    const a=i*2.4+.5,front=cos(a)>.1
    const distance=8+Math.sqrt(t+.15)*(4+(i*13%19))
    const u=cos(a)*(front?1.2:.76),v=sin(a)*.82
    const x=u*distance,y=v*distance+t*t*.045
    const length=(16+(i*31)%30)*fade*(layered&&!behind?.74:1)
    if(behind){
      if(!front)continue
      ray(c,ink,x+u*24,y+v*16,u*length*1.74,v*length*1.33,4.5*fade)
      ray(c,accent,x+u*27,y+v*18,u*length*1.85,v*length*1.38,2.6*fade)
      continue
    }
    if(i%4===0){
      c.fillStyle=ink
      c.beginPath()
      c.arc(x,y,1+i%3,0,TAU)
      c.fill()
      ray(c,ink,x,y,-u*length,-v*length,2.5*fade)
    }else{
      ray(c,i%3===1?accent:color,x,y,u*length,v*length,3*fade)
      ray(c,ivory,x,y,u*length*.8,v*length*.8,1.25*fade)
    }
  }
  if(!behind&&t<10){
    const contraction=(1-t/11)*(big?.63:.88)
    c.scale(contraction,contraction)
    for(let i=0;i<9;i++){
      const a=i*TAU/9+.17
      const len=i%3===0?57:24
      ray(c,ink,0,0,len*cos(a)*1.22,len*sin(a),13)
      ray(c,i%2?accent:color,0,0,len*cos(a)*1.36,len*sin(a)*1.06,9)
    }
    ray(c,ivory,-12,0,86,0,9)
    ray(c,ivory,12,0,-63,0,8)
    ray(c,ivory,0,9,-16,-56,7)
    ray(c,ivory,0,-9,16,56,7)
    c.beginPath()
    c.arc(0,0,10,0,TAU)
    c.fillStyle='#fff'
    c.fill()
  }
  c.restore()
}

export class Effects {
  private bursts:Burst[]=[]
  private shake=0
  private now=0

  reset(){
    this.bursts=[]
    this.shake=this.now=0
  }
  emit(e:HitEvent){
    if(e.kind==='special'||e.kind==='whiff'||e.kind==='cast')return
    if(e.kind==='tech')this.bursts=this.bursts.filter(b=>b.kind!=='catch')
    if(e.kind==='ko'){
      const last=this.bursts.at(-1)
      if(last&&last.target===e.target&&last.age===0)last.finish=true
      this.shake=8
      return
    }
    if(this.bursts.length>=9)this.bursts.shift()
    this.bursts.push({...e,age:0,finish:false})
    if(e.kind!=='jump'&&e.kind!=='land'&&e.kind!=='dodge')
      this.shake=max(this.shake,e.damage>=14?5.8:e.kind==='parry'?4:2.5)
  }
  advance(){
    for(const b of this.bursts)b.age++
    while(this.bursts.length&&this.bursts[0].age>=32)this.bursts.shift()
    this.shake*=.75
    this.now++
  }
  offset(c:Pen){
    c.translate(this.shake*sin(this.now*2),this.shake*cos(this.now*2.3))
  }
  // A finishing blow or charged technique pulls peripheral streaks towards
  // the action. They stop before the central silhouettes and the HUD.
  rush(c:Pen,h:number,actors:Fighter[]){
    const finish=this.bursts.some(e=>e.finish&&e.age<16)
    const source=actors.find(f=>f.mode==='attack'&&(f.move==='special'||f.move==='smash')
      &&Math.abs(f.frame-MOVES[f.move].startup)<12)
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
    if(f.mode!=='attack'||(f.move!=='special'&&f.move!=='smash'))return
    const t=f.frame-MOVES[f.move].startup
    if(t>12)return
    const power=t<0?(f.frame+1)/MOVES[f.move].startup:1-t/13
    c.save()
    c.translate(f.x,-f.height-83)
    c.scale(f.face,1)
    c.globalAlpha=power*(reduced?.48:.94)
    if(t < -6){
      if(f.move==='smash'||f.hero==='reed')c.translate(-54,-40)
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
      if(f.move==='special')c.rotate(specialAngle[f.hero])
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
    for(const e of this.bursts){
      if(e.kind==='hit'||e.kind==='break')impact(c,e,e.target?playerColor:'#ff583e',false,hero,true)
    }
  }
  draw(c:Pen,playerColor:string,reduced:boolean,hero:Hero){
    for(const e of this.bursts){
      if(e.kind==='jump'||e.kind==='land')dust(c,e,e.target?'#ff583e':playerColor,reduced)
      else impact(c,e,e.target?playerColor:'#ff583e',reduced,hero)
    }
  }
  labels(c:Pen,player:Fighter,enemy:Fighter,top:number){
    for(let i=0;i<this.bursts.length;i++){
      const e=this.bursts[i]
      if(e.kind==='jump'||e.kind==='land')continue
      // Only the newest number for a target is visible during rapid chains.
      if(this.bursts.some((b,j)=>j>i&&e.target===b.target&&b.kind!=='jump'&&b.kind!=='land'))continue
      const label=e.kind==='hit'?(e.counter?'COUNTER  ':'')+e.damage:
        e.kind==='catch'?'GRAB!':e.kind==='tech'?'ESCAPE!':e.kind==='parry'?'PARRY!':e.kind==='break'?'BREAK!':e.kind==='dodge'?'DODGE':'GUARD'
      const f=e.target?enemy:player,dir=e.target?1:-1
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
