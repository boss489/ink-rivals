// Static layers are painted once per stage/resize.
// Coordinates are in arena units (960 wide) even on high-density displays.
import {type Pen, type Paint, type Rand, PAD, WIDTH, TAU, seed, ramp, box, disk, glow, line, poly} from './arena-ink'
import {annexes, annexSky, commuter, upperSky, horizons} from './annex'
import {type ArenaView, breach, winds} from './breach'
export type {ArenaView} from './breach'

const {sin,cos}=Math

const skyColors = [
  ['#ba3940','#ff7a3e','#ffbc6b','#ffe791','#ffac59'],
  ['#091934','#15456e','#2692ac','#91e5e2','#fff8be'],
  ['#230d27','#81102a','#ee3732','#ff974f','#ffd276']
]

function sky(c: Pen, stage: number, g: number, rand: Rand) {
  box(c, ramp(c, 0, g, ...skyColors[stage]), -PAD, 0, WIDTH, g)
  const x = [575, 373, 480][stage], y = g * [0.5, 0.51, 0.435][stage]
  const r = Math.min(380, g) * [0.32, 0.226, 0.215][stage]
  const halo = ['#ffda5d','#70feff','#ff5516'][stage]
  glow(c, x, y, 3.8*r, halo + 'ac')
  glow(c, x, y, 1.75*r, stage === 1 ? '#c4ffffcf' : '#fff59ada')
  // Long, dry streaks of high cloud. A few pass in front of the sun.
  function clouds(count: number, front: boolean) {
    c.save()
    c.transform(1, -0.048, 0, 1, 0, 17)
    for (let i=0; i<count; i++) {
      const px = rand()*1200-160, py = (0.07 + rand() * 0.82)*g
      const w = 35 + rand()*240, h = rand()**2 * (front ? 7 : 19)
      const tint = stage === 1 ? '#cfffff' : stage === 2 ? '#ffab55' : '#ffefd0'
      const dark = ['#951d33','#132855','#370b28'][stage]
      const color = front ? tint+'57' : rand()<0.42 ? dark+'27' : tint+'42'
      poly(c, color, px-w,py, px-0.16*w,py-h*0.62, px-0.22*w,py-h,
           px+w,py-h*0.42, px+0.62*w,py-h*0.22, px+w,py, px+0.18*w,py+h*0.15)
      for (let j=0; j<4; j++)
        box(c, color, px - w*rand(), py + (rand()-0.25)*h*1.9, (rand()+0.3)*w, 0.4+rand()*1.2)
    }
    c.restore()
  }
  clouds(32, false)
  if (stage !== 0) {
    for (let i=0; i<95; i++) {
      disk(c, stage===1 ? '#e9ffff9c' : '#ffbd47c9', rand()*WIDTH-PAD, rand()*0.68*g, rand()*0.9)
    }
  }
  if (stage === 2) {
    for (let i=0; i<170; i++) {
      const a = rand()*TAU, t = r*(1.08+rand()**3*0.43)
      poly(c,'#fff67837', x+r*cos(a), y+r*sin(a), x+t*cos(a+0.1),y+t*sin(a+0.1),
           x+r*cos(a+0.3),y+r*sin(a+0.3))
    }
    disk(c, '#fff5af', x, y, r+3.5)
    disk(c, ramp(c,y-r,y+r,'#140d22','#3c0d29','#aa2029'),x,y,r)
    glow(c, x-0.74*r,y+0.68*r,27,'#fff8a1')
  } else {
    disk(c, stage===0 ? '#fffae4' : '#ecffff', x,y,r)
  }
  for (const k of [1.08,1.095,1.32]) {
    c.beginPath()
    c.arc(x,y,r*k,0,TAU)
    c.strokeStyle = '#fffee56a'
    c.lineWidth = 0.85
    c.stroke()
  }
  clouds(10, true)
}

