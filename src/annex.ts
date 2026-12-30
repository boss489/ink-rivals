// Beyond the first wall. Each view is split into a sky, distant landscape
// and nearer architecture so the same layers work on the ground and in flight.
import {type Pen, type Rand, PAD, WIDTH, TAU, ramp, box, disk, glow, line, poly} from './arena-ink'

const {sin,cos}=Math
const accents=['#fff2b1','#f6a4ff','#a6efff']
export const upperSky=['#381939','#060d29','#0c0526','#133964','#190f42','#0a0827']
export const horizons=['#ba3940','#091934','#230d27','#276d78','#54206d','#282161']

export function annexSky(c: Pen, stage:number, g:number, rand:Rand){
  const [top,mid,base]=[
    [horizons[3],'#8dd6cb','#fff5ab'],
    [horizons[4],'#ed6598','#ffe8b0'],
    [horizons[5],'#586eca','#e3f4ff']
  ][stage]
  box(c,ramp(c,0,g,top,mid,base),-PAD,0,WIDTH,g)
  const x=[455,613,510][stage], y=[.55,.54,.51][stage]*g, color=accents[stage]
  if(stage===2){
    for(let i=0;i<420;i++){
      const z=rand(),u=rand()*WIDTH-PAD,v=rand()*g*.81
      disk(c,'#ecfdffbb',u,v,z*1.2)
      if(z>.96)line(c,'#cfefff88',.8,u-6,v,u+6,v,u,v,u,v+5,u,v-5)
    }
    // Broken orbital rings form a vanishing point in the distant sky.
    c.save()
    c.translate(x,y)
    c.rotate(-.28)
    for(const r of [158,164,247,248,257,338]){
      c.beginPath()
      c.ellipse(0,0,r,r*.24,0,0,TAU)
      c.strokeStyle='#bcddff8c'
      c.lineWidth=r===257?2.4:1
      c.stroke()
    }
    c.restore()
  }
  glow(c,x,y,g*.55,color+'c8')
  if(stage!==2){
    const r=g*(stage===0 ? .16 : .30)
    disk(c,stage===0?'#ffffd6':'#ffdf9b',x,y,r)
    if(stage===1)for(let j=0;j<6;j++){
      const dx=Math.sqrt(1-(.11*j)**2)*r
      box(c,'#fd9090',x-dx,y+j*.11*r,dx*2,.75+j*.78)
    }
  }else{
    poly(c,'#f0ffff',x,g*.14,x+7,y,x,g,x-7,y)
    line(c,'#b6ffff',1,x,0,x,g)
    glow(c,x,y,80,'#afffff')
  }
  for(let i=0;i<65;i++){
    const u=rand()*1200-120,v=g*(.21+rand()*.56),w=20+rand()*120
    const rise=stage===2?-w*.14:w*.05
    poly(c,color+'49',u-w,v+rise,u-w*.2,v-2,u+w,v-rise,u+w*.14,v+1)
  }
}

function blossom(c:Pen,rand:Rand,x:number,y:number,w:number,angle:number,depth:number){
  const u=x+cos(angle)*w, v=y+sin(angle)*w, d=(depth+1)*w*.017
  const mx=x+cos(angle+.32)*w*.54, my=y+sin(angle+.32)*w*.54
  poly(c,'#262338',x,y-d,mx,my-.8*d,u,v-.35*d,u,v+.35*d,mx,my+.8*d,x,y+d)
  line(c,'#d87583',d*.18,x,y+d,mx,my+.8*d,u,v+.35*d)
  if(depth){
    blossom(c,rand,u,v,w*.79,angle+rand()*.73,depth-1)
    blossom(c,rand,u,v,w*.74,angle-.28-rand()*.57,depth-1)
  }else{
    for(let i=0;i<55;i++){
      const k=rand()*TAU,z=rand()
      const tx=u+cos(k)*z*59, ty=v+sin(k)*z*31
      const tint=['#8c3058','#d15576','#f49198','#ffd1a7'][i%4]
      poly(c,tint,tx-7,ty+3,tx-3,ty-3,tx+5,ty-7,tx+3,ty-2,tx+8,ty,tx-2,ty+3)
      disk(c,tint,tx+rand()*12,ty-6,rand()*4)
    }
  }
}

