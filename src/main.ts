import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-800.css'
import {Coach} from './coach'
import './style.css'
import {Art} from './art'
import {Match} from './combat'
import {TouchState,attachControls} from './input'
import {MockBilling,Profiles,SAVE_KEY,equip,fulfill,products,settle,type BillingProvider} from './progress'
import {Sound} from './sound'
import * as views from './ui'

const el=(s:string)=>document.querySelector<HTMLElement>(s)!
const game=el('#game'), ui=el('#ui'), overlay=el('#overlay')
const art=new Art(document.querySelector('canvas')!)
const input=new TouchState()
const sound=new Sound()
const profiles=new Profiles({
  getItem:key=>localStorage.getItem(key),
  setItem:(key,value)=>localStorage.setItem(key,value)
},matchMedia('(prefers-reduced-motion: reduce)').matches)
type Panel='settings'|'guide'|'pause'|'buy'|'result'|'practice'
let screen:views.Screen='home', panel:Panel|null=null
let id=0, sku=0, busy=false, warning=false
let tab:views.InventoryTab='gear'
let matchControls=profiles.current.controls
let coach=new Coach()
let match:Match|null=null, practice=false, best=0, intro=0, outro=0, chainTime=0
let last=0, elapsed=0, menuTime=0, toastTimer=0
let loot:ReturnType<typeof settle>
let prevFocus:HTMLElement|null
const portrait=matchMedia('(orientation: portrait)')
const stepTime=1000/60

function toast(text:string) {
  const t=el('#toast')
  clearTimeout(toastTimer)
  t.textContent=text
  t.classList.add('visible')
  toastTimer=window.setTimeout(()=>t.classList.remove('visible'),2100)
}
function checkStorage(){
  if(profiles.temporary&&!warning){
    toast('저장소를 읽거나 쓸 수 없어 이번 세션에서만 진행됩니다.')
    warning=true
  }
}
function resetInput(){
  releaseControls()
  match?.clearInput()
  elapsed=last=0
}
function popup(next:Panel|null,html=''){
  if(!panel && next) prevFocus=document.activeElement as HTMLElement|null
  panel=next
  resetInput()
  ui.inert=!!next
  if(next===null){
    overlay.replaceChildren()
    if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true})
    prevFocus=null
    return
  }
  const close=next==='pause'||next==='result'?'':views.closeButton
  overlay.innerHTML='<div role="dialog" aria-modal="true" aria-label="'+({pause:'일시 정지',guide:'조작법',practice:'연습',settings:'설정',buy:'모의 구매',result:'경기 결과'}[next])+'" class="panel '+next+'">'+close+html+'</div>'
  overlay.querySelector('button')?.focus({preventScroll:true})
}
function menu(where:Exclude<views.Screen,'fight'>){
  el('#toast').classList.remove('visible')
  popup(null)
  match=null
  screen=where
  const p=profiles.current
  ui.className=where
  switch(where){
    case 'home':ui.innerHTML=views.home(p);break
    case 'campaign':ui.innerHTML=views.campaign(p,id);break
    case 'gear':ui.innerHTML=views.loadout(p,tab);break
    case 'shop':ui.innerHTML=views.shop(p);break
  }
  paint()
}
function start(training:boolean){
  el('#toast').classList.remove('visible')
  popup(null)
  coach=new Coach()
  practice=training
  if(training) id=0
  match=new Match({rival:id,gear:profiles.current.gear,skill:profiles.current.skill,practice,seed:Math.floor(Math.random()*0xffffffff)})
  screen='fight'
  best=outro=chainTime=0
  intro=66
  art.reset()
  ui.className='fight'
  // Each match keeps its own layout, even if another tab changes settings.
  matchControls=profiles.current.controls
  ui.innerHTML=views.battle(id,practice,matchControls)
  art.frameControls(ui)
  ui.removeAttribute('data-state')
  ui.removeAttribute('data-stance')
  el('#callout').textContent=practice?'PRACTICE':'READY'
  if(practice) el('#coach').textContent=coach.hint(match,[])
  hud(match)
  paint()
}