// Fractured ridgelines with a second wash down the lit face of each peak.
function ridge(c: Pen, rand: Rand, y: number, relief: number, bottom: number, color: Paint, lit: string) {
  const profile: number[] = []
  const phase = rand()*TAU
  let rough = 0
  for (let x=-PAD; x<=960+PAD; x+=2) {
    rough = rough*0.87+(rand()-0.5)*6
    const slope = 0.52*sin(x*0.014 + phase) + 0.32*cos(x*0.029) + 0.16*sin(x*0.087+phase)
    const h = y + relief*(slope-0.95*Math.abs(x-490)/490) + rough
    profile.push(x,h)
  }
  poly(c, color, -PAD,bottom, ...profile, 960+PAD,bottom)
  for (let i=0; i<profile.length-10; i+=4) {
    const x = profile[i], h = profile[i+1], dir = x<510 ? 1 : -1
    if ((profile[i+9]-h)*dir > 2 && rand()<0.66)
      poly(c,lit, x,h, profile[i+8],profile[i+9], x+dir*rand()*49,h+12+rand()*32)
  }
}

function pagoda(c: Pen, x: number, bottom: number, scale: number, tiers: number, ink: string) {
  c.save()
  c.translate(x,bottom)
  c.scale(scale,scale)
  box(c,ink,-26,-tiers*26,52,tiers*26+5)
  for (let i=0; i<tiers; i++) {
    const y = -25-i*26, w = 72-5*i
    box(c,ink,-w*0.55,y-3,w*1.1,31)
    for(let j=-2;j<=2;j++) {
      box(c, '#ffb551c9', j*8-1.8, y+12, 3.6, 6.5)
      box(c, ink, j*8-2, y+14, 4, 0.7)
    }
    box(c,ink,-w*0.74,y+18,w*1.48,2.9)
    for (let j=-5; j<=5; j++) box(c,ink,j*w*0.134-0.8,y+10,1.6,11)
    box(c,ink,-w*0.7,y+11,w*1.4,1.6)
    // Upturned eaves, with warm catching light along the tiles.
    c.beginPath()
    c.moveTo(-w,y-9)
    c.quadraticCurveTo(-w*0.5,y+2,0,y-27)
    c.quadraticCurveTo(w*0.5,y+2,w,y-9)
    c.lineTo(w-8,y+1)
    c.lineTo(w-18,y+4)
    c.lineTo(0,y+10)
    c.lineTo(-w+18,y+4)
    c.lineTo(-w+8,y+1)
    c.closePath()
    c.fillStyle=ink
    c.fill()
    c.strokeStyle='#ffe3ad80'
    c.lineWidth=1.1
    c.beginPath()
    c.moveTo(-w,y-9)
    c.quadraticCurveTo(-w*0.5,y+2,0,y-27)
    c.quadraticCurveTo(w*0.5,y+2,w,y-9)
    c.stroke()
    for (const side of [-1,1]) {
      const k = side*(w-9)
      box(c,ink,k,y,1.2,9)
      disk(c,ink,k,y+10,1.8)
    }
  }
  const top = -tiers*26-25
  poly(c,ink,-7,top+6,0,top-36,7,top+6)
  for(let j=0;j<4;j++) disk(c,ink,0,top-j*5,6-j)
  c.restore()
}

function maple(c: Pen, x: number, y: number, angle: number, size: number, color: string) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(size, size)
  poly(c,color, -0.05,0.86, 0,0.24, -0.8,0.22, -0.4,0.05, -1,-0.44,
       -0.25,-0.27, -0.35,-0.86, -0.1,-0.65, 0,-1.29, 0.21,-0.29,
       0.68,-0.76, 0.48,-0.21, 1,0.07, 0.15,0.26)
  c.restore()
}
function bough(c: Pen, rand: Rand, x: number, y: number, w: number, a: number, depth: number) {
  const endX = x+w*cos(a), endY = y+w*sin(a)
  const bendX = x+w*0.52*cos(a+0.24), bendY = y+w*0.52*sin(a+0.24)
  const t = w*(0.03+depth*0.015), ink='#391127'
  c.beginPath()
  c.moveTo(x,y-t)
  c.quadraticCurveTo(bendX,bendY-t,endX,endY-t*0.53)
  c.lineTo(endX,endY+t*0.53)
  c.quadraticCurveTo(bendX,bendY+t*0.65,x,y+t)
  c.fillStyle=ink
  c.fill()
  disk(c,ink,endX,endY,t*0.61)
  line(c,'#e4472c',t*0.16,x,y+t,bendX,bendY+t*0.28,endX,endY+t*0.48)
  if (depth>0) {
    bough(c,rand,endX,endY,w*(0.74+rand()*0.17),a+0.23+rand()*0.44,depth-1)
    bough(c,rand,endX,endY,w*(0.62+rand()*0.18),a-0.31-rand()*0.36,depth-1)
  }
  for (let j=0;j<18;j++) {
    const k = rand()*TAU, u = rand()
    const color = u<0.23 ? '#4d132a' : u<0.5 ? '#841129' : u<0.78 ? '#b82320' : '#e73713'
    maple(c,endX+cos(k)*rand()*41,endY+sin(k)*rand()*22,k,3+rand()*9,color)
  }
}

