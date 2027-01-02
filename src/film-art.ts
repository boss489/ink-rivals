import {lookFor} from './wardrobe'
import {box,disk,glow,line,poly,ramp,TAU,type Pen} from './arena-ink'
import {drawArena} from './arena'
import {landmark} from './landmarks'
import {drawFighter} from './fighter'
import {MOVES,type Match} from './combat'
import {acts,actStart,rivals} from './story'
import type {Fighter,Mode,Move} from './types'
import type {Profile} from './progress'
import type {Playback} from './cinematics'

const {sin,cos,PI}=Math
const ink='#100e1b',paper='#fff3d4',red='#f04630'
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
function arc(c:Pen,color:string,width:number,r:number,a=0,b=TAU){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,a,b);c.stroke()
}

// A broken brush circle with flecks dragged along its tangent.
function seal(c:Pen,color:string,t:number){
  c.save()
  c.rotate(-t*.22)
  arc(c,color,7,128,.7,5.95)
  arc(c,paper,1.6,135,.4,4.42)
  arc(c,color,3,140,3.1,6.12)
  for(let i=0;i<36;i++){
    c.rotate(2.4)
    const r=119+i*17%40
    poly(c,color,r,0,r+2+i%4,1,r-1,5+i%11)
  }
  c.restore()
}

function writing(c:Pen,q:number){
  // 소리. The last vertical stroke is completed by the smaller brush.
  const paths=[[ -69,-55,-82,-24,-107,-8 ],[-70,-44,-35,-12],[-71,-5,-71,34],
    [-116,36,-17,33],[4,-44,59,-47,58,-10,7,-8,9,32,69,27],[97,-60,96,55]]
  paths.forEach((path,i)=>{
    const progress=clamp(q*6-i)*(path.length/2-1)
    for(let j=0;j<progress;j++){
      const k=j*2,x=path[k],y=path[k+1],a=clamp(progress-j)
      const endX=x+a*(path[k+2]-x),endY=y+a*(path[k+3]-y)
      line(c,ink,i===5?10:12,x,y,endX,endY)
      if(a<1){
        disk(c,ink,endX,endY,8)
        poly(c,'#463042',endX,endY,endX+5,endY-30,endX+23,endY-40,endX+23,endY-22)
        line(c,'#d68248',13,endX+14,endY-31,endX+116,endY-243)
        line(c,ink,15,endX+14,endY-31,endX+21,endY-46)
      }
    }
  })
}

