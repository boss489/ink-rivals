import { type Pen, TAU, seed, box, glow, line, poly, ramp } from './arena-ink'

/** Camera and simulation coordinates projected into the 960-wide view. */
export type ArenaView = {
  lift: number
  skyHeight?:number
  skySpeed?:number
  wallX: number
  otherWallX?: number
  wallY?: number
  side: 1 | -1
  fracture: number
  travel: number
  reduced: boolean
  charge: number
  chargeX?: number
}

const debris = (() => {
  const r=seed(5831)
  return Array.from({length:48},()=>({
    dx:r()*1170-210, dy:(r()-.64)*790, radius:3+r()**2*21, spin:(r()-.5)*23, y:(r()-.5)*154
  }))
})()

const masonry=[
  ['#381226','#85343a','#f18650','#ffe290'],
  ['#10162e','#224968','#3abad2','#b8fff6'],
  ['#200c25','#59192b','#d73c2d','#ffb848']
]

/** A near pillar behind the fighters. The break stays tied to the impact point
 * in world space, including the frames where the camera follows it offscreen. */
export function breach(c:Pen,stage:number,h:number,ground:number,v:ArenaView){
  const {wallX:x,side,travel:t,fracture:f,reduced}=v
  if(t>=1 || (t===0 && (x < -100 || x > 1060)))return
  const [ink,body,edge,light]=masonry[stage]
  const y=v.wallY??ground-90
  const roof=Math.min(ground-224,y-103)
  if(roof>h+30 && t===0)return
  c.save()
  c.translate(x,y)
  c.scale(side,1)
  if(t<.26){
    c.save()
    const top=roof-y,bottom=ground-y+5
    const wide=side===1?960-x:x
    const w=82
    // A broken parapet recedes with the point of impact.
    c.globalAlpha*=1-t/.26
    c.translate(t*40,t*t*480)
    // The low rail beyond the breakable face leaves the horizon visible
    // when both fighters have reached the same end of the stage.
    if(wide>w){
      const y0=bottom-60
      box(c,ink,w-1,y0,wide,60)
      box(c,body,w,y0+10,wide,34)
      for(let i=w;i<wide+36;i+=49){
        box(c,ink,i,y0,5,50)
        line(c,edge+'ab',1.2,i+4,y0+10,i+49,y0+44,i+49,y0+10,i+4,y0+44)
      }
      box(c,edge,w,y0,wide,2)
      box(c,light,w,y0+3,wide,.7)
    }
    box(c,ramp(c,top,bottom,body,ink),-9,top,w+9,bottom-top)
    box(c,edge,-10,top,4,bottom-top)
    box(c,edge+'85',-6,top,19,bottom-top)
    for(let k=0; k<(bottom-top)/36; k++){
      const row=top+k*36, joint=k%2?48:24
      line(c,ink,3,-6,row,w,row,joint,row,joint,Math.min(row+36,bottom))
      line(c,light+'44',1,-6,row+2,w,row+2)
    }
    for(let i=0;i<6;i++){
      const p=top+14+i*34
      line(c,edge+'7a',.86,14,p+4,14,p,39,p)
      line(c,edge+'77',1.2,w-8,p,w-8,p+11)
    }
    if(stage===0){
      poly(c,ink,-33,top-14,-9,top-8,31,top-21,73,top-8,100,top-14,90,top+4,-22,top+4)
      line(c,edge,2,-33,top-14,-9,top-8,31,top-21,73,top-8,100,top-14)
      box(c,ink,26,top-30,10,13)
    }else if(stage===1){
      box(c,ink,-9,top-15,91,14)
      for(let i=0;i<6;i++)poly(c,light,15*i-7,top-6,15*i,top-14,15*i+7,top-14,15*i,top-6)
      box(c,edge,67,top+6,6,bottom-top-11)
      box(c,light,70,top+6,2,bottom-top-11)
    }else{
      for(const i of [-9,26,61]){
        poly(c,ink,i,top,i+10,top-37,i+21,top)
        line(c,edge,1,i,top,i+10,top-37)
      }
      poly(c,'#92182f',27,top,66,top,66,top+96,47,top+76,27,top+96)
      poly(c,light,31,top+38,47,top+21,62,top+38,47,top+63)
      poly(c,ink,38,top+38,47,top+25,54,top+38,47,top+55)
    }
    box(c,ink,-19,top-3,w+29,13)
    box(c,edge,-19,top-2,w+29,3)
    box(c,light,-17,top+8,24,1.3)
    box(c,ink,-15,bottom-11,w+15,11)
    for(let k=0;k<3;k++){
      const u=top+26+k*14
      poly(c,light,3,u-5,8,u,3,u+5,-2,u)
    }
    if(f>0 || t>0){
      c.beginPath()
      c.rect(-22,top-5,w+22,bottom-top+5)
      c.clip()
      const split=t>0?1:f
      for(let i=0;i<9;i++){
        const a=i*TAU/9+.14
        const dx=Math.cos(a)*127*split,dy=Math.sin(a)*146*split
        const points=[0,0, dx*.23-8,dy*.24, dx*.39+3,dy*.41, dx*.54-3,dy*.6, dx,dy]
        line(c,ink,5,...points)
        line(c,light,reduced?1:2,...points)
        line(c,light,1,dx*.54-3,dy*.6,dx*.66+15,dy*.69,dx*.88+28,dy*.78)
      }
    }
    c.restore()
    if((f>0 || t>0) && !reduced)glow(c,0,0,21+f*83,light+'c9')
  }
  if(t>0){
    c.globalAlpha*=Math.min(1,(1-t)*2)
    const u=1-(1-t)**1.5
    for(let i=0;i<(reduced?9:debris.length);i++){
      const d=debris[i], dx=d.dx*u,dy=d.dy*u+d.y+460*t*t
      const sx=x+dx*side,sy=y+dy
      if(sx< -44 || sx>1004 || sy< -48 || sy>h+40 || sy>ground+20)continue
      const r=d.radius*(1-t*.64)
      if(i%3===0 && !reduced){
        line(c,light+'af',1.6,dx,dy,dx-d.dx*.11,dy-(d.dy+830*t)*.11)
      }
      c.save()
      c.translate(dx,dy)
      c.rotate(d.spin*u)
      poly(c,i%3?ink:body,-r,-r*.31,r*.48,-r*.76,r*.86,r*.19,-r*.5,r*.82)
      poly(c,i%3?edge:light,-r,-r*.31,r*.48,-r*.76,r*.72,-r*.35,-r*.47,r*.14)
      c.restore()
    }
  }
  c.restore()
}