function cedar(c: Pen, rand: Rand, x: number, y: number, size: number) {
  const p='#461a32'
  poly(c,p,x-size*0.02,y,x-2,y-size,x+size*0.02,y)
  for(let i=0;i<14;i++) {
    const w=(rand()+0.9)*size*(i+4)*0.008, h=y-size*(1-i*0.055)
    const tip=x+w*(i%2 ? 1 : -1)
    line(c,p,1,x,h,tip,h-w*0.2)
    for(let j=0;j<15;j++) disk(c,p,tip+(rand()-0.5)*w,h-w*0.17-rand()*size*0.054,size*(0.005+rand()*0.032))
  }
}

function temple(c: Pen, rand: Rand, g: number, front: boolean) {
  if (!front) {
    ridge(c,rand,g*0.68,48,g,ramp(c,g*0.55,g,'#c45556','#ffe291'),'#ffe59c56')
    ridge(c,rand,g*0.765,30,g,ramp(c,g*0.6,g,'#a04552','#ffbb63'),'#ffb1714f')
    pagoda(c,213,g-18,0.54,3,'#853747')
    pagoda(c,284,g-17,0.33,2,'#a2444c')
    ridge(c,rand,g*0.89,34,g,ramp(c,g*0.68,g,'#7e3047','#ed835a'),'#fbc07448')
    return
  }
  pagoda(c,827,g-19,1.12,5,'#571c32')
  pagoda(c,932,g-16,0.89,2,'#49152c')
  pagoda(c,737,g-8,0.63,2,'#6f263a')
  ridge(c,rand,g*0.96,29,g,ramp(c,g*0.8,g,'#4b1a33','#c45345'),'#ffb4452c')
  // Backlit valley fog keeps the combat plane clear.
  box(c,ramp(c,g*0.65,g,'#ffb76b00','#ffc8767d','#ffb75fde'),-PAD,g*0.65,WIDTH,g*0.35)
  for(let i=0;i<44;i++) {
    const side=(i%2 ? 1 : -1), x=rand()*145
    cedar(c,rand,side>0 ? x : 960-x,g,(1-x/156)*(54+rand()*84)+14)
  }
  bough(c,rand,-43,g*0.32,90,-0.45,4)
  c.save()
  c.translate(987,g*0.05)
  c.scale(-0.66,0.72)
  bough(c,rand,0,0,110,-0.1,3)
  c.restore()
}