function garden(c:Pen,rand:Rand,g:number,front:boolean){
  if(!front){
    for(let i=0;i<43;i++){
      const x=rand()*WIDTH-PAD, top=g*(.55+rand()*.25)-Math.abs(x-480)*.18
      const w=12+rand()*27
      poly(c,'#28656e88',x-w*1.5,g,x-w,top+w*2,x-w*.8,top+w*.4,x,top,x+w*.6,top+7,x+w,g)
      poly(c,'#c6f5bb5e',x,top,x+w*.6,top+7,x+w,g,x+w*.42,top+w*.72)
    }
    box(c,ramp(c,g*.55,g,'#baf3c300','#def8c6','#f7ffa1'),-PAD,g*.55,WIDTH,g*.45)
    // Stone footbridge over a green reflecting pool.
    for(let i=0;i<2;i++){
      c.beginPath()
      c.moveTo(308,g)
      c.quadraticCurveTo(480,g-94-i*21,652,g)
      c.strokeStyle='#426665'
      c.lineWidth=i?2:13
      c.stroke()
    }
    for(let i=-6;i<=6;i++)box(c,'#315c61',480+i*21,g-63+i*i*.86,3,20)
    box(c,ramp(c,g-29,g,'#9dedbc','#4f998b'),-PAD,g-29,WIDTH,29)
    for(let i=0;i<230;i++)box(c,'#fffac694',rand()*WIDTH-PAD,g-28+rand()*24,rand()*44,.9)
    return
  }
  const ink='#163541',cy=g*.76,r=Math.min(223,g*.48)
  c.save()
  c.beginPath()
  c.rect(-PAD,cy-r+31,WIDTH,g-cy+r-31)
  c.moveTo(480+r,cy)
  c.arc(480,cy,r,0,TAU)
  c.clip('evenodd')
  box(c,ramp(c,cy-r+31,g,'#296468','#19505c','#123945'),-PAD,cy-r+31,WIDTH,g-cy+r-31)
  for(let i=0;i<26;i++){
    const x=i*41-PAD
    box(c,ink,x,cy-r+34,4,g-cy+r-34)
    for(let j=0;j<4;j++)line(c,'#377975',1.6,x,cy-r+44+41*j,x+41,cy-r+85+41*j,x+41,cy-r+44+41*j,x,cy-r+85+41*j)
  }
  box(c,ink,-PAD,cy-r+31,WIDTH,14)
  box(c,'#f2cb91',-PAD,cy-r+40,WIDTH,1.5)
  c.restore()
  for(const [radius,width,color] of [[r,17,ink],[r-7,1.4,'#ebce86'],[r+5,1.4,'#509689']] as const){
    c.beginPath()
    c.arc(480,cy,radius,0,TAU)
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  for(const side of [1,-1]){
    c.save()
    c.translate(side===1?0:960,0)
    c.scale(side,1)
    blossom(c,rand,-50,.31*g,98,-.47,4)
    const tie=g*.15
    line(c,ink,3,-35,tie-34,96,tie-12,230,tie,246,tie-3)
    for(let j=0;j<3;j++){
      const x=98+j*66, y=g*(.25+rand()*.3)
      line(c,ink,2,x,tie-12+6*j,x,y)
      glow(c,x,y,56,'#ff985baf')
      disk(c,'#ff8b5c',x,y,14)
      disk(c,'#ffe399',x+2,y,10)
      for(const k of [-14,10])box(c,ink,x-8,y+k,16,4)
      box(c,'#ff6249',x-1.5,y+14,3,17)
    }
    c.restore()
  }
  box(c,ramp(c,g*.68,g,'#aadde000','#9cf4cd91'),-PAD,g*.68,WIDTH,g*.32)
}

function rail(c:Pen,rand:Rand,g:number,front:boolean){
  if(!front){
    for(let layer=0;layer<2;layer++)for(let x=-PAD;x<960+PAD;){
      const w=rand()*34+17
      const top=g*(.91+layer*.05-rand()*.19)-Math.abs(x-475)*.24
      const ink=layer?'#45265b':'#814276'
      box(c,ink,x,top,w,g-top)
      box(c,ink,x+w*.26,top-w*.4,w*.44,w)
      box(c,'#ffa86085',x,top,2,g-top)
      for(let k=x+5;k<x+w-4;k+=6)for(let y=top+5;y<g;y+=7)
        if(rand()<.26)box(c,rand()<.4?'#f3ffddab':'#ff5f9daf',k,y,4,2.1)
      x+=w-.5
    }
    box(c,ramp(c,g*.56,g,'#f889ff00','#ffa3b4df'),-PAD,g*.56,WIDTH,g*.44)
    return
  }
  const ink='#1b143d'
  for(const side of [1,-1]){
    c.save()
    c.translate(side===1?0:960,0)
    c.scale(side,1)
    const x=side===1?172:249, peak=g*.28
    for(let k=0;k<14;k++){
      const dx=side===1?-250+k*41:-259+k*33
      line(c,ink,2,x,peak+8+k*3,x+dx,g-42)
      line(c,'#ffd3ba',.64,x+1,peak+8+k*3,x+dx+1,g-42)
    }
    poly(c,ink,x-39,g,x-5,peak-21,x+6,peak-21,x+31,g,x+18,g,x,peak+45,x-20,g)
    line(c,'#f768b1',2,x-35,g,x-3,peak-19)
    line(c,'#92ebff',2,x+5,peak-16,x+26,g)
    disk(c,'#ffe6bc',x,peak-21,3)
    glow(c,x,peak-21,21,'#ff4897')
    c.restore()
  }
  box(c,ink,-PAD,g-50,WIDTH,19)
  box(c,'#ff71b6',-PAD,g-49,WIDTH,2.5)
  box(c,'#91e9ff',-PAD,g-38,WIDTH,1.5)
  for(let k=0;k<38;k++)poly(c,'#733e73',k*27,g-48,k*27+14,g-40,k*27+23,g-48)
}

function relic(c:Pen,x:number,y:number,z:number,ink:string){
  c.save()
  c.translate(x,y)
  c.rotate(.21*sin(x))
  c.scale(z,z)
  poly(c,ink,-28,-8,-8,-11,11,-10,32,-6,18,9,2,44,-7,23,-14,20)
  poly(c,'#4d4a93',2,44,9,2,32,-6,18,9)
  poly(c,'#98dfff',-28,-8,-9,-13,26,-11,32,-6,5,-8,-14,-5)
  line(c,'#ffd1aa',1,-7,23,-3,-5)
  c.restore()
}

function tomb(c:Pen,rand:Rand,g:number,front:boolean){
  if(!front){
    for(let i=0;i<31;i++)relic(c,rand()*1007-23,g*(.28+rand()*.68),.2+rand()*.72,'#342e70')
    for(let i=0;i<40;i++){
      const x=rand()*WIDTH-PAD, y=g*(.6+rand()*.35)
      poly(c,'#31357791',x-17,g,x-9,y+30,x+8,y-35,x+4,y+38,x+26,g)
    }
    box(c,ramp(c,g*.56,g,'#58aaff00','#98efffdd'),-PAD,g*.56,WIDTH,g*.44)
    return
  }
  const ink='#1c1743'
  for(const side of [1,-1]){
    c.save()
    c.translate(side===1?0:960,0)
    c.scale(side,1)
    for(let i=0;i<3;i++){
      const x=35+i*127,y=g*(.36+.17*i),r=125-i*12
      box(c,ink,x-22,y,44,g-y)
      box(c,'#433768',x-16,y,10,g-y)
      box(c,'#a7cfff',x+18,y,2,g-y)
      for(let k=0;k<5+i+(side===1?0:1);k++){
        c.save()
        c.translate(x+r,y)
        c.rotate(k*.138)
        poly(c,ink,-r-19,1,-r-18,-17,-r+11,-15,-r+12,1)
        line(c,'#abedff',1.5,-r+12,1,-r+11,-15)
        c.restore()
      }
      for(let k=0;k<2;k++)box(c,k?'#7e82c5':ink,x-31,y+k*4,62,k?2:11)
    }
    relic(c,224,g*.53,side===1?1.1:1.62,ink)
    c.restore()
  }
}

export const annexes=[garden,rail,tomb]

// Short lit cars vanish behind the bridge supports and the steel parapet.
export function commuter(c:Pen,time:number,g:number){
  const x=(time*213+573)%1550-497
  for(let i=0;i<4;i++){
    const u=x+120*i,y=g-73
    poly(c,'#292053',u,y,u+98,y,u+118,y+13,u+118,y+23,u,y+23)
    box(c,'#da4ea4',u,y,98,2)
    for(let j=0;j<8;j++)box(c,'#ffdfa4',u+7+j*11,y+5,8,7)
    box(c,'#a3fff9',u,y+16,116,1)
    if(i===3){
      line(c,'#ffea9e',2,u+116,y+14,u+218,y+14)
      glow(c,u+115,y+14,18,'#fff6afab')
    }
  }
}
