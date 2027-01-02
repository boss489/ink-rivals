import {slots,wear,resetLook,type Look,type Slot} from './wardrobe'
import {normalName} from './normals'
import {beyondReach,bossSign,bossCue,INTRO_TICKS,type BossCue} from './boss-cues'
import {contracts,Rematch,nextRematch,recordRematch} from './rematches'
import {offlineEntry,offlinePanel,openOffline,renderOffline,prepareOffline,installGame} from './offline'
import {TrialRun,trials,trialOpen,recordTrial,claimTrials} from './trials'
import {Playback,entrance,takeEntrance,conclusion,scenes,available,filmFor,type Film} from './cinematics'
import {icon} from './icons'
import {GauntletRun,grantGauntletRecord,type GauntletMode} from './gauntlet'
import {objectives,conditions} from './chronicle'
import {actIndex,actStart,roundCount,isBoss,storyLength} from './story'
import {armed,staffHeavy,weaponLabel} from './weapons'
import {dashMoves,horizontal,swiftKick} from './direction'
import {destinations} from './boundary'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-800.css'
import {Coach} from './coach'
import {ComboCoach,shotLessons,controlsFor,handbook,superLessons,type Recipe} from './handbook'
import './style.css'
import './dojo.css'
import './wardrobe.css'
import {arts,heroes,heroIds,artIds,styleGuide,routeInfo,airRoute,type Hero,type ArtId} from './roster'
import {MissionRun,missions,claim,type Mission} from './missions'
import {currentRound,awardSeal,selectHero,buyArt,slotArt} from './progress'
import {comboBook,comboBar,comboProgress,comboPause,drills,opponents,board,roster,arsenal,verdict,groups,stepLabel,prerequisite,type Pattern} from './dojo'
import {Art} from './art'
import {Match,THROW_ESCAPE_TICKS,ROUND_TICKS} from './combat'
import {TouchState,attachControls} from './input'
import {rivals,MockBilling,Profiles,SAVE_KEY,equip,fulfill,products,settle,recordMastery,recordHeroWin,claimMastery,masteryBonus,type BillingProvider} from './progress'
import {Sound} from './sound'
import {Music,arenaMusic} from './music'
import * as views from './ui'

const el=(s:string)=>document.querySelector<HTMLElement>(s)!
const game=el('#game'), ui=el('#ui'), overlay=el('#overlay')
const art=new Art(document.querySelector('canvas')!)
const input=new TouchState()
const sound=new Sound()
const music=new Music()
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const profiles=new Profiles({
  getItem:key=>localStorage.getItem(key),
  setItem:(key,value)=>localStorage.setItem(key,value)
},reduceMotion.matches)
type Panel='handbook'|'offline'|'gallery'|'journal'|'contents'|'drills'|'settings'|'guide'|'pause'|'buy'|'result'|'practice'|'mastery'|'gauntlet'
let screen:views.Screen='home', panel:Panel|null=null
let id=0, sku=0, busy=false, warning=false
let tab:views.InventoryTab='gear'
let filter:Slot='outfit',trying='',fitting:Look|undefined
let matchControls=profiles.current.controls
let preview:Hero=profiles.current.hero, focusArt:ArtId=profiles.current.arts[0]??'rush'
let lesson=missions[0], run:MissionRun|null=null, granted=false, finishDelay=0
let guideFromPractice=false
let pattern:Pattern='free'
let practiceStage=0, stage=0
let coach=new Coach()
let combo:ComboCoach|null=null, slowPractice=true
const comboBest=new Map<Recipe,number>()
let superBook=false,shotBook=false
let sign:ReturnType<typeof bossSign>,shiftTick:number|undefined
let match:Match|null=null, practice=false, best=0, intro=0, outro=0, chainTime=0
let climax=false
let last=0, elapsed=0, menuTime=0, toastTimer=0
let loot:ReturnType<typeof settle>
let heroBonus=0,seal=0
let gauntlet:GauntletRun|null=null
let rematch:Rematch|null=null, rematchIndex=0, loaner:Hero=profiles.current.hero, rematchBonus=0
let trial:TrialRun|null=null, trialIndex=0, improved=false
let prevFocus:HTMLElement|null
let reel:Playback|null=null
let filmFocus:HTMLElement|null=null
let refreshAfterFilm=false
const portrait=matchMedia('(orientation: portrait)')
const stepTime=1000/60
let backgrounded=document.hidden
function syncMusicPause(){
  music.pause(backgrounded||portrait.matches||!!(match&&panel&&panel!=='result'))
}
function audioMix(){
  const p=profiles.current
  sound.enabled=p.sound
  sound.gain=p.soundLevel*.01
  music.enabled=p.music
  music.gain=p.musicLevel*.01
}
function unlockAudio(){
  if(document.hidden||portrait.matches)return
  backgrounded=false
  if(profiles.current.sound||profiles.current.music){
    sound.unlock()
    music.connect(sound.context,sound.musicBus)
  }
  syncMusicPause()
}