function skyline(c: Pen, rand: Rand, g: number, depth: number) {
  const ink = ['#3982a1','#285375','#142950'][depth]
  const step = (depth+1)*2.7
  for (let x=-PAD; x<960+PAD;) {
    const w = (14+rand()*28)*(depth*0.68+0.9)
    const y = g*(0.82+depth*0.087-rand()*0.24) - Math.abs(x-480)*0.16
    box(c,ink,x,y,w,g-y)
    box(c,ink,x+w*0.25,y-w*0.23,w*0.5,w*0.25)
    if (rand()<0.39) {
      const mastY = y-8-rand()*55
      box(c,ink,x+w*0.49,mastY,1.2,y-mastY)
      disk(c,'#ff9280',x+w*0.5,mastY,1.3)
    }
    box(c,'#08194342',x,y,w*0.4,g-y)
    const windows = rand()<0.25 ? '#ffc58593' : '#93ecfa78'
    for (let i=x+step/2; i<x+w-step; i+=step)
      for (let j=y+step; j<g; j+=step) {
        if (rand()<0.38) box(c,windows,i,j,step*0.51,step*0.37)
      }
    x+=w-1
  }
  box(c, ramp(c,g*0.38,g,'#60efff00','#42cbe441','#98efedce'),-PAD,g*0.38,WIDTH,g*0.62)
}
function city(c: Pen, rand: Rand, g: number, front: boolean) {
  if (!front) {
    skyline(c,rand,g,0)
    skyline(c,rand,g,1)
    return
  }
  skyline(c,rand,g,2)
  const ink = '#101932'
  for(const side of [1,-1]) {
    c.save()
    c.translate(side===1 ? 0 : 960,0)
    c.scale(side,1)
    const y = g*(side===1 ? 0.38 : 0.55)
    box(c,ink,-PAD,y,130,g-y)
    box(c,'#244567',20,y,68,g-y)
    for (let j=0;j<6;j++) {
      box(c,ink,28,y+j*29+7,48,20)
      for (let i=0;i<5;i++) {
        if (rand()<0.67) box(c,'#47b3c8',30+i*9,y+j*29+10,6,10)
      }
    }
    // Suspend the canopy wires from a visible aircraft beacon,
    // so they have a natural end when the camera climbs above them.
    const mast=side===1 ? 252 : 237
    box(c,ink,mast-1.3,-25,2.6,g-87)
    box(c,ink,mast-14,-20,28,4)
    disk(c,'#ffa489',mast,-28,2)
    glow(c,mast,-28,14,'#ff5794ac')
    for (let i=0; i<3; i++) {
      c.beginPath()
      c.moveTo(-PAD,y-105+i*6)
      c.quadraticCurveTo(102, y+69+i*31, mast-12+i*12, -18)
      c.strokeStyle=ink
      c.lineWidth=2-i*0.63
      c.stroke()
    }
    const pole=side===1 ? 48 : 151, pole2=side===1 ? 251 : 237
    box(c,ink,pole,y-77,6,g-y+77)
    for(let i=0;i<2;i++) box(c,ink,pole-26,y-66+i*17,54,4)
    box(c,'#192b47',pole2-1,g-114,3,99)
    for(let i=0;i<2;i++) box(c,'#192b47',pole2-12,g-106+i*11,24,2)
    for(let j=0;j<3;j++) {
      c.beginPath()
      c.moveTo(pole,y-66+j*9)
      c.quadraticCurveTo((pole+pole2)/2,g-16+j*9,pole2,g-106+j*6)
      c.strokeStyle='#192b47'
      c.lineWidth=1.4-j*0.3
      c.stroke()
    }
    disk(c,'#ff6989',pole+3,y-76,2.6)
    glow(c,pole+3,y-76,19,'#fa164da8')
    // A neon insignia with three tapered strokes.
    const t = side===1 ? '#ff456d' : '#1ffff5'
    box(c,ink,91,y+6,39,102)
    box(c,t,95,y+11,30,92)
    box(c,'#161429',97,y+13,26,88)
    for(let j=0; j<3; j++) {
      const k = y+23+j*26
      line(c,t,3,117,k-5,102,k+6,116,k+12)
      line(c,'#fffddb',1,117,k-5,102,k+6,116,k+12)
    }
    glow(c,110,y+55,75,t+'65')
    box(c,'#6de6f7',-PAD,y-2,130,2.2)
    for(let i=0;i<5;i++) box(c,ink,i*44,g-67,3,49)
    for(let i=0;i<2;i++) box(c,ink,-PAD,g-65+i*18,PAD+179,3)
    box(c,t,-PAD,g-66,PAD+179,1.2)
    c.restore()
  }
}