// Act-specific inserts, animated independently of the landscape.
function relic(c:Pen,act:number,color:string,u:number,ending:boolean){
  const q=ease((u-.06)/.8)
  c.save()
  c.translate(0,sin(u*TAU)*5)
  if(act===0){
    if(!ending){
      // Broken cord and negative space where the dojo crest used to hang.
      c.rotate(.11*sin(u*8))
      poly(c,ink,-155,-95,160,-95,155,94,-151,96)
      box(c,'#773036',-146,-86,294,173)
      box(c,'#441e2b',-139,-80,281,161)
      disk(c,'#291827',0,0,70)
      arc(c,'#ce7451',3,72)
      for(const s of [-1,1]){
        line(c,paper,6,s*64,-92,s*44,-56,s*(53+18*sin(8*u)), -26)
        disk(c,'#fd6235',s*64,-92,7)
      }
    }else{
      // Black Current crest under the two halves of the mask.
      disk(c,ink,0,0,52)
      arc(c,paper,4,48)
      for(let i=0;i<3;i++){
        c.rotate(TAU/3)
        poly(c,color,-8,4,14,-36,33,-21,11,-22)
      }
      for(const s of [-1,1]){
        c.save();c.scale(s,1);c.translate(q*56,12*q*s);c.rotate(q*.32)
        poly(c,ink,0,-86,92,-130,105,-12,58,80,0,113,-9,15)
        poly(c,red,0,-77,83,-112,93,-16,51,66,1,104,10,36,-5,4,11,-32)
        poly(c,'#ff9965',14,-69,76,-104,51,-62,77,-68,55,-31)
        poly(c,ink,4,-12,85,-44,60,9,27,19)
        poly(c,paper,19,-9,74,-33,49,-3)
        poly(c,ink,0,77,24,39,49,34,25,64)
        c.restore()
      }
    }
  }else if(act===1||act===2){
    // A compass shard, then the interlocking wards of the fortress.
    c.rotate((ending?-1:1)*q*PI*.5)
    for(let i=0;i<4;i++){
      c.rotate(PI/2)
      c.save()
      c.translate(0,-(act===1?8:60)*(ending?1-q:q))
      const face=i===0?paper:act===1?'#296589':'#664266'
      poly(c,ink,-64,-81,0,-125,64,-81,0,0)
      poly(c,face,-54,-78,0,-116,54,-78,0,-9)
      poly(c,color,0,-116,54,-78,0,-9,21,-78)
      line(c,ink,5,-36,-75,0,-95,34,-75)
      c.restore()
    }
    disk(c,ink,0,0,21);disk(c,color,0,0,12)
  }else if(act===3){
    if(!ending){
      c.translate(114-228*q,14+9*sin(u*8));c.rotate(.07*sin(u*9))
      poly(c,'#c4794c',-155,-28,-80,52,87,52,160,-42,0,-12)
      poly(c,paper,-155,-28,0,0,160,-42,86,44,-82,44)
      poly(c,'#ee9e67',-83,44,-4,-97,36,44)
      poly(c,paper,-4,-97,89,44,1,44)
      line(c,ink,4,-3,-86,4,35)
      for(let i=0;i<5;i++){
        const x=sin(i+u*6)*64
        line(c,color,4,x-123+i*13,59+10*i,x+90,59+10*i)
      }
    }else{
      c.rotate(-.1)
      box(c,paper,-153,-101,306,202)
      for(let i=0;i<7;i++){
        const x=-127+i*40
        box(c,'#a18065',x,-98,2,195)
        for(let j=0;j<5;j++)box(c,'#473440',x+9,-74+j*22,10+(i*j)%13,7)
        if(i<6&&q>i/6)box(c,red,x+8,47,21,21)
      }
      box(c,ink,-160,-104,16,208)
    }
  }else if(act===4){
    if(ending){
      box(c,paper,-154,-90,308,180)
      writing(c,q)
    }else{
      c.rotate(-.3+.5*q)
      poly(c,'#84d5da',-85,-83,-4,-134,86,-82,107,31,8,121,-86,84)
      poly(c,'#184659',-73,-74,-5,-121,74,-77,95,26,6,112,-77,78)
      disk(c,'#102338',0,-12,51)
      poly(c,'#102338',-68,80,0,-40,61,63,8,113)
      for(const s of [-1,1]){
        const x=s*21
        line(c,paper,4,x-10,-10,x,-7,x+10,-11)
        disk(c,paper,x,-11,6*ease((u-.68)*6))
      }
      poly(c,'#c0ffff60',-83,-81,-4,-125,55,-91,-80,51)
      line(c,paper,3,3,-131,83,-78,108,31)
    }
  }else if(act===5||act===6){
    // Bell on a pivot with a separately swinging clapper.
    c.translate(0,-88);c.rotate(sin(9*u)*(act===6?.39:.1))
    line(c,ink,12,0,0,0,-250)
    disk(c,ink,0,0,25);disk(c,color,0,0,13)
    const metal=act===5?ramp(c,0,183,'#ffc051','#e54419','#ffed7c'):'#db893b'
    poly(c,ink,-130,175,-84,123,-66,31,0,2,66,31,84,123,130,175)
    poly(c,metal,-112,166,-75,121,-58,38,0,12,58,38,75,121,112,166)
    poly(c,'#862a36',21,23,58,39,75,122,103,158,11,161,35,96)
    line(c,ink,7,-76,126,74,126)
    line(c,paper,5,-110,161,107,161)
    disk(c,ink,0,81,29);disk(c,color,0,81,21)
    disk(c,paper,53*sin(u*9-1),184,15)
  }else if(act===7){
    for(let i=-3;i<=3;i++){
      c.save();c.translate(0,66);c.rotate(i*(.13+q*.38))
      const bloom=i%2?'#df546d':color
      poly(c,ink,0,0,-51,-76,0,-190,55,-70)
      poly(c,bloom,0,0,-46,-77,0,-179,50,-70)
      poly(c,paper,0,-179,47,-70,4,-6,21,-90)
      c.restore()
    }
    disk(c,'#fdda6d',0,64,23)
  }else if(act===9&&ending){
    c.rotate(-.08)
    box(c,paper,-182,-95,364,190)
    writing(c,q)
    if(q>.98)box(c,red,130,39,30,32)
  }else{
    c.rotate(-.08)
    box(c,paper,-205,-111,410,222)
    for(const s of [-1,1])box(c,'#654040',s*198-9,-121,18,242)
    if(act===8&&!ending){
      for(let i=-4;i<=4;i++)for(let j=0;j<5;j++)
        line(c,ink,4,i*34-11,-83+j*24,i*34+9,-86+j*24,i*34-2,-69+j*24)
      box(c,red,114,44,48*q,46*q)
    }else{
      for(let j=-4;j<=4;j++){
        const a=ease(q*2-Math.abs(j)*.22)
        line(c,ink,5,-174,0,-99,0,-32,20*j*a, -32+199*a,20*j*a)
        disk(c,red,-32+199*a,20*j*a,6)
      }
    }
  }
  c.restore()
}