function toast(text:string) {
  const t=el('#toast')
  clearTimeout(toastTimer)
  t.textContent=text
  t.classList.add('visible')
  toastTimer=window.setTimeout(()=>t.classList.remove('visible'),2100)
}
function checkStorage(){
  if(!reel&&profiles.temporary&&!warning){
    toast('저장소를 읽거나 쓸 수 없어 이번 세션에서만 진행됩니다.')
    warning=true
  }
}
function resetInput(){
  sound.setCharging(false,0)
  releaseControls()
  match?.clearInput()
  elapsed=last=0
}
function popup(next:Panel|null,html=''){
  if(!panel && next) prevFocus=document.activeElement as HTMLElement|null
  panel=next
  syncMusicPause()
  resetInput()
  ui.inert=!!next
  if(next===null){
    overlay.replaceChildren()
    if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true})
    prevFocus=null
    return
  }
  const close=next==='pause'||next==='result'?'':views.closeButton
  overlay.innerHTML='<div role="dialog" aria-modal="true" aria-label="'+({handbook:'콤보 수첩',offline:'오프라인 플레이',gallery:'영상 다시보기',journal:'이야기',contents:'막 선택',drills:'연습 상대',pause:'일시 정지',guide:'조작법',practice:'연습',mastery:'도전 기록',gauntlet:'연승전',settings:'설정',buy:'모의 구매',result:'경기 결과'}[next])+'" class="panel '+next+'">'+close+html+'</div>'
  overlay.querySelector('button')?.focus({preventScroll:true})
}
// Films never start or settle a fight. Leave the invoking screen underneath.
function showFilm(film:Film){
  resetInput()
  reel=new Playback(film)
  filmFocus=document.activeElement as HTMLElement|null
  ui.inert=overlay.inert=true
  game.classList.add('showing')
  game.insertAdjacentHTML('beforeend',views.cinema(film))
  el('[data-go=film-skip]').focus({preventScroll:true})
  paint()
}
function finishFilm(){
  reel=null
  el('#cinema').remove()
  game.classList.remove('showing')
  ui.inert=!!panel
  overlay.inert=false
  resetInput()
  if(refreshAfterFilm&&screen==='campaign'){
    // Another tab changed the profile. Do not trigger an entrance on refresh.
    const replay=panel==='gallery'
    menu('campaign',false)
    if(replay)popup('gallery',views.gallery(profiles.current,id))
  }else paint()
  refreshAfterFilm=false
  if(filmFocus?.isConnected&&filmFocus.closest('#overlay'))filmFocus.focus({preventScroll:true})
  else if(screen==='campaign')el(panel?'.gallery .square':'[data-go=gallery]').focus({preventScroll:true})
  checkStorage()
  filmFocus=null
}
function filmAction(go:string){
  if(!reel)return
  if(go==='film-skip')finishFilm()
  else if(go==='film-pause'){
    reel.paused=!reel.paused
    last=0
    const button=el('[data-go=film-pause]')
    button.innerHTML=icon(reel.paused?'play':'pause')
    button.setAttribute('aria-label',reel.paused?'계속 보기':'일시 정지')
  }
}
function menu(where:Exclude<views.Screen,'fight'>,present=true){
  el('#toast').classList.remove('visible')
  popup(null)
  match=null
  run=null
  gauntlet=null
  trial=null
  rematch=null
  combo=null
  screen=where
  music.scene('menu')
  syncMusicPause()
  ui.removeAttribute('data-stance')
  ui.removeAttribute('data-state')
  delete ui.dataset.gauntlet
  delete ui.dataset.combo
  const p=profiles.current
  fitting=undefined
  ui.className=where
  switch(where){
    case 'rematches':id=contracts[rematchIndex].rival;ui.innerHTML=views.rematchBoard(p,rematchIndex,loaner);break
    case 'trials':id=trials[trialIndex].rival;ui.innerHTML=views.trialBoard(p,trialIndex);break
    case 'home':ui.innerHTML=views.home(p,offlineEntry());renderOffline();break
    case 'arts':ui.innerHTML=arsenal(p,focusArt);break
    case 'roster':ui.innerHTML=roster(p,preview);break
    case 'missions':ui.innerHTML=board(p,lesson);break
    case 'campaign':ui.innerHTML=views.campaign(p,id);break
    case 'gear':
      if(tab==='skins')fitting=views.dressingRoom(ui,p,filter,trying)
      else ui.innerHTML=views.loadout(p,tab)
      break
    case 'shop':ui.innerHTML=views.shop(p);break
  }
  if(where==='campaign'&&present&&entrance(p,id)){
    const film=profiles.update(save=>takeEntrance(save,id))
    if(film){showFilm(film);return}
  }
  paint()
}
function practiceSetup(){
  popup('practice',views.practiceSetup(profiles.current,drills[pattern],['도장','도시','성채'][practiceStage],!!match))
}
function openBook(special=false,shots=false){
  if(screen!=='roster')menu('roster')
  el('[data-go=handbook]').focus({preventScroll:true})
  shotBook=shots
  superBook=special
  popup('handbook',comboBook(preview,comboBest,superBook,shotBook))
}
type StartOptions={mission?:Mission,carry?:boolean,challenge?:number,guide?:ComboCoach,contract?:Rematch}
function start(training:boolean,{mission,carry,challenge,guide,contract}:StartOptions={}){
  if(challenge!==undefined&&!trialOpen(profiles.current,challenge)){menu('trials');return}
  trial=challenge===undefined?null:new TrialRun(challenge)
  rematch=contract??null
  rematchBonus=0
  improved=false
  if(!carry)gauntlet=null
  el('#toast').classList.remove('visible')
  popup(null)
  combo=guide??null
  coach=new Coach()
  practice=training
  const p=profiles.current
  if(mission&&prerequisite(p,mission)){
    menu('missions')
    toast(prerequisite(p,mission))
    return
  }
  if(rematch)id=rematch.spec.rival
  if(trial)id=trial.spec.rival
  if(gauntlet)id=gauntlet.rival
  if(training)id=0
  if(mission)id=mission.rival
  stage=combo?0:training&&!mission?practiceStage:rivals[id].stage
  run=mission?new MissionRun(mission):null
  finishDelay=0
  granted=false
  const drill=mission?mission.drill:training&&pattern!=='free'?pattern:undefined
  const kit=gauntlet?.kit??p
  const story=!training&&!mission&&!gauntlet&&!trial&&!rematch
  sign=story?bossSign(id):undefined
  shiftTick=undefined
  const round=story?currentRound(p,id):0
  seal=heroBonus=0
  match=combo?.createMatch()??trial?.match??rematch?.match??new Match({rival:id,round,gauntlet:!!gauntlet,assist:story&&p.cleared===id?p.losses:0,gear:kit.gear,skill:kit.skill,hero:kit.hero,arts:[...kit.arts],practice,drill,training:training&&!mission?p.training:undefined,seed:gauntlet?.fightSeed??Math.floor(Math.random()*0xffffffff)})
  if(gauntlet){if(gauntlet.hp!==null)match.player.hp=gauntlet.hp;match.player.meter=gauntlet.meter}
  screen='fight'
  climax=false
  sound.prepareFight()
  music.scene(arenaMusic(stage,practice,!!mission))
  syncMusicPause()
  best=outro=chainTime=0
  intro=combo?0:INTRO_TICKS
  art.reset()
  ui.className='fight'
  // Each match keeps its own layout, even if another tab changes settings.
  matchControls=profiles.current.controls
  ui.innerHTML=views.battle(id,practice||!!run,matchControls,match.player.hero,!practice&&!run)
  if(match.options.drill==='seal')el('.enemy .names b').textContent='단비 · 연습'
  art.frameControls(ui)
  ui.removeAttribute('data-state')
  ui.removeAttribute('data-stance')
  el('#callout').textContent=rematch?'REMATCH':trial?'TRIAL '+(trial.index+1):run?'MISSION':practice?'PRACTICE':gauntlet?'ROUND '+(gauntlet.wins+1)+' / '+gauntlet.rounds:'READY'
  if(combo){
    ui.classList.add('learning')
    ui.dataset.state='live'
    el('#callout').textContent=''
    el('.hud').insertAdjacentHTML('beforeend',comboBar(slowPractice,combo.hero==='seal'))
    el('#route').className='commands'
    el('#coach').setAttribute('role','status')
  }else if(run)missionHud(match,run)
  else if(practice)el('#coach').textContent=coach.hint(match,[])
  if(sign){
    el('.enemy').dataset.sign=sign
    sound.play(sign)
  }
  hud(match)
  paint()
}