function keep(c: Pen, x: number, bottom: number, height: number, w: number, ink: string) {
  const y = bottom-height
  box(c,ink,x-w,y,2*w,height)
  for(let j=-1;j<=1;j++) {
    const mid=x+j*w*0.74, spike=y-w*(j===0 ? 2.85 : 1.58)
    poly(c,ink,mid-0.42*w,y+4,mid,spike,mid+0.42*w,y+4)
    line(c,'#ff632866',1.5,mid-0.39*w,y,mid,spike)
    disk(c,'#ff753e',mid,spike,1.3)
    for (let k=y+w*0.41; k<bottom; k+=w*1.2)
      poly(c,'#ff7633bd',mid-1.3,k,mid,k-w*0.34,mid+1.4,k,mid,k+w*0.4)
  }
  box(c,ink,x-w*1.27,y-3,w*2.54,6)
  box(c,ink,x-w*1.16,y+w*1.04,w*2.32,4)
  box(c,'#2e091f7d',x,y,w,height)
}
function citadel(c: Pen, rand: Rand, g: number, front: boolean) {
  if (!front) {
    ridge(c,rand,g*0.65,59,g,ramp(c,0.46*g,g,'#780f32','#ff8a34'),'#ffd3564b')
    for (let i=0;i<48;i++) {
      const x=rand()*WIDTH-PAD
      keep(c,x,g,g*0.1+rand()*(55+Math.abs(x-480)*0.13),3+rand()*10,'#892238')
    }
    for (let i=-5;i<=5;i++) keep(c,480+i*31,g,g*(0.14+0.041*Math.abs(i)),15,'#5b1232')
    keep(c,480,g,0.205*g,14,'#5b1232')
    poly(c,'#ffba34',480,g*0.78,490,g*0.82,490,g,470,g,470,g*0.82)
    box(c,ramp(c,g*0.52,g,'#fb443500','#ff832c','#fff8a0'),-PAD,g*0.5,WIDTH,g*0.5)
    return
  }
  for (const side of [1,-1]) {
    c.save()
    c.translate(side===1 ? 0 : 960,0)
    c.scale(side,1)
    keep(c,221,g,g*0.26,19,'#67132e')
    keep(c,168,g,g*0.33,25,'#480c28')
    keep(c,79,g,g*(side===1 ? 0.45 : 0.5),32,'#2e1026')
    keep(c,29,g,g*0.52,39,'#200e24')
    c.restore()
  }
  ridge(c,rand,g*0.95,25,g,ramp(c,g*0.7,g,'#480c28','#a52425'),'#ff4e276b')
  box(c,ramp(c,g*0.62,g,'#ff3c1300','#ff7b2552','#ffd457c4'),-PAD,g*0.62,WIDTH,g*0.38)
  for (const side of [1,-1]) {
    c.save()
    c.translate(side===1 ? 0 : 960,0)
    c.scale(side,1)
    const h = g*0.23
    for(let j=0;j<3;j++) {
      c.beginPath()
      c.moveTo(-PAD,21-j*8)
      c.quadraticCurveTo(21,h+42+j*19,119+j*23,h+j*15)
      c.lineWidth=4-j*1.1
      c.strokeStyle='#280b22'
      c.stroke()
    }
    box(c,'#230c26',114,h-14,6,g-h+15)
    poly(c,'#320d24',104,h-3,117,h-39,130,h-3)
    box(c,'#220a1d',100,h,74,5)
    poly(c,'#8d0d21',123,h+3,167,h+3,167,h+94,159,h+82,161,h+102,142,h+80,123,h+102)
    line(c,'#f95723',1,127,h+6,127,h+84,144,h+73,163,h+87,163,h+6)
    poly(c,'#ff832e',145,h+19,155,h+46,145,h+66,135,h+46)
    poly(c,'#8d0d21',145,h+29,149,h+46,145,h+55,141,h+46)
    c.restore()
  }
}

