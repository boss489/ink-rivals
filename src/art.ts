import {drawFighter} from './fighter'
import {drawArena} from './arena'
import {Match, MOVES} from './combat'
import {rivals, skins, type Profile} from './progress'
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

type Fx=HitEvent & {life:number}
export class Art {
  private c:Ctx
  private height=444
  private title?:HTMLCanvasElement
  private cast=new Match({rival:0,gear:'none'})
  private fx:Fx[]=[]
  private camera=480
  private zoom=1
  private shake=0
  private now=0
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
  reset(){
    this.fx=[]
    this.shake=0
    this.camera=480
    this.zoom=1
    this.now=0
  }
  menu(screen:string,id:number,profile:Profile,t:number){
    const c=this.c,h=this.height, home=screen==='home', versus=screen==='campaign'
    const time=profile.reduced ? 0 : t
    drawArena(c,versus?rivals[id].stage:0,h,h*.74,time,Math.sin(time*.28)*.42)
    c.save()
    const wash=c.createLinearGradient(0,0,0,h)
    wash.addColorStop(0,'#12081977')
    wash.addColorStop(.22,'#12081900')
    wash.addColorStop(.6,'#12081900')
    wash.addColorStop(1,'#100914d0')
    c.fillStyle=wash
    c.fillRect(0,0,960,h)
    if(home || versus || screen==='gear'){
      const f=versus?this.cast.enemy:this.cast.player
      f.frame=Math.floor(time*60)
      const scale=Math.min((home?1.24:1.07)*h/155,home?4.38:3.4)
      c.save()
      c.translate(home ? 649 : versus ? 732 : 205,scale*154+(home?.206:.197)*h)
      c.scale(scale,scale)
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
      } else if(screen==='gear'){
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
  onEvent(event:HitEvent){
    if(event.kind==='whiff'||event.kind==='special') return
    this.fx.push({...event,life:0})
    this.shake=Math.max(this.shake,event.kind==='ko'?10:event.damage>13?6:3)
  }
  advance(){
    this.fx=this.fx.filter(e=>++e.life<32)
    this.shake*=.76
    this.now++
  }
  fight(match:Match,p:Profile){
    const {player,enemy}=match, c=this.c,h=this.height,g=h*.74
    const t=match.tick/60
    const reduced=p.reduced
    const center=(player.x+enemy.x)/2
    const focus=center
    const desired=Math.min(1.42,h/375,775/(enemy.x-player.x+155))
    this.zoom+=(desired-this.zoom)*.08
    this.camera+=(focus-this.camera)*.09
    const scale=Math.min(this.zoom,900/(enemy.x-player.x+128))
    const aim=Math.max(enemy.x-434/scale+42,Math.min(player.x+434/scale-42,this.camera))
    drawArena(c,rivals[match.options.rival].stage,h,g,reduced?0:t,(aim-480)/192)
    c.save()
    const noise=reduced?0:this.shake
    c.translate(480+noise*Math.sin(this.now*2),g+noise*Math.cos(this.now*2.3))
    c.scale(scale,scale)
    c.translate(-aim,0)
    for(const f of [player,enemy]){
      c.fillStyle='#140c20a6'
      c.beginPath()
      c.ellipse(f.x,1,61,6,0,0,TAU)
      c.fill()
      if(f.mode==='dodge'||(f.mode==='attack' && f.move==='special' && f.frame>=9 && f.frame<19)){
        c.save()
        c.globalAlpha=.19
        c.translate(f.x-(f.velocity>0?1:-1)*34,0)
        drawFighter(c,f,match.options.rival,p.skin,t,p.gear,enemy.x-player.x)
        c.restore()
      }
    }
    const render=(f:Fighter)=>{
      c.save()
      c.translate(f.x,0)
      drawFighter(c,f,match.options.rival,p.skin,t,p.gear,enemy.x-player.x)
      c.restore()
    }
    if(player.mode==='attack'){render(enemy);render(player)}
    else {render(player);render(enemy)}
    for(const e of this.fx) this.impact(e,p)
    c.restore()
    if(enemy.mode==='attack' && enemy.move==='smash' && enemy.frame<MOVES.smash.startup){
      const k=enemy.frame/MOVES.smash.startup
      c.save()
      c.translate(480,h*.226)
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
  private impact(e:Fx,p:Profile){
    const c=this.c,t=e.life
    const block=e.kind==='guard'||e.kind==='parry'
    const color=block?'#77eaff':e.target===1?skins[p.skin].color:'#ff5326'
    c.save()
    c.translate(e.x,e.y)
    if(t<17 && e.kind!=='dodge'){
      c.save()
      const strength=e.kind==='ko'?1.65:e.damage>=15?1.23:block?.81:1
      c.scale(strength,strength)
      c.globalAlpha=1-(t/17)**2
      c.strokeStyle=color
      c.lineWidth=4-t*.2
      c.beginPath()
      c.arc(0,0,12+t*2.9,0,TAU)
      c.stroke()
      for(let i=0;i<19;i++){
        c.rotate(2.4)
        const start=2+t*(1.4+i%3)
        const end=start+(1-t/17)*(18+(i*37)%39)
        const width=i%3===0?6:2
        poly(c,i%2?color:'#fff0ae',start,-width,end,0,start,width)
      }
      if(t<8){
        c.rotate(.49)
        const s=1-t/9
        c.scale(s,s)
        poly(c,'#fffef0',-65,0,-12,-7,0,-50,9,-9,78,0,10,8,0,53,-8,11)
      }
      c.restore()
    }
    const label=e.kind==='hit'?(e.counter?'COUNTER  ':'')+e.damage:
      e.kind==='parry'?'PARRY!':e.kind==='break'?'BREAK!':e.kind==='dodge'?'DODGE':e.kind==='guard'?'GUARD':''
    if(label){
      c.translate(e.target===1?51:-51,-e.y-168-Math.min(17,t*1.3))
      c.transform(1,0,-.14,1,0,0)
      c.globalAlpha=Math.min(1,(32-t)/10)
      c.font='800 '+(label.length>3?19:28)+'px "Barlow Condensed"'
      c.textAlign='center'
      c.lineWidth=5
      c.lineJoin='round'
      c.strokeStyle='#10101b'
      c.fillStyle=block?'#89efff':e.counter?'#ffd354':'#fff8dc'
      c.strokeText(label,0,0)
      c.fillText(label,0,0)
    }
    c.restore()
  }
}