function pause(){
  if(match&&!finishDelay&&match.winner===null){
    sound.stop()
    popup('pause',combo?comboPause(combo):views.pause(!!run,match.options.arts!,practice&&!run,!!gauntlet,trial??undefined,rematch??undefined))
  }
}
function close(){
  if(panel==='offline'&&busy)return
  if(panel==='drills'){practiceSetup();return}
  if(panel==='practice'&&match){pause();return}
  if(panel==='buy'){ void purchase('cancel');return }
  if(panel==='guide'&&guideFromPractice){practiceSetup();return}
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
  if(reel){filmAction(go);return}
  const p=profiles.current
  if(go.startsWith('replay-')){
    const kind=scenes.find(k=>go==='replay-'+k)
    const act=actIndex(id)
    if(kind&&panel==='gallery'&&available(p,act,kind))showFilm(filmFor(act,kind))
    return
  }
  if(go.startsWith('see-')){
    preview=heroIds.find(h=>go==='see-'+h)??p.hero
    menu('roster')
  }
  if(go.startsWith('art-')){
    focusArt=artIds.find(a=>go==='art-'+a)??'rush'
    menu('arts')
  }
  if(go==='slot-0'||go==='slot-1'){
    if(!p.ownedArts.includes(focusArt)){toast('먼저 이 기술을 구매하세요.');return}
    const slot=go==='slot-0'?0:1
    const msg=profiles.update(save=>slotArt(save,slot,p.arts[slot]===focusArt?null:focusArt))
    menu('arts')
    toast(msg)
  }
  if(/^arena-[012]$/.test(go)){
    practiceStage=Number(go.slice(6))
    popup('drills',opponents(pattern,practiceStage))
  }
  if(go.startsWith('drill-')){
    pattern=go.slice(6) as Pattern
    practiceSetup()
  }
  if(screen==='rematches'&&go.startsWith('loan-')){
    loaner=heroIds.find(h=>go==='loan-'+h)??loaner
    menu('rematches')
    return
  }
  if(screen==='rematches'&&/^rival-\d+$/.test(go)){
    const n=Number(go.slice(6))
    if(contracts[n]){rematchIndex=n;menu('rematches')}
    return
  }
  if(screen==='trials'&&/^(trial|tier)-[0-9]+$/.test(go)){
    const n=Number(go.split('-')[1])*(go.startsWith('tier-')?4:1)
    if(trials[n]){trialIndex=n;menu('trials')}
    return
  }
  if(go.startsWith('group-')){
    lesson=missions.find(m=>m.group===groups[Number(go.slice(6))])??lesson
    menu('missions')
  }
  if(go.startsWith('mission-')||go.startsWith('find-')){
    lesson=missions.find(m=>go==='mission-'+m.id||go==='find-'+m.id)??lesson
    menu('missions')
  }
  if(/^mastery-\d+$/.test(go)){
    const n=Number(go.slice(8))
    if(!rivals[n]||n>p.cleared){toast('이전 챕터에서 승리하면 열립니다.');return}
    id=n;menu('campaign');return
  }
  if(go.startsWith('act-')){
    const act=Number(go.slice(4)),n=actStart(act)
    if(rivals[n]){id=Math.max(n,Math.min(p.cleared,actStart(act+1)-1));menu('campaign')}
    return
  }
  if(go.startsWith('chapter-')){
    const n=Number(go.split('-')[1])
    if(!rivals[n]||n>p.cleared){toast('이전 챕터에서 승리하면 열립니다.');return}
    id=n;menu('campaign')
  }
  if(screen==='gear'&&tab==='skins'){
    const category=slots.find(x=>go==='filter-'+x)
    if(category||go.startsWith('try-')){
      if(category)filter=category
      trying=category?'':go.slice(4)
      menu('gear')
      return
    }
    if(go==='fit-prev'||go==='fit-next'||go==='fit-reset'||go.startsWith('wear-')){
      const message=profiles.update(save=>{
        if(save.hero!==p.hero)return '선택한 격투가가 바뀌었습니다'
        if(go==='fit-reset')resetLook(save)
        else if(go.startsWith('wear-'))return wear(save,filter,go.slice(5),true)
        else{
          const roster=save.ownedHeroes
          const index=(roster.indexOf(save.hero)+(go==='fit-prev'?-1:1)+roster.length)%roster.length
          selectHero(save,roster[index])
        }
      })
      trying=''
      menu('gear')
      if(message&&!message.endsWith('완료'))toast(message)
      checkStorage()
      return
    }
  }
  if(go.startsWith('equip-')){
    const message=profiles.update(save=>equip(save,go.slice(6)))
    menu('gear')
    toast(message)
  }
  if(/^buy-\d+$/.test(go)){
    sku=Number(go.split('-')[1])
    if(p.receipts.some(r=>r.sku===products[sku].sku)){toast('이미 지급된 상품입니다');return}
    popup('buy',views.purchase(sku))
  }
  switch(go){
    case 'home':menu('home');break
    case 'recommended':{
      const next=views.recommendedMission(p)
      if(next){lesson=next;start(true,{mission:next})}
      break
    }
    case 'gallery':if(screen==='campaign')popup('gallery',views.gallery(p,id));break
    case 'journal':popup('journal',views.journal(p,id));break
    case 'contents':popup('contents',views.contents(p,id));break
    case 'mastery':popup('mastery',views.mastery(p));break
    case 'rematches':
      if(screen==='home'){
        loaner=p.hero
        const next=nextRematch(p,loaner)
        rematchIndex=next?.index??0
        loaner=next?.hero??loaner
      }
      menu('rematches');break
    case 'rematch-next':{
      if(!rematch||panel!=='result')break
      const next=nextRematch(p,rematch.hero,rematch.index)
      if(next){rematchIndex=next.index;loaner=next.hero}
      menu('rematches');break
    }
    case 'rematch-go':if(screen==='rematches')start(false,{contract:new Rematch(rematchIndex,loaner)});break
    case 'trials':menu('trials');break
    case 'trial-go':if(screen==='trials')start(false,{challenge:trialIndex});break
    case 'trial-claim':{
      if(screen!=='trials'&&!(trial&&panel==='result'))break
      busy=true
      try{
        const action=()=>profiles.update(claimTrials)
        const bonus=navigator.locks?await navigator.locks.request(SAVE_KEY,action):action()
        if(trial)popup('result',views.trialResult(profiles.current,trial,improved,profiles.temporary))
        else menu('trials')
        toast(bonus?'시련 보상 +'+bonus+' 코인':'수령할 보상이 없습니다.')
      }finally{busy=false}
      break
    }
    case 'gauntlet':popup('gauntlet',views.gauntletMenu(p));break
    case 'gauntlet-trial':case 'gauntlet-marathon':{
      if(panel!=='gauntlet')break
      const mode=go.slice(9) as GauntletMode
      if(mode==='marathon'&&p.cleared<4){toast('1막을 먼저 클리어하세요.');break}
      gauntlet=new GauntletRun(mode,p.cleared,Math.floor(Math.random()*0xffffffff),p)
      start(false,{carry:true});break
    }
    case 'gauntlet-next':if(gauntlet&&!gauntlet.finished&&panel==='result')start(false,{carry:true});break
    case 'gauntlet-exit':menu('home');break
    case 'claim-mastery':{
      if(panel!=='mastery')break
      busy=true
      try{
        const action=()=>profiles.update(claimMastery)
        const bonus=navigator.locks?await navigator.locks.request(SAVE_KEY,action):action()
        // Refresh the balance behind the panel without leaving the records.
        const where=screen==='campaign'?'campaign':'home'
        menu(where);popup('mastery',views.mastery(profiles.current))
        toast(bonus?'도전 보상 +'+bonus+' 코인':'수령할 보상이 없습니다.')
      }finally{busy=false}
      break
    }
    case 'roster':preview=p.hero;menu('roster');break
    case 'handbook':
      if(panel==='practice'&&!match)preview=p.hero
      else if(screen!=='roster')break
      openBook()
      break
    case 'combo-0':case 'combo-1':
      if(panel==='handbook')start(true,{guide:new ComboCoach(preview,handbook[preview][go==='combo-0'?0:1])})
      break
    case 'book-shots':if(panel==='handbook'&&preview==='seal')openBook(false,!shotBook);break
    case 'shot-0':case 'shot-1':case 'shot-2':
      if(panel==='handbook'&&shotBook)start(true,{guide:new ComboCoach('seal',shotLessons[Number(go.slice(5))])})
      break
    case 'combo-mirror':
      if(combo?.hero==='seal')start(true,{guide:new ComboCoach(combo.hero,combo.recipe,!combo.mirror)})
      break
    case 'book-switch':if(panel==='handbook')openBook(!superBook);break
    case 'super-0':case 'super-1':case 'super-2':
      if(panel==='handbook'&&superBook)start(true,{guide:new ComboCoach(preview,superLessons[preview][Number(go.slice(6))])})
      break
    case 'combo-book':if(combo)openBook(!!combo.recipe.superGoal,!!combo.recipe.shotGoal);break
    case 'combo-retry':
      if(combo)start(true,{guide:new ComboCoach(combo.hero,combo.recipe,combo.mirror)})
      break
    case 'combo-speed':
      if(combo){
        slowPractice=!slowPractice
        const speed=el('[data-go=combo-speed]')
        speed.setAttribute('aria-pressed',String(slowPractice))
        speed.textContent=slowPractice?'0.5배속':'1배속'
      }
      break
    case 'arts':menu('arts');break
    case 'missions':menu('missions');break
    case 'drills':popup('drills',opponents(pattern,practiceStage));break
    case 'select-hero':{
      const msg=profiles.update(save=>selectHero(save,preview))
      menu('roster')
      toast(msg)
      break
    }
    case 'buy-art':{
      const msg=profiles.update(save=>buyArt(save,focusArt))
      menu('arts')
      toast(msg)
      break
    }
    case 'attempt':{
      if(!prerequisite(p,lesson)){start(!!lesson.drill,{mission:lesson});break}
      if(!lesson.drill&&p.cleared<lesson.rival){id=p.cleared;menu('campaign')}
      else if(lesson.hero&&lesson.hero!==p.hero){preview=lesson.hero;menu('roster')}
      else if(lesson.art&&!p.arts.includes(lesson.art)){focusArt=lesson.art;menu('arts')}
      else{tab='gear';menu('gear')}
      toast(prerequisite(p,lesson))
      break
    }
    case 'advance-lesson':
      lesson=missions[(missions.indexOf(lesson)+1)%missions.length]
      menu('missions')
      break
    case 'campaign':id=Math.min(storyLength-1,p.cleared);menu('campaign');break
    case 'next':id=Math.min(storyLength-1,id+1);menu('campaign');break
    case 'guide':
      guideFromPractice=panel==='practice'
      popup('guide',views.guide(!!match,match?matchControls:p.controls,drills[pattern],guideFromPractice));break
    case 'direction-guide':
      if(panel==='guide')popup('guide',views.directionGuide(match?.player.hero??p.hero));break
    case 'guide-basic':
      if(panel==='guide')popup('guide',views.guide(!!match,match?matchControls:p.controls,drills[pattern],guideFromPractice));break
    case 'offline':
      if(screen==='home'&&!panel){
        popup('offline',offlinePanel())
        renderOffline()
        void openOffline()
      }
      break
    case 'install':if(panel==='offline')void installGame();break
    case 'prepare':
      if(screen==='home'&&panel==='offline')void prepareOffline()
      break
    case 'apply-update':
      if(screen==='home'&&panel==='offline'){
        busy=true
        try{await prepareOffline(true)}finally{busy=false}
      }
      break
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
    case 'music':
    case 'cinematics':
    case 'reduced':
      profiles.update(save=>{save[go]=!save[go]})
      audioMix()
      unlockAudio()
      popup('settings',views.settings(profiles.current,profiles.temporary));break
    case 'gear':
    case 'skills':
    case 'skins':
      trying=''
      filter=screen==='shop'?'dye':'outfit'
      tab=go;menu('gear');break
    case 'shop':menu('shop');break
    case 'cancel':
    case 'failure':
    case 'success':await purchase(go);break
    case 'practice':
    case 'practice-config':practiceSetup();break
    case 'training-infiniteHealth':
    case 'training-stationary': {
      if(panel!=='practice')break
      const key=go==='training-infiniteHealth'?'infiniteHealth':'stationary'
      profiles.update(save=>{save.training[key]=!save.training[key]})
      practiceSetup()
      overlay.querySelector<HTMLElement>('[data-go="'+go+'"]')?.focus({preventScroll:true})
      break
    }
    case 'practice-go':start(true);break
    case 'start':if(id<=p.cleared)start(false);else toast('이전 챕터를 먼저 클리어하세요.');break
    case 'retry':
      if(rematch)start(false,{contract:new Rematch(rematch.index,rematch.hero)})
      else if(!gauntlet)start(practice,{mission:run?lesson:undefined,challenge:trial?.index})
      break
    case 'pause':pause();break
    case 'resume':
    case 'close':close();break
  }
  checkStorage()
}