const groundColors = [
  ['#fca85d','#a34236','#492139','#170f22'],
  ['#72e6e4','#1f667e','#1c3352','#090e22'],
  ['#ff8a32','#91242a','#4f1325','#180a1b'],
  ['#d0fcab','#32877b','#22555c','#13172d'],
  ['#ffe595','#ad407e','#472264','#11132e'],
  ['#9dfffe','#506bc7','#262d74','#0b0b2b']
]
function floor(c: Pen, rand: Rand, g: number, h: number, stage: number) {
  const y=g-23, height=h-y
  const [rim, sheen, shade, ink] = groundColors[stage]
  box(c, ramp(c,y,h,rim,sheen,shade,ink),-PAD,y,WIDTH,height)
  box(c, ramp(c,y,y+29,sheen,ink+'cc',shade+'00'),-PAD,y,WIDTH,29)
  box(c, ink, -PAD,y+1,WIDTH,6)
  box(c, rim, -PAD,y,WIDTH,1.4)
  box(c, rim+'88', -PAD,y+7,WIDTH,1.8)
  // Converging joints and a narrow illuminated strip on each tile edge.
  const cx = [575,373,480,455,613,510][stage]
  for(let i=-8;i<=8;i++) {
    const a = cx+i*89, b = cx+i*(89+height*0.96)
    if (stage===0 && i%3!==0) continue
    line(c,ink+'99',1.8,a,y+8,b,h)
    line(c,rim+'66',0.9,a+2,y+8,b+2,h)
  }
  for(let k=12;k<height;k*=stage===0 ? 1.55 : 1.87) {
    box(c,ink+'bb',-PAD,y+k,WIDTH,0.7+k/45)
    box(c,rim+'66',-PAD,y+k-0.9,WIDTH,0.85)
  }
  for(let i=0;i<1450;i++) {
    const x = rand()*WIDTH-PAD, level=rand(), size=rand()**3
    box(c,rand()<0.45 ? ink+'64' : rim+'4c',x,y+9+level*(height-9),1+size*43,0.35+level*size*2.6)
  }
  const light = ['#ffd27560','#b5fff767','#ff632378','#c9f79e9c','#ffdcbd94','#c2f6ff9e'][stage]
  for (const x of stage === 1 ? [110,cx,850] : [cx]) {
    const tint = x===110 ? '#ff488a7e' : light
    for (let i=0;i<240;i++) {
      const t=rand(), w=(0.8+t)*rand()*40
      box(c,tint,x-w*0.5+(rand()-rand())*(50+t*170),y+9+height*t,w,0.35+rand()*2)
    }
  }
  if(stage===1) {
    for(let i=-11;i<=11;i++) {
      const x=480+i*49
      box(c,'#49d4fe',x-8,y+2,16,2)
      if (Math.abs(i)<4) continue
      poly(c,'#ffcc3caa',x,g+20,x+18,g+20,x+2,g+29,x-17,g+29)
    }
    for(const y1 of [17,31]) box(c,'#72eeff73',-PAD,g+y1,WIDTH,1.5)
  } else if(stage===2) {
    c.save()
    c.translate(480,g+18)
    c.scale(1,0.17)
    for(const r of [150,155,210,218]) {
      c.beginPath()
      c.arc(0,0,r,0,TAU)
      c.lineWidth=4
      c.strokeStyle='#ff9939cf'
      c.stroke()
    }
    for(let i=0;i<36;i++) {
      c.rotate(TAU/36)
      poly(c,'#f97327',179,-11,200,0,179,11,186,0)
      if(i%3===0) poly(c,'#ef7033',146,-7,56,0,146,7)
    }
    c.restore()
  }
  if(stage===3){
    for(let i=0;i<133;i++){
      const x=rand()*WIDTH-PAD,t=rand(),v=y+11+t*height
      poly(c,rand()<.5?'#ffb4baa9':'#ff69809b',x-7,v+2,x+3,v-3,x+6,v,x+1,v+2)
    }
  }else if(stage===4){
    // Double rails and a segmented strip light.
    for(const v of [g+27,g+35]){
      box(c,ink,-PAD,v,WIDTH,5)
      box(c,'#9dfaffb8',-PAD,v,WIDTH,1.6)
    }
    for(let i=0;i<42;i++)box(c,'#ff75e0',i*24,y+3,17,1.8)
  }else if(stage===5){
    c.save()
    c.translate(510,g+16)
    c.scale(1,.15)
    for(let i=0;i<12;i++){
      c.rotate(TAU/12)
      const length=i%3?192:298
      poly(c,'#b4ebffba',length,0,120,20,141,0,120,-20)
      line(c,'#89ecffc4',3,120,-20,64,-17,120,20)
    }
    c.restore()
  }
  // Sharply inked foreground rubble, well below the feet.
  for(let i=0;i<210;i++) {
    const x=rand()*WIDTH-PAD, w=rand()**2*93, top=h-height*(0.17+rand()*0.16)
    poly(c,ink+'e1',x-w,h,x-w*0.7,top+18,x,top+7,x+w*0.8,top+11,x+w,h)
    line(c,shade,0.8,x-w*0.68,top+18,x,top+6)
  }
  box(c,ramp(c,g+16,h,'#100e2000','#100a1ce8'),-PAD,g+16,WIDTH,h-g-16)
  if (stage===0) {
    for(let i=0;i<45;i++) {
      const x=rand()*WIDTH-PAD
      if (Math.abs(x-480)>180) maple(c,x,g+rand()*50,rand()*TAU,rand()*8,'#dc491fba')
    }
  }
}

