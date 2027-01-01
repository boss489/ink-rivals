import {beyondReach,type BossCue} from './boss-cues'
import {drawFilm} from './film-art'
import type {Playback} from './cinematics'
import {landmark} from './landmarks'
import {actIndex,isBoss} from './story'
import {skyFrame} from './sky-camera'
import {LEFT, RIGHT} from './boundary'
import {Effects} from './effects'
import {heroes} from './roster'
import {drawFighter,strikePoint} from './fighter'
import {drawArena} from './arena'
import {Match, MOVES, moveData} from './combat'
import {currentRound,rivals, skins, type Profile} from './progress'
import type {Fighter,HitEvent} from './types'

type Ctx=CanvasRenderingContext2D
const TAU=Math.PI*2
function poly(c:Ctx,color:string, ...points:number[]){
  c.fillStyle=color
  c.beginPath()
  for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fill()
}
// Separate vertical momentum silhouettes for the two fighters. The
// strokes are behind the bodies and point opposite the real velocity.
function aerialWake(c:Ctx,f:Fighter,accent:string,reduced:boolean){
  if(!f.high||f.height<18||reduced)return
  const direction=f.vy>=0?1:-1, speed=Math.min(32,Math.abs(f.vy))
  const reach=43+speed*4.6, y=direction===1?0:-117
  c.save()
  c.translate(f.x,-f.height)
  const opacity=.26+.44*Math.min(1,speed/19)
  for(const side of [-1,1]){
    c.save();c.scale(side,direction)
    c.globalAlpha=opacity
    poly(c,'#14253c',27,y*direction+7,47,y*direction+16,22,y*direction+reach,14,y*direction+reach*.57)
    poly(c,accent,28,y*direction+11,40,y*direction+19,21,y*direction+reach*.92,17,y*direction+reach*.47)
    poly(c,'#f5ffff',31,y*direction+15,35,y*direction+18,23,y*direction+reach*.7,20,y*direction+reach*.35)
    c.globalAlpha*=.56
    for(let i=0;i<2;i++){
      const x=46+i*11,dy=12+i*13
      poly(c,accent,x,y*direction+dy,x+3,y*direction+dy+7,x-11,y*direction+reach*.78)
    }
    c.restore()
  }
  c.restore()
}
// The mask's crest opens behind the rig. Leave both silhouettes, attack
// trails and super titles in front. Reduced motion keeps the static crest.
function crest(c:Ctx,f:Fighter,cue:BossCue,reduced:boolean){
  const {sign,remaining,shift,age,progress,diving}=cue
  const reveal=remaining>0
  const wind=progress??0
  const open=reduced?1:reveal?1-Math.pow(1-Math.min(1,age/21),3):wind
  c.save()
  c.translate(f.x,-f.height-86)
  c.scale(-f.face,1)
  c.globalAlpha=reduced?.58:reveal?.94:.8
  if(!reduced&&reveal){
    if(progress===undefined)c.globalAlpha*=Math.min(1,remaining/18)
    // A single outward burst of shards at the entrance and stance change.
    const spread=Math.min(1,age/38)
    c.save()
    c.globalAlpha*=1-spread*spread
    const ink={wings:'#efffff',eclipse:'#ffbd55',void:'#e7baff',tide:'#9effed',mirror:'#d5ff95'}
    for(let i=0;i<16;i++){
      const radius=58+spread*((shift?154:94)+(i%3)*24)
      c.rotate(TAU/16)
      poly(c,ink[sign],radius,-3,radius+(i%2?18:42),-10,radius-8,3,radius-24,5)
    }
    c.restore()
  }
  if(sign==='eclipse'){
    const r=(shift?99:84)*(reduced?1:.72+.28*open)
    const arc=(radius:number,from:number,to:number,color:string,width:number)=>{
      c.beginPath();c.arc(0,0,radius,from,to);c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle='#2a0e26cf';c.fill()
    arc(r,0,TAU,'#7d1631',9)
    arc(r-5,1.9,5.31,'#ff452c',14)
    arc(r-1,2.1,5.16,'#ffe2ad',3)
    if(shift)arc(r+13,1.9,6.2,'#ff8850',3)
    if(progress!==undefined&&!reduced)arc(r+6,-1.57,-1.57+wind*TAU,'#ffef85',6)
    for(let i=0;i<12;i++){
      c.save()
      c.rotate(i*TAU/12+(reduced?0:open*.47))
      const end=r+(i%3?12:shift?64:38)*open
      poly(c,i%3?'#ff6444':'#ffd077',r,-4,end,0,r,4)
      c.restore()
    }
  }else if(sign==='wings'){
    for(const side of [-1,1]){
      c.save()
      c.scale(side,1)
      c.rotate(reduced?-.12:diving?-.44*wind:.19-.44*open)
      if(reveal&&!reduced)c.scale(.42+.58*open,1)
      for(let i=0;i<(shift?6:4);i++){
        const tip=(shift?154:133)-i*11,y=i*25-55
        poly(c,'#192342',9,9,tip*.58,y*.52-13,tip+10,y-6,tip*.72,y+19,23,36)
        poly(c,i%2?'#94cdfd':'#e3fbff',16,11,tip*.62,y*.52-8,tip,y,tip*.67,y+14,31,29)
        poly(c,'#4865a9',18,14,tip*.82,y+6,tip*.62,y+16,34,32)
        if(shift)poly(c,'#d9ffff',tip+12,y-3,tip+42,y-13,tip+21,y+3)
      }
      c.restore()
    }
  }else{
    // Keep the full frame for the entrance and phase change. During an
    // ordinary wind-up only the two edges rise behind the silhouette.
    if(!reveal)c.globalAlpha*=.76
    for(const side of [-1,1]){
      c.save()
      c.scale(side*(reveal?.58+.42*open:.68+.16*open),1)
      if(sign==='void'){
        // A split, faceted seal. A second shell unlocks in phase two.
        for(let i=shift?1:0;i>=0;i--){
          const r=113+i*31
          poly(c,'#200f35',0,-103,r+10,-13,0,90,0,65,r-29,-13,0,-81)
          poly(c,'#9765ef',0,-100,r+4,-13,r-23,-13,0,-84)
          poly(c,'#572e98',r+4,-13,0,85,0,70,r-23,-13)
          poly(c,'#f9ddff',r-3,-13,r-16,-27,r-9,-13,r-16,3)
        }
        const x=shift?169:138
        poly(c,'#361557',x,-52,x+14,-16,x,23,x-14,-16)
        poly(c,'#ebbcff',x,-44,x+8,-16,x,12,x-8,-16)
        poly(c,'#ae64ff',x,-44,x+8,-16,x,12)
      }else if(sign==='tide'){
        // Curl the foam back over the ferryman's shoulders.
        c.translate(0,26*(1-open))
        if(shift)c.scale(1.16,1.24)
        c.beginPath()
        c.moveTo(0,70);c.bezierCurveTo(90,60,45,-66,127,-61)
        c.quadraticCurveTo(155,-60,161,-24)
        c.bezierCurveTo(123,-52,97,13,151,43)
        c.lineTo(115,38);c.lineTo(139,59);c.lineTo(0,82)
        c.fillStyle='#103349';c.fill()
        c.beginPath()
        c.moveTo(9,68);c.bezierCurveTo(91,46,60,-67,135,-55)
        c.bezierCurveTo(99,-41,93,30,43,53)
        c.lineTo(106,41);c.lineTo(72,59);c.fillStyle='#23bbb9';c.fill()
        poly(c,'#d1fff5',75,-13,95,-52,124,-65,151,-55,160,-31,140,-44,130,-29,125,-44,104,-34,108,-47)
        poly(c,'#8cf8ee',9,72,100,51,77,64,129,59,95,72)
        for(const [x,y,r] of [[92,-65,4],[118,-78,6],[153,-70,3],[145,-9,5]]){
          c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
        }
      }else{
        // Forked antlers with suspended glass leaves.
        c.rotate((1-open)*.38)
        poly(c,'#112f38',11,56,86,17,104,-35,97,-88,117,-70,124,-30,164,-62,157,-26,116,7,93,42,12,73)
        poly(c,'#74b56a',16,61,89,21,111,-31,102,-78,116,-63,119,-19,157,-52,150,-30,114,0,91,34)
        poly(c,'#eaffbf',20,61,89,21,111,-31,104,-70,116,-28,92,28)
        poly(c,'#b6fa89',90,27,66,-6,70,-47,81,-15,96,1)
        for(let i=0;i<(shift?3:1);i++){
          const x=137+i*21,y=17-i*22
          poly(c,'#183d45',x,y-27,x+12,y,x,y+26,x-12,y)
          poly(c,'#dfffad',x,y-21,x+8,y,x,y+19,x-8,y)
          poly(c,'#6cb995',x,y-21,x+8,y,x,y+19)
        }
      }
      c.restore()
    }
  }
  c.restore()
}
function logo(){
  const sheet=document.createElement('canvas')
  sheet.width=1440
  sheet.height=840
  const c=sheet.getContext('2d')!
  c.scale(3,3)
  c.translate(250,140)
  c.rotate(-.086)
  c.transform(1,0,-.19,1,0,0)
  let seed=43
  const rand=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
  const black='#100f17'
  for(let n=0;n<190;n++){
    const x=rand()*417-221, y=rand()*170-66
    const r=rand()**3*4+.35
    c.fillStyle=black
    c.beginPath()
    c.arc(x,y,r,0,TAU)
    c.fill()
  }
  for(let i=0;i<60;i++){
    const a=rand()*150-55
    const b=195+rand()*35
    poly(c,black,-b,a+8,135,a-38,b,a-51,b-120,a-10,-b+75,a+10)
  }
  function word(text:string,x:number,y:number,w:number,h:number,fill:string){
    c.save()
    c.translate(x,y)
    c.font='120px Anton,sans-serif'
    const m=c.measureText(text)
    c.scale(w/m.width,h/m.actualBoundingBoxAscent)
    c.strokeStyle=black
    c.lineWidth=13
    c.lineJoin='round'
    c.strokeText(text,0,5)
    c.strokeText(text,0,0)
    c.fillStyle=fill
    c.fillText(text,0,0)
    c.restore()
  }
  word('INK',-186,-8,196,90,'#fff8e7')
  // Diagonal ink cuts continue the momentum of the first line.
  for(let n=0;n<3;n++){
    const x=32+n*46
    poly(c,'#ff4b2d',x-10,-9,x+15,-59,x+65,-93,x+35,-38)
    poly(c,'#ff4b2d',x+9,-49,x+64,-97,x+39,-68)
  }
  word('RIVALS',-188,96,371,97,'#fff8e7')
  for(let i=0;i<690;i++){
    c.fillStyle=black
    c.fillRect(rand()*378-190,rand()*196-99,rand()**6*5+.35,rand()**6*2+.45)
  }
  for(let n=0;n<15;n++){
    const a=rand()*12
    poly(c,'#fa4526', -211+rand()*82,122-a,-92,106,221-rand()*93,100+rand()*5,-100,121-a)
  }
  return sheet
}

export class Art {
  private c:Ctx
  private height=444
  private title?:HTMLCanvasElement
  private cast=new Match({rival:0,gear:'none'})
  private fx=new Effects()
  private vertical=0
  private camera=480
  private zoom=1
  private leftPad=255
  private rightPad=835
  constructor(private canvas:HTMLCanvasElement) {
    this.c=canvas.getContext('2d',{alpha:false})!
    this.resize()
    void document.fonts.load('120px Anton').then(()=>this.title=logo())
  }
  resize(){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    if(!w || !h) return
    const dpr=Math.min(devicePixelRatio,2,2048/w)
    this.canvas.width=Math.round(w*dpr)
    this.canvas.height=Math.round(h*dpr)
    this.height=960*h/w
    this.c.setTransform(this.canvas.width/960,0,0,this.canvas.height/this.height,0,0)
  }
  // Read actual geometry only on entry and resize. Keep the feet inside
  // the open lane between the D-pad and the raised special button.
  frameControls(root:HTMLElement){
    const rect=this.canvas.getBoundingClientRect()
    if(!rect.width)return
    const move=root.querySelector('.move')!.getBoundingClientRect()
    const special=root.querySelector('.grab')??root.querySelector('.special')!
    this.leftPad=(move.right-rect.left)*960/rect.width+11
    // Reserve space for the opponent's centre. At long range allow only
    // the trailing shoe to overlap the transparent edge of the grab button.
    this.rightPad=(special.getBoundingClientRect().left-rect.left)*960/rect.width+38
  }
  reset(){
    this.fx.reset()
    this.vertical=0
    this.camera=480
    this.zoom=1
  }
  menu(screen:string,id:number,profile:Profile,t:number){
    const c=this.c,h=this.height, home=screen==='home', versus=screen==='campaign'||screen==='trials'||screen==='rematches'
    const time=profile.reduced ? 0 : t
    drawArena(c,versus?rivals[id].stage:0,h,h*.74,time,Math.sin(time*.28)*.42)
    c.save()
    if(versus)landmark(c,actIndex(id)-3,h*.74,time,0)
    const wash=c.createLinearGradient(0,0,0,h)
    wash.addColorStop(0,'#12081977')
    wash.addColorStop(.22,'#12081900')
    wash.addColorStop(.6,'#12081900')
    wash.addColorStop(1,'#100914d0')
    c.fillStyle=wash
    c.fillRect(0,0,960,h)
    const roster=screen==='roster'
    if(home || versus || screen==='gear' || roster){
      const f=versus?this.cast.enemy:this.cast.player
      f.frame=Math.floor(time*60)
      // Align headwear to the same safe margin under the top controls.
      const height=versus?(id>=4||isBoss(id)?187:154):{crane:170,lock:159,staff:180,blade:167,ink:154,swift:144,titan:166,reed:182,kite:179}[profile.hero]
      const scale=roster?Math.min(h*.64/185,profile.hero==='staff'||profile.hero==='blade'?1.12:1.36):Math.min((home?1.24:1.07)*h/height,home?4.38:3.4)
      c.save()
      if(roster){
        c.translate(110,h*.81)
        c.fillStyle='#0c102566'
        c.beginPath()
        c.ellipse(0,1,64*scale,7*scale,0,0,TAU)
        c.fill()
      }else{
        const center=home?(profile.hero==='reed'?705:profile.hero==='swift'?603:649):versus?732:205
        c.translate(center,scale*height+(home?.206:.197)*h)
      }
      c.scale(scale,scale)
      f.hero=versus?rivals[id].sheet?.rounds[currentRound(profile,id)].hero??rivals[id].hero:profile.hero
      drawFighter(c,f,id,profile.skin,time,profile.gear)
      c.restore()
    }
    if(home){
      const s=Math.min(1,h/469)
      c.translate(258,h*.438)
      c.scale(s,s)
      if(this.title) c.drawImage(this.title,-240,-140,480,280)
    } else {
      const shade=c.createLinearGradient(0,0,960,0)
      if(versus){
        shade.addColorStop(0,'#110e1bf5')
        shade.addColorStop(.43,'#110e1bd5')
        shade.addColorStop(.7,'#110e1b15')
      } else if(screen==='gear'||roster){
        shade.addColorStop(.22,'#110e1b0d')
        shade.addColorStop(.48,'#110e1be8')
        shade.addColorStop(1,'#110e1bfd')
      } else {
        shade.addColorStop(0,'#110e1bee')
        shade.addColorStop(1,'#110e1bd8')
      }
      c.fillStyle=shade
      c.fillRect(0,0,960,h)
    }
    c.restore()
  }
  cinematic(reel:Playback,p:Profile,reduced:boolean){
    drawFilm(this.c,this.height,this.cast,reel,p,reduced)
  }
  onEvent(event:HitEvent,match:Match){
    // Sample on the contact tick, before catch-up frames can advance
    // either fighter. Keep combat and mission events immutable.
    if(event.kind==='hit'||event.kind==='guard'||event.kind==='break'||event.kind==='parry'){
      const attacker=event.target?match.player:match.enemy
      const target=event.target?match.enemy:match.player
      const point=strikePoint(attacker,target,match.options.rival,match.tick/60)
      if(point)event={...event,...point}
    }
    this.fx.align(match.boundary.origin)
    this.fx.emit(event)
  }
  advance(){this.fx.advance()}
  fight(match:Match,p:Profile,stage=rivals[match.options.rival].stage,reduced=p.reduced,cue?:BossCue){
    const {player,enemy}=match, c=this.c,h=this.height,floor=h*.74
    const t=match.tick/60
    const gap=Math.abs(enemy.x-player.x)
    const leftActor=player.x<=enemy.x?player:enemy,rightActor=leftActor===player?enemy:player
    const actors=[player,enemy]
    const altitude=Math.max(player.height,enemy.height)
    // Anticipate the apex on take-off. The second clamp is a hard safe
    // area for the tallest silhouette, independent of render cadence.
    const captured=actors.find(f=>f.mode==='caught')
    const overhead=captured?Math.min(1,captured.frame/11)*55:0
    // Track the lower feet. Only zoom out for the altitude difference so
    // the upper body stays below the HUD even after a missed follow-up.
    const low=Math.min(player.height,enemy.height)
    const high=player.high||enemy.high
    const clinch=actors.some(f=>f.height&&f.move==='airGrab'&&(f.mode==='attack'||f.mode==='throw'))
    const headroom=clinch?211:match.impression?201:player.hero==='reed'||player.hero==='kite'?182:168
    const cameraSky=skyFrame(h,low,altitude,this.vertical,high,overhead,headroom)
    this.vertical=cameraSky.vertical
    const limit=cameraSky.limit
    // A prone fighter extends a full head past the standing rear foot.
    // Lead the throw by a few frames so the head clears the grab control
    // without abruptly reframing the hit or shrinking the normal guard.
    const prone=(f:Fighter)=>f.mode==='caught'?Math.min(1,Math.max(0,(f.frame-15)/8))
      :f.mode==='down'?Math.min(1,f.slamming?1:f.frame/8,((f.move==='tripThrow'?42:30)-f.frame)/10):0
    const rightFall=prone(rightActor)
    // Reserve room for the horizontal hurt pose *before* the wall hits;
    // the head sweeps past the feet when the kick sends a fighter flying.
    const flying=rightActor.impactMove==='eject'||rightActor.high&&rightActor.slamming
    const leftFlying=leftActor.impactMove==='eject'||leftActor.high&&leftActor.slamming
    const right=this.rightPad-(flying?60:rightFall*40)
    const leftMargin=leftFlying?130:84+27*prone(leftActor)
    const rightMargin=flying?122:76+35*rightFall
    const fit=(right-this.leftPad)/(gap+leftMargin+rightMargin)
    const desired=Math.min(1.4,h/375,fit,high?h/452:reduced||altitude>0?h/486:Infinity)
    this.zoom+=(desired-this.zoom)*(desired<this.zoom ? .14 : .075)
    const scale=Math.min(this.zoom*this.fx.focus(reduced),limit,fit)
    const bias=Math.min(1,Math.max(0,(gap-110)/170))*(this.leftPad+this.rightPad-960)/2
    this.camera+=((player.x+enemy.x)/2-bias/scale-this.camera)*.10
    const leftLimit=leftActor.x-leftMargin+(480-this.leftPad)/scale
    const rightLimit=rightActor.x+rightMargin-(right-480)/scale
    const aim=Math.max(rightLimit,Math.min(leftLimit,this.camera))
    const accent=p.skin==='jade'?heroes[player.hero].color:skins[p.skin].color
    const lift=this.vertical*scale,g=floor+lift
    const gate=match.boundary
    const flyingActor=leftFlying?leftActor:flying?rightActor:undefined
    const side=gate.fracture?gate.side:flyingActor?.impactMove==='eject'?-flyingActor.face as -1|1:player.x+enemy.x>=960?1:-1
    const screenX=(x:number)=>480+(x-aim)*scale
    const wallX=screenX((side===1?RIGHT+42:LEFT-42)-gate.origin)
    this.fx.align(gate.origin)
    c.save()
    const top=h*.174
    const clipTop=reduced?top:this.fx.offset(c,h,player.hero,top)
    drawArena(c,stage,h,floor,reduced?0:t,reduced?0:(aim-480)/192,{
      lift,skyHeight:high?altitude:0,skySpeed:high?(player.height>=enemy.height?player.vy:enemy.vy):0,wallX,otherWallX:screenX(side===1?LEFT-42:RIGHT+42),
      wallY:gate.fracture?g-gate.height*scale:flyingActor?g-(flyingActor.height+80)*scale:undefined,side,fracture:gate.fracture,travel:gate.travel,
      charge:player.mode==='charge'?Math.min(1,(player.frame+5)/20):0,chargeX:screenX(player.x),reduced
    })
    landmark(c,actIndex(match.options.rival)-3,floor+lift,reduced?0:t,reduced?0:(aim-480)/192,1-gate.travel)
    c.beginPath()
    c.rect(0,clipTop,960,h-clipTop)
    c.clip()
    if(!reduced)this.fx.rush(c,h,actors)
    c.translate(480,g)
    c.scale(scale,scale)
    c.translate(-aim,0)
    if(!reduced)this.fx.backdrop(c,accent,player.hero)
    if(cue)crest(c,enemy,cue,reduced)
    const render=(f:Fighter)=>{
      c.save()
      c.translate(f.x,-f.height)
      drawFighter(c,f,match.options.rival,p.skin,t,match.options.gear,gap,reduced,f.id?player.low:enemy.low,
        this.fx.reaction(f.id),f.id?cue:undefined,match.enraged)
      c.restore()
    }
    for(const f of actors){
      c.save()
      const falloff=Math.min(1,f.height/110)
      c.globalAlpha=1-.57*falloff
      c.fillStyle='#140c20a6'
      c.beginPath()
      c.ellipse(f.x,1,61-26*falloff,6-falloff*2,0,0,TAU)
      c.fill()
      c.restore()
      this.fx.charge(c,f,f.id?'#ff513e':accent,reduced)
      aerialWake(c,f,f.id?'#ff8469':accent,reduced)
      const rush=f.mode==='attack' && (f.move==='special'&&f.hero!=='titan'||f.move==='smash'||f.move==='rush'||f.move==='advancePalm'||f.move==='advanceKick'||f.move==='wheel'
        ||f.move==='soar'||f.move==='nova'||f.move==='eject'||f.move==='slide'||f.move==='meteor'||f.move==='signature'&&f.hero==='swift')
        && Math.abs(f.frame-moveData(f).startup)<6
      if(!reduced&&(f.mode==='dodge'||rush||f.mode==='attack'&&f.move==='dive'&&f.vy<0)){
        c.save()
        c.globalAlpha=.16
        c.translate(-(rush?f.face*39:f.velocity*4),f.vy*3)
        render(f)
        c.restore()
      }
    }
    if(player.mode==='attack'||player.mode==='throw'){render(enemy);render(player)}
    else {render(player);render(enemy)}
    this.fx.draw(c,accent,reduced,player.hero)
    this.fx.labels(c,player,enemy,(h*.194+24-g)/scale)
    c.restore()
    this.fx.superTitle(c,h)
    if(!cue && match.winner===null && enemy.mode==='attack' && enemy.move==='smash' &&
        enemy.frame<MOVES.smash.startup && !beyondReach(match)){
      const k=enemy.frame/MOVES.smash.startup
      c.save()
      c.translate(altitude>40?704:480,h*.226)
      poly(c,'#200d19ee',-104,-14,111,-14,100,14,-113,14)
      c.fillStyle='#fe5735'
      c.fillRect(-102,14,202*k,5)
      c.fillStyle='#ffdc65'
      c.fillRect(73,14,27,5)
      c.font='900 17px "Pretendard", sans-serif'
      c.textAlign='center'
      c.fillStyle='#fff0dc'
      c.fillText(k>.86?'지금 가드!':'파쇄격  ·  회피 준비',0,6)
      c.restore()
    }
  }
}