game.addEventListener('pointerdown',unlockAudio,{passive:true})
game.addEventListener('input',e=>{
  const range=e.target as HTMLInputElement
  if(panel!=='settings'||range.type!=='range')return
  const key=range.dataset.volume
  if(key!=='soundLevel'&&key!=='musicLevel')return
  const value=Number(range.value)
  const output=range.parentElement?.querySelector('output')
  if(output)output.textContent=value+'%'
  if(key==='soundLevel')sound.gain=value*.01
  else music.gain=value*.01
})
game.addEventListener('change',e=>{
  const range=e.target as HTMLInputElement
  const key=range.dataset.volume
  if(panel!=='settings'||range.type!=='range'||(key!=='soundLevel'&&key!=='musicLevel'))return
  const value=Number(range.value)
  profiles.update(p=>{p[key]=value})
  audioMix()
  checkStorage()
})
game.addEventListener('click',e=>{
  const btn=(e.target as Element).closest<HTMLButtonElement>('button[data-go]')
  if(!btn||portrait.matches) return
  sound.play('ui')
  void navigate(btn.dataset.go!)
})
document.addEventListener('keydown',e=>{
  if(e.isTrusted)unlockAudio()
  if(reel){
    if(e.key==='Escape'){e.preventDefault();finishFilm()}
    else if(e.key===' '&&document.activeElement===document.body){e.preventDefault();if(!e.repeat)filmAction('film-pause')}
    return
  }
  if(e.key==='Escape'&&!e.repeat){
    if(panel)close()
    else if(match)pause()
    else menu('home')
  }
})
const releaseControls=attachControls(ui,input,()=>!!match&&!panel&&!combo?.ended&&!finishDelay&&match.winner===null,()=>match?.clearInput())