function breeze(c: Pen, time: number, g: number) {
  for(let i=0; i<6; i++) {
    const x = (time*13+i*20+230)%1120-80, y=g*0.39+20*sin(i*2+time*0.64)
    const lift=sin(i+time*4)*4, w=4+i%3
    poly(c,'#5e2431',x-w,y-lift,x,y-1,x+w,y-lift,x,y+2)
  }
  for(let i=0;i<21;i++) {
    const t=time+3*i, s=t*1.3
    const y=(t*(17+i%9))%(g+52)-35
    const x=(t*(35+i%17)+sin(s)*19)%1070-55
    maple(c,x,y,s,1.6+1.1*(i%5)*(0.72+0.28*sin(s)),i%3 ? '#d93219d9' : '#851633bf')
  }
}
function rain(c: Pen, time: number, g: number) {
  c.beginPath()
  for(let i=0;i<120;i++) {
    const t=(time*(372+(i%7)*31)+i*281)%(g+88)
    const x=(i*127)%1090-t*0.24, y=t-33
    c.moveTo(x,y)
    c.lineTo(x+4,y-17)
  }
  for(let i=0;i<38;i++) {
    const t = (time*2.2+i*0.17)%1
    if(t>0.38) continue
    const x = (i*215+Math.floor(time*2.2+i*0.17)*74)%960
    const y = g-10+(i*43)%82
    c.moveTo(x+t*31,y)
    c.ellipse(x,y,t*31,t*6,0,0,TAU)
  }
  c.lineWidth=0.82
  c.strokeStyle='#baffff72'
  c.stroke()
}
function sparks(c: Pen,time: number,g: number) {
  c.beginPath()
  for (let i=0;i<78;i++) {
    const t=time*(28+i%31)+i*183
    const x=480+sin(i*3.7)*478+sin(t*0.06)*19, y=g+30-t%(g*1.3)
    c.moveTo(x,y)
    c.lineTo(x+cos(t*0.06)*2,y-2-i%4)
  }
  c.lineWidth=1.5
  c.strokeStyle='#ffec82cc'
  c.stroke()
}

function plate(top: number, bottom: number, draw: (ctx: Pen) => void, scale=2) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH*scale
  canvas.height = Math.ceil((bottom-top)*scale)
  const c = canvas.getContext('2d')!
  c.scale(scale,scale)
  c.translate(PAD,-top)
  draw(c)
  return canvas
}

function grain(c: Pen, g:number, rand: Rand) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 192
  const t = tile.getContext('2d')!
  const pixels=t.createImageData(192,192)
  for(let i=0;i<pixels.data.length;i+=4) {
    const v = rand()>0.5 ? 255 : 0
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v
    pixels.data[i+3]=Math.floor(rand()*17)
  }
  t.putImageData(pixels,0,0)
  c.fillStyle=c.createPattern(tile,'repeat')!
  c.fillRect(-PAD,0,WIDTH,g)
}
const SKY_TOP=240, OVERHANG=144

function prepare(stage:number,height:number,ground:number){
  const rand=seed(1299+stage)
  const scene=[temple,city,citadel,...annexes][stage]
  const skyPlate=plate(-SKY_TOP,ground,c=>{
    const high=seed(303+stage)
    box(c,ramp(c,-SKY_TOP,0,upperSky[stage],horizons[stage]),-PAD,-SKY_TOP,WIDTH,SKY_TOP+1)
    for(let i=0;i<180;i++){
      const x=high()*WIDTH-PAD, y=-high()*SKY_TOP
      disk(c,'#ffffff85',x,y,high())
      if(i%6===0){
        const w=20+high()*152
        poly(c,'#ffcdec21',x-w,y,x,y-8,x+w,y-11,x+w*.3,y-6)
      }
    }
    if(stage<3)sky(c,stage,ground,rand)
    else annexSky(c,stage-3,ground,rand)
  },1)
  const back=plate(0,ground,c=>scene(c,rand,ground,false))
  const mid=plate(-OVERHANG,ground,c=>{
    scene(c,rand,ground,true)
    grain(c,ground,rand)
  })
  const deck=plate(ground-24,height,c=>floor(c,rand,ground,height,stage))
  return {stage,height,ground,skyPlate,back,mid,deck}
}