function shore(c:Pen,u:number){
  box(c,ramp(c,-210,200,'#fc9256','#ffe9af','#ce835d'),-620,-260,1240,520)
  for(let j=3;j>=0;j--){
    c.beginPath();c.moveTo(-700,-280)
    for(let x=-700;x<=700;x+=10)c.lineTo(x,-96+j*17+13*sin(x*.012+u*8)+19*cos(x*.007-u*4)+6*sin(j+x*.052+u*14))
    c.lineTo(700,-280);c.fillStyle=['#225079','#2395ad','#7ae4d4','#fff3cd'][j];c.fill()
  }
  for(let i=0;i<64;i++){
    const x=(i*927+u*112)%1310-665,y=-164+i*19%67
    line(c,'#fffaddb3',2,x,y,x+14+i%26,y-2)
  }
  for(let i=0;i<12;i++)for(const child of [0,1]){
    const a=ease((u*13.5-i-child*.52)*2.1)
    if(!a)continue
    c.save();c.globalAlpha=.85*a
    c.translate(-445+i*99-u*140,104-child*74+15*(i%2)-i*4)
    c.rotate(1.54+.1*sin(i));c.scale(i%2?1:-1,1)
    if(child)c.scale(.69,.69)
    disk(c,'#6f3640',0,14,10)
    poly(c,'#6f3640',-8,13,-7,3,-14,-10,-10,-17,10,-16,13,-8,7,11)
    for(let j=0;j<5;j++)disk(c,'#6f3640',-11+j*5,-20-j*.7,2+j*.5)
    c.restore()
  }
}

function title(c:Pen,tag:string,text:string,color:string,boss:boolean,u:number){
  c.save()
  c.rotate(-.055)
  c.transform(1,0,-.15,1,0,0)
  const slide=1-ease(u*5)
  c.translate((boss?-1:1)*slide*134,0)
  c.globalAlpha=1-slide
  poly(c,ink,-206,-47,234,-79,196,19,230,54,-221,76,-189,15)
  for(let i=0;i<20;i++){
    const y=i*7-65,x=i*29%53
    poly(c,ink,-248+x,y,119,y-5,211+x,y+4,-191,y+8)
    disk(c,ink,-209-x,y+16,i%6)
  }
  poly(c,color,-200,65,248,44,127,67,-219,82)
  const tab=boss?99:70
  poly(c,ink,-tab,-85,tab+13,-89,tab,-44,-tab-17,-42)
  c.fillStyle=color;c.textAlign='center'
  c.font='24px Anton,sans-serif';c.fillText(tag,0,-57)
  c.font='900 '+(boss?90:59)+'px Pretendard,sans-serif'
  c.fillStyle=paper;c.fillText(text,0,36,370)
  c.restore()
}

function burst(c:Pen,color:string,q:number){
  if(q<=0||q>=1)return
  c.save()
  c.globalAlpha=1-q
  glow(c,0,0,234,color)
  for(let i=0;i<37;i++){
    c.rotate(2.4)
    const r=18+q*(122+i*19%235)
    poly(c,i%3?paper:color,r,-6,r*2.1,0,r,7,r*.23,0)
  }
  c.restore()
}

// Reuse a single alpha mask for silhouettes. No video, per-frame canvas
// allocation, pixel readback or CSS filter on the full viewport.
let matte:Pen|undefined
function silhouette(c:Pen,draw:(target:Pen)=>void,color:string,reveal:number){
  if(!matte){
    const surface=document.createElement('canvas')
    surface.width=840;surface.height=600
    matte=surface.getContext('2d')!
  }
  const m=matte
  m.clearRect(0,0,840,600)
  m.save();m.translate(420,500);m.scale(2,2)
  draw(m)
  m.restore()
  m.save()
  m.globalCompositeOperation='source-in'
  box(m,ink,0,0,840,600)
  m.restore()
  c.drawImage(m.canvas, -206,-250,420,300)
  if(reveal>0){
    c.save()
    const x=-235+reveal*515
    c.beginPath();c.moveTo(-230,-260);c.lineTo(x+62,-260);c.lineTo(x-65,46);c.lineTo(-230,46);c.clip()
    draw(c)
    c.restore()
    if(reveal<1)line(c,color,1.4,x+53,-240,x-51,14)
  }
}