function suspend(){
  backgrounded=true
  syncMusicPause()
  resetInput()
  if(match&&!panel&&!finishDelay&&match.winner===null)pause()
  else sound.stop()
}
window.addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)suspend()
  else{backgrounded=false;syncMusicPause()}
})
window.addEventListener('focus',()=>{backgrounded=document.hidden;syncMusicPause()})
window.addEventListener('pageshow',()=>{backgrounded=document.hidden;syncMusicPause()})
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
    backgrounded=document.hidden
    syncMusicPause()
    art.resize()
    if(match)art.frameControls(ui)
    paint()
  }
})
window.addEventListener('storage',e=>{
  if(e.key===SAVE_KEY){
    profiles.reload()
    audioMix()
    if(reel){refreshAfterFilm=true;return}
    if(panel==='gallery')popup('gallery',views.gallery(profiles.current,id))
    else if(panel==='settings')popup('settings',views.settings(profiles.current,profiles.temporary))
    else if(screen!=='fight'&&!panel) menu(screen,false)
  }
})

function write(selector:string,message:string){
  const node=el(selector)
  if(node.textContent!==message)node.textContent=message
}
function missionHud(m:Match,active:MissionRun){
  const time=lesson.timeLimit===undefined?'':' · '+Math.max(0,lesson.timeLimit-Math.floor(m.tick/60))+'초'
  const step=stepLabel(lesson,active.count,m.options.arts!)
  write('#route',lesson.name+'  '+active.count+' / '+lesson.steps.length+time)
  write('#coach',active.done?'미션 성공!':active.failed?active.feedback:(step?'다음 · '+step:'')+(active.feedback?'  '+active.feedback:''))
}
function comboHud(m:Match,c:ComboCoach){
  write('#coach',c.hint(m))
  const route=el('#route')
  const state=c.done?'done':c.failure?'failed':'active'
  const ready=c.ready(m)
  const key=[c.count,state,ready,m.player.face].join('-')
  if(route.dataset.step===key)return
  route.dataset.step=key
  ui.dataset.combo=state
  route.innerHTML=comboProgress(c)
  el('.move').inert=el('.actions').inert=c.ended
  const keys=ready?controlsFor(c.step[0],m.player.face):[]
  for(const pad of ui.querySelectorAll<HTMLElement>('[data-action]')){
    pad.classList.toggle('prompt',keys.some(k=>k===pad.dataset.action))
  }
  const arrows=['up','right','down','left']
  ui.querySelectorAll('.compass svg').forEach((svg,i)=>svg.classList.toggle('prompt',keys.some(k=>k===arrows[i])))
}
function hud(m:Match,cue?:BossCue){
  for(const side of ['player','enemy'] as const){
    const f=m[side], group=el('.stats.'+side)
    const bar=group.querySelector<HTMLElement>('.hp')!
    const percent=Math.round(f.hp/f.maxHp*100)
    if(bar.getAttribute('aria-valuenow')!==String(percent)){
      bar.setAttribute('aria-valuenow',String(percent))
      group.querySelector('em')!.textContent=side==='enemy'&&m.options.training?.infiniteHealth?'∞ / ∞':f.hp+' / '+f.maxHp
      if(side==='enemy'&&m.options.training?.infiniteHealth)bar.setAttribute('aria-valuetext','체력 무한')
      group.style.setProperty('--hp',String(f.hp/f.maxHp))
    }
    const meter=group.querySelector('.power')!
    if(meter.getAttribute('aria-valuenow')!==String(f.meter)){
      meter.setAttribute('aria-valuenow',String(f.meter))
      group.style.setProperty('--meter',String(f.meter*.01))
    }
    group.style.setProperty('--pressure',String(f.pressure*.01))
  }
  if(!practice&&!run){
    if(gauntlet)ui.dataset.gauntlet=(Math.min(gauntlet.wins+1,gauntlet.rounds))+'/'+gauntlet.rounds
    const seconds=Math.max(0,Math.ceil(((trial?trial.spec.seconds*60:ROUND_TICKS)-(m.roundEndTick??m.tick))/60))
    write('#round-time',String(seconds).padStart(2,'0'))
    el('#round-time').classList.toggle('urgent',seconds<=10)
  }
  const stance=m.player.height>0?'air':m.player.low?'low':'standing'
  const f=m.player
  const airLink=f.high?m.highLink??'':stance==='air'&&f.mode==='attack'&&f.clean&&m.enemy.height>0&&
    (f.move==='airKick'||f.move==='skyPalm'||f.move==='airVault'&&!f.nextHit)?f.move:''
  const dir=stance==='standing'&&f.free&&!input.held.has('up')&&!input.held.has('down')?
    horizontal(f.face,input.held.has('left'),input.held.has('right')):'neutral'
  ui.dataset.facing=f.face===1?'right':'left'
  write('#facing-hint',f.face===1?'앞 →':'← 앞')
  const kick=f.mode==='attack'?swiftKick(f.hero,f.move)??staffHeavy(f.hero,f.move):undefined
  const dash=m.dashMove
  if(ui.dataset.dash!==(dash??'')||ui.dataset.stance!==stance||ui.dataset.link!==airLink||ui.dataset.direction!==dir||ui.dataset.kick!==kick?.name){
    ui.dataset.dash=dash??''
    if(kick)ui.dataset.kick=kick.name
    else if(ui.dataset.kick)delete ui.dataset.kick
    ui.dataset.direction=dir
    ui.dataset.link=airLink
    ui.dataset.stance=stance
    const label=(move:Parameters<typeof weaponLabel>[1],fallback:string)=>swiftKick(f.hero,move)?.name??normalName(f.hero,move)??weaponLabel(f.hero,move)??fallback
    const dashName=dash&&label(dash,dashMoves[dash])
    const [light,heavy]=dashName?[dashName,dashName]:kick?['약',kick.name]:airLink?[airLink==='airKick'?(armed(f.hero)?'연격':'장타'):airLink==='soar'?'고공타':'착지','찍기']:stance==='air'?[label('airKick','공중킥'),label('dive','급강하')]:
      stance==='low'?[label('sweep','쓸기'),label('uppercut','어퍼')]:dir==='forward'?[label('advancePalm','돌진장'),label('advanceKick','쇄풍각')]:
      dir==='back'?[label('retreatHook','백스핀'),label('retreatKick','회신각')]:['약','강']
    for(const [button,text] of [['light',light],['heavy',heavy]]){
      const pad=el('.pad.'+button)
      pad.querySelector('span')!.textContent=text
      pad.setAttribute('aria-label',kick&&button==='heavy'?kick.name:stance==='standing'&&dir==='neutral'?text+'공격':text==='어퍼'?'어퍼컷':text==='쇄풍각'?'쇄풍각 · 중단 내려차기':text)
    }
  }
  const slot=input.held.has('down')?1:0
  const key=m.options.arts?.[slot]
  const cd=Math.ceil(m.player.cooldowns[slot]/6)/10
  const label=key?arts[key].name:'미장착'
  const high=!!m.highLink
  const chase=f.launched&&m.enemy.height>0&&(f.mode==='attack'||f.mode==='jump'&&f.frame<14)
  const sky=el('#sky-hud')
  const altitude=Math.max(f.height,m.enemy.height)
  const skyActive=f.high||m.enemy.high
  sky.hidden=!skyActive&&!chase
  if(!sky.hidden){
    const phase=!skyActive?'띄우기 성공':m.enemy.slamming?(f.move==='eject'?(weaponLabel(f.hero,'eject')??'벽차기'):f.move==='nova'?'초필살':'급강하'):high&&f.move==='skyPalm'?'고공 3타':high&&f.move==='soar'?'고공 2타':f.vy>0?'고공 상승':'착지'
    const next=!skyActive?'↑ + 기술 추격':m.enemy.slamming?(f.move==='eject'?'벽 충돌 준비':'지면 착지 준비'):high&&f.move==='skyPalm'?'강 찍기 · 기술 벽':high&&f.move==='soar'?'약으로 고공 3타':'다음 연계는 착지 후'
    const ratio=altitude/106.5
    sky.dataset.height=String(Math.round(altitude))
    sky.dataset.phase=phase
    sky.style.setProperty('--alt',String(Math.min(1,altitude/390)))
    write('#sky-stage',phase)
    write('#sky-alt',ratio.toFixed(1)+'×')
    write('#sky-next',trial?.spec.rule==='gate'&&high?'기술로 벽차기':next)
  }else{
    delete sky.dataset.height
    delete sky.dataset.phase
  }
  const airReady=stance==='air'&&key&&airRoute(key)&&!cd&&(f.mode==='jump'&&!f.airStrike||f.mode==='attack'&&['airKick','skyPalm'].includes(f.move)&&f.clean)
  // Soar and its follow-up use the technique button even with empty slots.
  // Show the physical label throughout hitstop, before altitude changes.
  const guidedTech=combo?.recipe.steps.some(([,move])=>move==='soar')
  const seal=f.hero==='seal'&&dir!=='neutral'?(f.sealWait?Math.ceil(f.sealWait/6)/10+'초':dir==='forward'?'꽃인':'물인'):''
  const guidedSeal=combo?.recipe.steps.some(([,move])=>move==='sealShot'||move==='sealLow')
  const branch=seal||(guidedSeal?'기술':'')||(guidedTech?'기술':high?(armed(f.hero)?'벽 공격':'벽차기'):chase?'↑추격':airReady?weaponLabel(f.hero,airRoute(key)!)??routeInfo(airRoute(key)!)!.short:'')
  write('.tech span',branch||(cd?cd+'초':key?'기술 '+(slot?'B':'A'):'빈 슬롯'))
  const tech=el('.pad.tech')
  const mode=branch||String(slot)
  if(tech.dataset.slot!==mode){
    tech.dataset.slot=mode
    tech.setAttribute('aria-label',seal||guidedSeal?'단비 부적 · 앞 꽃인 / 뒤 물인':guidedTech?'기술 · 고공 연계':high?'고공 '+branch:(slot?'아래 기술 B ':'기술 A ')+label+(chase?' · 위와 함께 고공 추격':''))
    tech.style.color=seal||guidedSeal?heroes.seal.color:branch?'#a5f8ff':key?arts[key].color:'#cdcad5'
  }
  tech.classList.toggle('branch',!!branch&&!guidedTech)
  tech.classList.toggle('cooling',seal?!!f.sealWait:!branch&&(!!cd||!key))
  const full=f.meter===100, charging=f.mode==='charge'
  const special=el('.special')
  sound.setCharging(charging&&!panel&&!finishDelay,f.meter)
  special.classList.toggle('ready',full)
  special.classList.toggle('charging',charging)
  special.classList.toggle('nova',high&&full)
  const title=full?high?'초필살':'필살':charging?'충전 중':'기 충전'
  if(special.getAttribute('aria-label')!==title){
    special.setAttribute('aria-label',title)
    write('.special span',title)
  }
  const zone=m.boundary.travel===1?'annex':m.boundary.fracture?'crossing':'start'
  if(ui.dataset.zone!==zone)ui.dataset.zone=zone
  const goal=rivals[id].sheet?.goal
  const caption=m.powerLabel|| (m.impression&&!gauntlet&&goal?((m.options.round??0)+1)+'/3 · '+(m.options.round===2?
    (m.achieved?'✓ ':'')+objectives[goal]:conditions[m.rule]):'')
  if(sign){
    const route=el('#route')
    if(cue){
      if(route.dataset.sign!==cue.sign)route.dataset.sign=cue.sign
      route.classList.toggle('urgent',!!cue.urgent)
      route.style.setProperty('--windup',String(cue.progress??0))
    }else if(route.dataset.sign){
      delete route.dataset.sign
      route.classList.remove('urgent')
      route.style.removeProperty('--windup')
    }
  }
  if(cue)write('#route',cue.text)
  else if(combo)comboHud(m,combo)
  else if(rematch)write('#route',rematch.status)
  else if(trial)write('#route',trial.won?'목표 달성':trial.failure||trial.status)
  else if(!run)write('#route',zone==='annex'?destinations[stage]:zone==='crossing'?(m.boundary.side===1?'→ ':'← ')+destinations[stage]:f.high?'고공 연계':f.mode==='attack'&&routeInfo(f.move)?(weaponLabel(f.hero,f.move)??routeInfo(f.move)!.name)+' · '+(f.hitIndex+1)+' / '+routeInfo(f.move)!.hits:f.mode==='attack'&&f.move==='heavy'?styleGuide[f.hero].heavy.split(' · ')[0]:caption)
  const caught=m.player.mode==='caught'
  const escape=caught&&m.player.frame<THROW_ESCAPE_TICKS
  const link=m.grabLink
  const grabLabel=link==='clinch'?'메치기':link==='airGrab'?'추격잡기':escape?'풀기':caught?'늦음':stance==='air'?(f.hero==='lock'&&f.mode==='jump'&&!f.airStrike?'공중잡기':'착지 후'):stance==='low'&&f.free?'걸기':dir==='forward'?'밀치기':dir==='back'?'뒤집기':'잡기'
  write('.grab span',grabLabel)
  el('.grab').setAttribute('aria-label',grabLabel==='잡기'?'잡기와 풀기':grabLabel==='착지 후'?'공중에서는 잡기 불가':grabLabel)
  el('.grab').classList.toggle('escape',escape||!!link)
  const staleCharge=combo?.recipe.superGoal&&m.player.meter<100&&m.notice.startsWith('기 완충')
  // A named wind-up already explains the guard height. Leave the other
  // side clear for throw escapes, special warnings and combat feedback.
  const warning=cue?.progress!==undefined||sign&&(m.winner!==null||beyondReach(m))?'':m.cue
  write('#notice',combo?.failure||combo?.done&&combo.recipe.superGoal||staleCharge?'':caught&&!escape?'풀기 늦음':warning||m.notice)
  if(rematch||isBoss(id))el('.enemy').classList.toggle('enraged',sign?m.enraged:m.enemy.hp<=m.enemy.maxHp/2)
}
// Serialize challenge records with claims in other tabs.
async function saveChallenge(result:TrialRun|Rematch){
  busy=true
  try{
    const action=()=>{
      if(result instanceof Rematch)rematchBonus=profiles.update(p=>recordRematch(p,result))
      else improved=profiles.update(p=>recordTrial(p,result))
    }
    if(navigator.locks)await navigator.locks.request(SAVE_KEY,action)
    else action()
    checkStorage()
  }finally{busy=false}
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
  // The cast overlay advances on the match clock, including 0.5x practice.
  // Hold existing impact FX, camera kick, HUD timers and lesson state.
  if(m.superStop){
    m.step(input.read())
    return
  }
  art.advance()
  if(trial&&finishDelay){
    if(finishDelay===1&&busy)return
    if(!--finishDelay){
      music.finish(trial.won)
      popup('result',views.trialResult(profiles.current,trial,improved,profiles.temporary))
    }
    return
  }
  if(run&&finishDelay){
    if(!--finishDelay){music.finish(run.done);popup('result',verdict(run,lesson,granted,best))}
    return
  }
  const commands=input.read()
  if(m.winner===null&&!m.player.height&&commands.pressed.has('special')&&m.player.meter<100){
    el('#chain').textContent='기 '+m.player.meter+' / 100'
    chainTime=48
  }
  const previousWinner=m.winner
  const events=m.step(commands)
  if(!practice&&!run&&!trial)m.judgeRound()
  if(sign&&m.enraged&&shiftTick===undefined&&m.winner===null){
    shiftTick=m.tick
    sound.play(sign,true)
  }
  if(!climax&&!practice&&!run&&m.winner===null&&((isBoss(id)&&m.enemy.hp<=m.enemy.maxHp*.50)||m.player.hp<=m.player.maxHp*.25||m.enemy.hp<=m.enemy.maxHp*.25)){
    climax=true
    music.scene('climax')
  }
  if(m.player.mode==='charge'||events.some(e=>e.kind==='full')){
    write('#chain','기 '+m.player.meter+' / 100')
    chainTime=24
  }
  if(chainTime && --chainTime===0)el('#chain').textContent=''
  for(const e of events){
    if(e.kind==='special'&&!e.target){
      chainTime=0
      write('#chain','')
    }
    sound.playEvent(e,m.player,m.enemy)
    music.duck(e)
    art.onEvent(e,m)
    if(e.kind==='hit' && e.target===1){
      best=Math.max(best,m.player.combo)
      if(m.player.combo>1){
        el('#chain').textContent=m.player.combo+' HIT'
        chainTime=45
      }
    }
  }
  if(combo){
    // Guided practice has no settlement path, including on retry or KO.
    if(!combo.ended){
      combo.update(m,events)
      if(combo.count>(comboBest.get(combo.recipe)??0))comboBest.set(combo.recipe,combo.count)
      if(combo.ended)resetInput()
    }
    return
  }
  if(trial){
    trial.update(events)
    if(trial.ended){
      const result=trial
      finishDelay=36
      resetInput()
      if(result.won)void saveChallenge(result)
    }
    return
  }
  if(rematch&&previousWinner===null)rematch.update(events)
  if(!run&&previousWinner===null&&m.winner!==null){
    ui.dataset.state=m.decision?'decision':'ko'
    if(rematch){
      if(rematch.rank)void saveChallenge(rematch)
    }else if(gauntlet){
      const g=gauntlet;g.resolve(m.winner===0,m.player.hp,m.player.maxHp,m.player.meter)
      g.lastBonus=profiles.update(p=>{const n=grantGauntletRecord(p.gauntlet,g.mode,g.kit.hero,g.wins);p.coins+=n;return n})
      g.reward+=g.lastBonus
    }else loot=profiles.update(p=>{
      const reward=settle(p,id,m.winner===0,practice,m.options.round)
      if(!reward.coins)return reward
      seal=awardSeal(p,id,m.achieved)
      recordMastery(p,id,m.winner===0,practice,m.tick,m.player.hp/m.player.maxHp*100,best,m.decision)
      heroBonus=recordHeroWin(p,id,m.player.hero,m.winner===0,practice)
      return reward
    })
    checkStorage()
    resetInput()
  }
  if(run){
    run.update(m,events)
    missionHud(m,run)
    if(run.done||run.failed||m.winner!==null){
      if(run.done){
        const success=run
        granted=profiles.update(p=>claim(p,success))
        checkStorage()
      }
      finishDelay=36
      resetInput()
    }
    return
  }
  if(practice&&m.winner===null){
    const label=coach.hint(m,events)
    if(el('#coach').textContent!==label)el('#coach').textContent=label
  }
  if(m.winner!==null){
    if(outro===83&&busy)return
    outro++
    if(outro===20)el('#callout').textContent=m.decision?'TIME':'K.O.'
    if(outro===84){
      el('#callout').textContent=''
      paint()
      music.finish(m.winner===0)
      if(rematch){
        popup('result',views.rematchResult(profiles.current,rematch,rematchBonus,profiles.temporary))
        return
      }
      const round=m.options.round??0
      if(!gauntlet&&!practice&&m.winner===0&&round+1<roundCount(id)){
        popup('result',views.intermission(id,round,profiles.temporary))
        return
      }
      popup('result',gauntlet?views.gauntletResult(gauntlet,m.winner===0,m.player.maxHp):views.result(id,practice,m.winner===0,best,loot,m.decision,masteryBonus(profiles.current),heroBonus,round,seal))
      if(!gauntlet&&!practice&&m.winner===0){
        const film=conclusion(profiles.current,id,loot.first)
        if(film)showFilm(film)
      }
    }
  }
}