type Scene=ReturnType<typeof prepare>
let cache:{stage:number,height:number,ground:number,base?:Scene,annex?:Scene}|undefined

function paintSky(c:Pen,scene:Scene,lift:number,pan:number){
  const {skyPlate,ground,height}=scene
  const y=Math.min(SKY_TOP,lift*.63)
  c.drawImage(skyPlate,-PAD-pan*5,y-SKY_TOP,WIDTH,skyPlate.height)
  // Cap the horizon under the distant hills, including very tall displays.
  if(y+ground<height)
    c.drawImage(skyPlate,0,skyPlate.height-4,WIDTH,1,-PAD,y+ground-2,WIDTH,height-ground-y+4)
}

function paintLandscape(c:Pen,scene:Scene,lift:number,pan:number,time:number,x:number,reduced:boolean){
  const {back,mid,deck,stage,ground,height}=scene
  c.save()
  if(x){
    // Keep moving props inside their own area. With reduced motion, the
    // same reveal passes across two stationary views instead of a fast pan.
    const left=x<0
    const edge=left?x+961:x-1, far=left?0:960
    c.beginPath()
    c.moveTo(far,0)
    // The same splintered edge clips both plates. Keep the offsets inside
    // their painted overscan, even at full horizontal camera deflection.
    for(let i=0;i<height/17;i++){
      const dx=i*23%17-8,y=i*17
      c.lineTo(edge+dx,y)
      c.lineTo(edge-dx*.53,y+9)
    }
    c.lineTo(edge,height)
    c.lineTo(far,height)
    c.clip()
    if(!reduced)c.translate(x,0)
  }
  const y=ground+lift
  const far=Math.max(lift-20,lift*.69)
  if(far<height)c.drawImage(back,-PAD-pan*9,far,WIDTH,back.height/2)
  if(stage===4)commuter(c,time,y)
  if(lift-OVERHANG<height)c.drawImage(mid,-PAD-pan*21,lift-OVERHANG,WIDTH,mid.height/2)
  if(y-24<height)c.drawImage(deck,-PAD,y-24,WIDTH,deck.height/2)
  c.restore()
}

export function drawArena(ctx: Pen, stage: number, height: number, ground: number, time: number, pan: number, view?:ArenaView): void {
  if(!cache || cache.stage!==stage || cache.height!==height || cache.ground!==ground)
    cache={stage,height,ground}
  const t=view?.travel??0, lift=view?.lift??0, side=view?.side??1
  const shift=Math.max(-1,Math.min(1,pan))
  const reduced=view?.reduced??false
  if(reduced)time=0
  // Only the brief handoff needs both areas. Prepaint the destination
  // during the crack so traversal never reconstructs layers per frame.
  if(t<1)cache.base??=prepare(stage,height,ground)
  if(view?.fracture || t>0)cache.annex??=prepare(stage+3,height,ground)
  if(t===1)cache.base=undefined
  const {base,annex}=cache
  ctx.save()
  if(t<1 && base)paintSky(ctx,base,lift,shift)
  if(t>0 && annex){
    ctx.save()
    ctx.globalAlpha*=t
    paintSky(ctx,annex,lift,shift)
    ctx.restore()
  }
  // The horizon changes slowly while the moving floor carries the scene.
  if(t<1 && base)paintLandscape(ctx,base,lift,shift,time,-side*960*t,reduced)
  if(t>0 && annex)paintLandscape(ctx,annex,lift,shift,time,side*960*(1-t),reduced)
  const y=ground+lift
  if(stage===0 && t<.5)breeze(ctx,time,y)
  else if(stage===1 && t<.5)rain(ctx,time,y)
  else sparks(ctx,time,y)
  if(view){
    if(view.fracture<1 && !t && view.otherWallX!=null){
      ctx.save()
      ctx.globalAlpha*=1-view.fracture
      breach(ctx,stage,height,y,{...view,fracture:0,wallX:view.otherWallX,wallY:undefined,side:side===1?-1:1})
      ctx.restore()
    }
    breach(ctx,stage,height,y,view)
    winds(ctx,height,y,time,view)
  }
  ctx.restore()
}