function pause(){
  if(match && match.winner===null) popup('pause',views.pause())
}
function close(){
  if(panel==='buy'){ void purchase('cancel');return }
  if(panel==='guide'&&match){pause();return}
  if(panel!=='result') popup(null)
}

async function purchase(status:'success'|'failure'|'cancel'){
  if(panel!=='buy'||busy) return
  busy=true
  try {
    const billing:BillingProvider=new MockBilling(status)
    const result=await billing.purchase(products[sku].sku)
    const commit=()=>profiles.update(p=>fulfill(p,result))
    const message=navigator.locks?await navigator.locks.request(SAVE_KEY,commit):commit()
    menu('shop')
    toast(message)
  } catch { toast('모의 구매 실패 · 다시 시도해 주세요.') }
  finally {busy=false}
}

async function navigate(go:string){
  if(busy) return
  const p=profiles.current
  if(go.startsWith('chapter-')){
    const n=Number(go.split('-')[1])
    if(n>p.cleared){toast('이전 챕터에서 승리하면 열립니다.');return}
    id=n;menu('campaign')
  }
  if(go.startsWith('equip-')){
    const message=profiles.update(save=>equip(save,go.slice(6)))
    menu('gear')
    toast(message)
  }
  if(go.startsWith('buy-')){
    sku=Number(go.split('-')[1])
    if(p.receipts.some(r=>r.sku===products[sku].sku)){toast('이미 지급된 상품입니다');return}
    popup('buy',views.purchase(sku))
  }
  switch(go){
    case 'home':menu('home');break
    case 'campaign':id=Math.min(3,p.cleared);menu('campaign');break
    case 'next':id++;menu('campaign');break
    case 'guide':popup('guide',views.guide(!!match,match?matchControls:p.controls));break
    case 'settings':
      if(screen==='home')popup('settings',views.settings(p,profiles.temporary))
      break
    case 'dpad':
    case 'joystick':
      if(screen!=='home'||panel!=='settings'||p.controls===go)break
      profiles.update(save=>{save.controls=go})
      popup('settings',views.settings(profiles.current,profiles.temporary))
      overlay.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({preventScroll:true})
      break
    case 'sound':
    case 'reduced':
      profiles.update(save=>{save[go]=!save[go]})
      sound.enabled=profiles.current.sound
      if(sound.enabled) sound.unlock()
      popup('settings',views.settings(profiles.current,profiles.temporary));break
    case 'gear':
    case 'skills':
    case 'skins':tab=go;menu('gear');break
    case 'shop':menu('shop');break
    case 'cancel':
    case 'failure':
    case 'success':await purchase(go);break
    case 'practice':popup('practice',views.guide(false,p.controls));break
    case 'practice-go':start(true);break
    case 'start':start(false);break
    case 'retry':start(practice);break
    case 'pause':pause();break
    case 'resume':
    case 'close':close();break
  }
  checkStorage()
}

game.addEventListener('pointerdown',()=>sound.unlock(),{passive:true})
game.addEventListener('click',e=>{
  const btn=(e.target as Element).closest<HTMLButtonElement>('button[data-go]')
  if(!btn||portrait.matches) return
  sound.play('ui')
  void navigate(btn.dataset.go!)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(panel)close()
    else if(match)pause()
    else menu('home')
  }
})
const releaseControls=attachControls(ui,input,()=>!!match&&!panel&&match.winner===null,()=>match?.clearInput())

function suspend(){
  resetInput()
  if(match&&!panel)pause()
}
window.addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
window.addEventListener('pagehide',suspend)
window.addEventListener('resize',()=>{
  if(portrait.matches) return
  art.resize()
  if(match)art.frameControls(ui)
  paint()
})
portrait.addEventListener('change',()=>{
  suspend()
  if(!portrait.matches){
    art.resize()
    if(match)art.frameControls(ui)
    paint()
  }
})
window.addEventListener('storage',e=>{
  if(e.key===SAVE_KEY){
    profiles.reload()
    sound.enabled=profiles.current.sound
    if(panel==='settings')popup('settings',views.settings(profiles.current,profiles.temporary))
    else if(screen!=='fight'&&!panel) menu(screen)
  }
})