// The camera starts off axis, then tracks the characteristic pose of each
// boss. Face height is in fighter coordinates, independent of the viewport.
const framing=[
  {pan:96, tilt:-.08, pose:'idle',   face:139, impact:[127,-14]},
  {pan:-136,tilt:.14, pose:'jump',   face:119, impact:[127,84]},
  {pan:0,  tilt:0,    pose:'charge', face:125, impact:[128,-14]},
  {pan:-70,tilt:-.09, pose:'guard',  face:126, impact:[113,95]},
  {pan:168,tilt:.08,  pose:'idle',   face:130, impact:[127,-14]},
  {pan:-32,tilt:.05,  pose:'charge', face:116, impact:[111,0]},
  {pan:115,tilt:-.18, pose:'jump',   face:121, impact:[95,126]},
  {pan:-142,tilt:0,   pose:'idle',   face:89,  impact:[92,41]},
  {pan:62, tilt:.03,  pose:'idle',   face:129, impact:[127,-14]},
  {pan:-90,tilt:-.12, pose:'guard',  face:109, impact:[127,-14]}
] as const

function omen(c:Pen,act:number,color:string,u:number){
  const q=ease(u)
  c.save()
  if(act===0){
    c.beginPath();c.arc(0,0,122,0,TAU);c.clip()
    disk(c,'#99233c',119-q*250,-56,84)
  }else if(act===1||act===6){
    // Falling feathers and the inverted belfry pendulum.
    for(let i=0;i<14;i++){
      const x=(i%2?-1:1)*(125+i*17+32*sin(i+4*u))
      const y=390*((i*.23+u)%1)-215
      poly(c,act===1?paper:ink,x-30,y-22,x+8,y-8,x+24,y+12,x-4,y)
    }
  }else if(act===2){
    for(let j=0;j<4;j++){
      c.rotate(PI/2)
      const d=48+73*q
      poly(c,ink,-28,-d-50,0,-d,28,-d-50,0,-d-28)
    }
  }else if(act===3||act===9){
    for(let j=0;j<4;j++){
      const y=97+j*19
      c.beginPath();c.moveTo(-760,y)
      for(let i=-7;i<7;i++){
        const x=i*110+40*sin(u*4+j)
        c.quadraticCurveTo(x+70,y+4,x+88,y-23-15*cos(i+u*6))
        c.lineTo(x+110,y)
      }
      c.lineWidth=3;c.strokeStyle=color;c.stroke()
    }
  }else if(act===4){
    for(let i=0;i<14;i++){
      c.rotate(2.4)
      const d=208-63*q+i*37%71
      poly(c,color+'b0',-7,d,11,d+66,23,d+24)
      line(c,paper,1,-7,d,11,d+66)
    }
  }else if(act===5){
    c.rotate(u*.75)
    for(let i=0;i<18;i++){
      c.rotate(TAU/18);box(c,color,-12,120,24,39)
    }
  }else if(act===7){
    for(const sign of [-1,1]){
      const reach=133-50*q
      line(c,ink,14,sign*425,184,sign*reach,30,sign*382,-186)
      line(c,color,4,sign*426,178,sign*reach,26,sign*382,-191)
    }
  }else{
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      const x=sign*(180+58*i)
      const y=-92+100*ease(u*2-i*.25)
      poly(c,paper,x,-244,x+33,-244,x+32,y,x,y+12)
      box(c,red,x+8,y-25,17,17)
    }
  }
  c.restore()
}