function paint(){
  if(portrait.matches) return
  if(reel){
    const reduced=profiles.current.reduced||reduceMotion.matches
    art.cinematic(reel,profiles.current,reduced)
    const film=el('#cinema')
    if(film.dataset.shot!==String(reel.shot)){
      film.dataset.shot=String(reel.shot)
      write('#film-caption',reel.film.lines[reel.shot])
    }
    el('#cinema i').style.transform='scaleX('+(reduced?(reel.shot+1)/3:reel.ms/reel.film.duration)+')'
    return
  }
  if(match){
    const cue=sign?bossCue(match,sign,intro,shiftTick):undefined
    art.fight(match,profiles.current,stage,profiles.current.reduced||reduceMotion.matches,cue)
    hud(match,cue)
  } else art.menu(screen,id,screen==='roster'?{...profiles.current,hero:preview}:profiles.current,menuTime,fitting)
}

function animate(now:number){
  requestAnimationFrame(animate)
  if(document.hidden||portrait.matches||(reel?backgrounded||reel.paused:panel&&match)){last=0;return}
  const dt=last?Math.min(now-last,100):0
  if(reel){
    if(last&&dt<32)return
    last=now
    const shot=reel.shot
    if(reel.advance(dt))finishFilm()
    else if(shot!==reel.shot||!(profiles.current.reduced||reduceMotion.matches))paint()
    return
  }
  if(!match){
    if(last&&dt<32) return
    menuTime+=dt/1000
  }
  last=now
  if(match){
    elapsed+=combo&&slowPractice?dt/2:dt
    if(elapsed<stepTime)return
    while(elapsed>=stepTime&&!panel){
      elapsed-=stepTime
      frame(match)
    }
  }
  paint()
}
audioMix()
syncMusicPause()
menu('home')
if(!navigator.maxTouchPoints&&!matchMedia('(any-pointer:coarse)').matches){
  ui.inert=true
  game.classList.add('no-touch')
}
checkStorage()
requestAnimationFrame(animate)