function hud(m:Match){
  for(const side of ['player','enemy'] as const){
    const f=m[side], group=el('.stats.'+side)
    const bar=group.querySelector<HTMLElement>('.hp')!
    const percent=Math.round(f.hp/f.maxHp*100)
    if(bar.getAttribute('aria-valuenow')!==String(percent)){
      bar.setAttribute('aria-valuenow',String(percent))
      group.querySelector('em')!.textContent=f.hp+' / '+f.maxHp
      group.style.setProperty('--hp',String(f.hp/f.maxHp))
    }
    group.style.setProperty('--meter',String(f.meter*.01))
    group.style.setProperty('--pressure',String(f.pressure*.01))
  }
  const stance=m.player.height>0?'air':m.player.low?'low':'standing'
  if(ui.dataset.stance!==stance){
    ui.dataset.stance=stance
    const [light,heavy]=stance==='air'?['공중킥','급강하']:stance==='low'?['쓸기','어퍼']:['약','강']
    for(const [button,text] of [['light',light],['heavy',heavy]]){
      const pad=el('.pad.'+button)
      pad.querySelector('span')!.textContent=text
      pad.setAttribute('aria-label',stance==='standing'?text+'공격':text==='어퍼'?'어퍼컷':text)
    }
  }
  el('.special').classList.toggle('ready',m.player.meter>=100)
  if(id===3)el('.enemy').classList.toggle('enraged',m.enemy.hp<=m.enemy.maxHp/2)
}
function frame(m:Match){
  if(intro>0){
    if(intro>12) input.read()
    if(--intro===20) el('#callout').textContent='FIGHT'
    if(intro===0){
      ui.dataset.state='live'
      el('#callout').textContent=''
    }
    return
  }
  art.advance()
  const commands=input.read()
  if(m.winner===null&&!m.player.height&&commands.pressed.has('special')&&m.player.meter<100){
    el('#chain').textContent='기 '+m.player.meter+' / 100'
    chainTime=48
  }
  const events=m.step(commands)
  if(chainTime && --chainTime===0)el('#chain').textContent=''
  for(const e of events){
    sound.play(e.kind,e.damage>=14,e.move)
    art.onEvent(e)
    if(e.kind==='hit' && e.target===1){
      best=Math.max(best,m.player.combo)
      if(m.player.combo>1){
        el('#chain').textContent=m.player.combo+' HIT'
        chainTime=45
      }
    }
    if(e.kind==='ko'){
      ui.dataset.state='ko'
      loot=profiles.update(p=>settle(p,id,m.winner===0,practice))
      checkStorage()
      resetInput()
    }
  }
  if(practice&&m.winner===null){
    const label=coach.hint(m,events)
    if(el('#coach').textContent!==label)el('#coach').textContent=label
  }
  if(m.winner!==null){
    outro++
    if(outro===20)el('#callout').textContent='K.O.'
    if(outro===84){
      el('#callout').textContent=''
      paint()
      popup('result',views.result(id,practice,m.winner===0,best,loot))
    }
  }
}

function paint(){
  if(portrait.matches) return
  if(match){
    art.fight(match,profiles.current)
    hud(match)
  } else art.menu(screen,id,profiles.current,menuTime)
}

function animate(now:number){
  requestAnimationFrame(animate)
  if(document.hidden||portrait.matches||panel&&match){last=0;return}
  const dt=last?Math.min(now-last,100):0
  if(!match){
    if(last&&dt<32) return
    menuTime+=dt/1000
  }
  last=now
  if(match){
    elapsed+=dt
    if(elapsed<stepTime)return
    while(elapsed>=stepTime&&!panel){
      elapsed-=stepTime
      frame(match)
    }
  }
  paint()
}
sound.enabled=profiles.current.sound
menu('home')
if(!navigator.maxTouchPoints&&!matchMedia('(any-pointer:coarse)').matches){
  ui.inert=true
  game.classList.add('no-touch')
}
checkStorage()
requestAnimationFrame(animate)