export function drawFilm(c:Pen,h:number,cast:Match,reel:Playback,p:Profile,reduced:boolean){
  const {shot,film}=reel,{act,kind,rival,script}=film
  const {color,strike}=script,r=rivals[rival],camera=framing[act]
  const opening=kind==='opening',boss=kind==='boss',ending=kind==='ending'
  const u=reduced?(shot===1?(boss?.54:.97):.76):reel.fraction
  const t=reduced?0:reel.ms/1000
  const s=h/480,wide=1/s
  const travel=ending&&shot===2&&act<9
  const stage=travel?(act===0?1:act===1?2:rivals[actStart(act+1)].stage):r.stage
  const q=ease(u)
  const pan=(2*q-1)*(act%2?-1:1)
  const tilt=boss&&shot===0?camera.tilt*(1-q):0
  const zoom=boss&&shot===0?1.18+Math.abs(tilt)*2:shot===1?1.18+.18*u:shot===2&&boss?1.32-.21*q:1+.12*q
  c.save()
  c.translate(480,h*.5);c.rotate(tilt);c.scale(zoom,zoom);c.translate(-480,-h*.5)
  drawArena(c,stage,h,h*.74,t,pan)
  landmark(c,act-3+Number(travel),h*.74,t,pan)
  c.restore()
  box(c,shot===1&&!boss?'#100920bd':boss?'#150b22a0':'#100b243f',0,0,960,h)
  c.save()
  c.translate(480,h*.48);c.scale(s,s)
  const player=p.hero
  const playerScale=player==='lock'||player==='titan'?.81:1
  // Pose copies only. Nothing calls Match.step, samples input or consumes RNG.
  function actor(foe:boolean,x:number,y:number,size:number,mode:Mode,frame:number,
                 move:Move='jab',reveal=1,altitude=0){
    const base=foe?cast.enemy:cast.player
    const f:Fighter={...base,hero:foe?r.hero:player,mode,frame,move,velocity:foe?-3:3,
      reach:MOVES[move].reach,height:altitude,vy:altitude?-8:0}
    if(!foe)size*=playerScale
    c.save();c.translate(x,y);c.scale(size,size)
    c.fillStyle='#0c091777';c.beginPath();c.ellipse(0,2,76,7,0,0,TAU);c.fill()
    c.translate(0,-altitude)
    const draw=(target:Pen)=>drawFighter(target,f,rival,lookFor(p,f.hero),t,p.gear,Infinity,reduced)
    if(reveal<1)silhouette(c,draw,color,reveal)
    else draw(c)
    c.restore()
  }
  const heavy=r.hero==='lock'||r.hero==='titan'
  if(opening&&shot===0){
    const x=(-353+211*u)*wide
    glow(c,x,-12,205,color+'82')
    actor(false,x,131,1.46+q*.14,'walk',71*u)
    c.save();c.translate(171*wide,0);c.scale(wide,wide)
    title(c,'ACT  '+String(act+1).padStart(2,'0'),acts[act].name.split(' · ')[1],color,false,u)
    c.restore()
  }else if(!boss&&shot===1){
    c.scale(.88+q*.19,.88+q*.19)
    glow(c,0,0,286,color+'8e')
    seal(c,color,t)
    relic(c,act,color,u,ending)
  }else if(opening){
    // A rival drops into the lane and the player raises a guard.
    const drop=ease(u/.42),land=ease((u-.42)/.3)
    if(!reduced){
      c.save();c.translate(164*wide,132);c.scale(.93,.4)
      burst(c,color,(u-.42)*3.1)
      c.restore()
    }
    actor(false,(-241+66*q)*wide,146,1.85, u>.32?'guard':'idle',Math.max(0,(u-.32)*24))
    actor(true,(326-162*drop)*wide,136,heavy?1.34:1.64,u<.42?'jump':'land',land*7,'jab',1,174*(1-drop))
  }else if(boss&&shot===0){
    const x=camera.pan*(1-q)*wide
    const altitude=camera.pose==='jump'?18+18*sin(PI*u):0
    c.save();c.translate(x,-6)
    glow(c,0,0,301,color)
    disk(c,color,0,0,122)
    omen(c,act,color,u)
    seal(c,paper,t)
    c.restore()
    const reveal=reduced?0:ease((u-.57)/.36)
    actor(true,x,146,(heavy?1.19:1.24)+q*.23,camera.pose,8+32*u,'jab',reveal,altitude)
  }else if(boss&&shot===1){
    // Anticipate, strike, then stretch the contact frames before recovery.
    const {startup,active,recovery}=MOVES[strike]
    const drive=ease((u-.29)/.19),release=ease((u-.65)/.35)
    const frame=startup*ease(u/.46)+active*ease((u-.46)/.19)+recovery*release
    const x=(280-219*drive)*wide
    const air=camera.pose==='jump'
    const size=(heavy?1.28:1.62)+.22*drive
    c.save();c.translate(x,0)
    glow(c,0,-20,290,color+'ac')
    for(let i=0;i<31;i++){
      const a=(i*57)%337-172,b=100+(i*67+u*940)%530
      poly(c,color+'8c',b,a,b+167,a+4,b-190,a+9)
    }
    c.restore()
    if(!reduced){
      c.save();c.translate(x-size*camera.impact[0],camera.impact[1]);c.scale(.68,.68)
      burst(c,color,(u-.46)*3.4)
      c.restore()
    }
    actor(true,x,149,size,'attack',frame,strike,1,air?(1-drive)*91:0)
  }else if(boss){
    const x=(212-46*q+(heavy?52:0))*wide
    c.save();c.translate(x,-14);c.scale(1.25,1.25)
    glow(c,0,0,261,color)
    seal(c,color,t)
    c.restore()
    const size=(heavy?2.03:2.52)+.32*q
    actor(true,x,camera.face*size,size,'idle',60*u)
    c.save();c.translate(-190*wide,0);c.scale(wide,wide)
    title(c,'BOSS  /  '+String(act+1).padStart(2,'0'),r.name,color,true,u)
    c.restore()
  }else if(shot===0){
    const gap=(221+48*q)*wide
    c.save();c.translate(0,-35+22*sin(u*PI));c.scale(.55,.55)
    glow(c,0,0,244,color)
    relic(c,act,color,act===0?u*.37:u,act===0||act===3)
    c.restore()
    if(act===9){
      // Nine opening channels, hand-drawn crests springing apart.
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1)
        for(let i=0;i<9;i++){
          const x=12+q*(62+i*17),y=143-i*12
          poly(c,'#80e8ffb0',x,y,x+89,y-38,x+117,y-31,x+56,y-27,x-20,y+3)
          line(c,paper,2,x,y,x+89,y-38)
        }
        c.restore()
      }
    }
    actor(true,gap,127,heavy?1.24:1.47,'land',1+6*q,'dive')
    actor(false,-gap,129,1.55,'idle',60*u)
  }else if(act===9){
    shore(c,u)
  }else if(act===7){
    // The keeper lets go. Yeonji steps out from under the sluice.
    const mother=rivals.length-1
    c.save();c.translate(96*wide,127)
    glow(c,0,-130,238,color)
    c.scale(1.75,1.75)
    drawFighter(c,{...cast.enemy,hero:rivals[mother].hero,reach:110,mode:'walk',velocity:-3,frame:52*u},mother,p.skin,t)
    c.restore()
    actor(false,-(280-108*q)*wide,130,1.52,'guard',13)
  }else if(act===6||act===5){
    // Leave the bell hanging in the foreground as sound travels out.
    c.save();c.translate(-193*wide,-16);c.scale(.87,.87)
    for(let j=0;j<3;j++){
      const a=(u*1.6+j/3)%1
      c.globalAlpha=1-a;arc(c,paper,5,113+580*a,-.42,.51)
    }
    c.globalAlpha=1;relic(c,act,color,u,true)
    c.restore()
    actor(false,148*wide,128,1.27,'idle',60*u)
  }else{
    // Pull back into the next location. Let the clue drift out ahead.
    const x=(-294+328*u)*wide
    actor(false,x,124,1.42-.49*q,'walk',104*u)
    c.save();c.translate((113+204*q)*wide,-71+sin(t*3)*20)
    c.scale(.43,.43);glow(c,0,0,210,color)
    relic(c,act===2?3:act===4?5:act,color,1,act!==2)
    c.restore()
  }
  c.restore()
  const vignette=c.createRadialGradient(480,h*.5,136,480,h*.5,527)
  vignette.addColorStop(0,'#12091700');vignette.addColorStop(1,'#090615be')
  box(c,vignette,0,0,960,h)
  if(!reduced){
    for(let i=0;i<38;i++){
      const x=((i*271+t*(27+i%8*12))%1060)-50,y=h*(1-(i*.613+t*.066)%1)
      const w=i%5+1
      poly(c,i%3?color+'a0':paper,x,y,x+2*w,y-w,x+1.5*w,y+.32*w,x,y+w)
    }
    // A dry-brush wipe between shots, without a white flash.
    if(u<.08&&shot>0||u>.94&&shot<2){
      const edge=u>.94?(u-.94)/.06:u/.08+1
      const x=edge*1350-210
      poly(c,ink,x-1470,0,x+185,0,x-108,h,x-1640,h)
      for(let i=0;i<14;i++){
        const y=i*h/14,a=x+146-y/h*293
        poly(c,ink,a-100,y,a+57+i*51%78,y-16,a-84,y+42)
      }
    }
  }
}