/** The streaks follow altitude, so falling reverses their direction. */
export function winds(c:Pen,h:number,g:number,time:number,v:ArenaView){
  if(v.reduced)return
  const air=v.skyHeight??0
  if(v.lift>0||air>35){
    c.save()
    c.globalAlpha*=Math.min(1,Math.max(v.lift/153,air/240))
    const dir=(v.skySpeed??0)<0?-1:1
    const speed=Math.min(28,Math.abs(v.skySpeed??0))
    for(let i=0;i<35;i++){
      const x=i*197%960, y=((i*277+air*(.64+.17*(i%6))+v.lift*.42)%(h+171))-48
      if(Math.abs(x-480)<156)continue
      const len=28+13*(i%6)+speed*2
      poly(c,'#fff6d063',x,y,x+2.4,y-8*dir,x+1,y-len*dir)
      if(i%3===0){
        const s=x>480?1:-1
        poly(c,'#f3fff831',x,y,x+85*s,y-14,x+157*s,y-11,x+122*s,y-6,x+258*s,y-4)
      }
    }
    c.restore()
  }
  if(v.charge>0 && v.chargeX!=null && g<h+65){
    c.save()
    c.globalAlpha*=Math.min(1,v.charge)
    for(let i=0;i<18;i++){
      const t=(time*1.8+i*.31)%1, side=i%2?1:-1
      const x=v.chargeX+side*(32+(1-t)*(96+11*(i%6)))
      const y=g+6-5*(i%4)-27*t*t*t
      poly(c,'#fffbd782',x,y,x+side*42,y+4,x+side*5,y+3)
      poly(c,'#251930a8',x,y,x+side*5,y-6,x+side*8,y-2,x+side*4,y+1)
    }
    c.restore()
  }
}
