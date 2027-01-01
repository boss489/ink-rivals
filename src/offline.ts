import {icon} from './icons'

interface InstallPrompt extends Event { prompt():Promise<unknown> }
const enabled=import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator
const scope=new URL(import.meta.env.BASE_URL,location.origin).href
let prompt:InstallPrompt|undefined
let registration:ServiceWorkerRegistration|undefined
let ready=false, pending=false, message=''
let checking=0

const waiting=()=>registration?.waiting?.state==='installed'?registration.waiting:null
const preparing=()=>pending||!!registration?.installing

export function offlineEntry(){
  return enabled?'<button class="offline-entry" data-go="offline"></button>':''
}

export function offlinePanel(){
  return `<h2><small>OFFLINE PLAY</small>오프라인 플레이</h2>
    <p role="status"></p>
    <p>음악과 효과음까지 약 5MB를 저장해요. 준비 중에도 플레이할 수 있어요.</p>
    <p>진행 기록은 이 브라우저에만 남아요. 저장 공간이 부족하거나 사이트 데이터를 지우면 게임 파일과 기록이 사라질 수 있어요.</p>
    <div class="buttons"></div>`
}

export function renderOffline(){
  const entry=document.querySelector<HTMLButtonElement>('[data-go=offline]')
  if(!entry)return
  const update=waiting(), working=preparing()
  const label=working?'준비 중':update?'업데이트':ready?'오프라인 가능':'오프라인'
  entry.innerHTML=icon(ready&&!update?'check':'download')+label
  entry.setAttribute('aria-label','오프라인 플레이 · '+label)
  entry.dataset.state=working?'busy':update?'update':ready?'ready':'idle'
  const panel=document.querySelector('.panel.offline')
  if(!panel)return
  const status=ready?'오프라인 준비 완료':'오프라인 준비 전'
  const detail=message||(update?'새 버전이 준비됐어요.':'')
  panel.querySelector('[role=status]')!.textContent=working?'게임 파일 확인 중…':
    status+(detail?' · '+detail:'')
  const install=prompt?'<button data-go="install">앱 설치</button>':''
  const action=working?'준비 중…':update?'업데이트하고 다시 열기':ready?'업데이트 확인':'오프라인 준비'
  const buttons=panel.querySelector('.buttons')!
  const markup=install+`<button class="primary" data-go="${update?'apply-update':'prepare'}"${working?' disabled=""':''}>${action}</button>`
  if(buttons.innerHTML!==markup)buttons.innerHTML=markup
}

function ask(worker:ServiceWorker,action:string){
  return new Promise<string>((resolve,reject)=>{
    const channel=new MessageChannel()
    const timer=setTimeout(()=>{channel.port1.close();reject()},action==='repair'?120000:10000)
    channel.port1.onmessage=event=>{
      clearTimeout(timer)
      channel.port1.close()
      resolve(event.data)
    }
    worker.postMessage(action,[channel.port2])
  })
}

async function refresh(){
  const id=++checking
  const active=registration?.active
  // Launch only checks cache keys. Opening the panel also rehashes stored bytes.
  const action=document.querySelector('.panel.offline')?'verify':'status'
  const result=active && await ask(active,action).catch(()=>'error')
  if(id!==checking)return
  ready=result==='ready'
  renderOffline()
}

const failed='연결과 저장 공간을 확인한 뒤 다시 시도해 주세요.'
function observe(reg:ServiceWorkerRegistration){
  if(registration===reg)return
  registration=reg
  function track(){
    const worker=reg.installing
    if(!worker)return
    message=''
    renderOffline()
    worker.addEventListener('statechange',()=>{
      if(worker.state==='redundant'&&!reg.waiting&&reg.active?.state!=='activating')message=failed
      if(worker.state==='installed'||worker.state==='redundant'||worker.state==='activated')void refresh()
    })
  }
  reg.addEventListener('updatefound',track)
  track()
}

export async function openOffline(){
  if(!enabled)return
  try{
    const reg=await navigator.serviceWorker.getRegistration(scope)
    if(reg?.scope===scope)observe(reg)
    else if(!pending){registration=undefined;ready=false}
    await refresh()
  }catch{ready=false;message=failed;renderOffline()}
}

export async function prepareOffline(apply=false){
  if(preparing()||!enabled)return
  const target=waiting()
  if(apply!==!!target)return
  pending=true
  message=''
  renderOffline()
  try{
    if(target){
      const result=await ask(target,'apply')
      if(result==='tabs')message='다른 INK RIVALS 탭을 닫고 다시 시도해 주세요.'
      else if(result==='incomplete'){
        if(await ask(target,'repair')!=='ready')throw new Error()
        message='새 버전을 복구했어요. 다시 열려면 업데이트를 눌러 주세요.'
      }else if(result==='applying'){
        await new Promise<void>((resolve,reject)=>{
          const timer=setTimeout(reject,10000)
          const activated=()=>{
            if(target.state==='activated'){clearTimeout(timer);resolve()}
          }
          target.addEventListener('statechange',activated)
          activated()
        })
        location.reload()
      }else throw new Error()
    }else if(!registration?.active){
      observe(await navigator.serviceWorker.register(scope+'sw.js',{scope,updateViaCache:'none'}))
    }else if(!ready){
      if(await ask(registration.active,'repair')!=='ready')throw new Error()
    }else{
      await registration.update()
      if(!registration.installing&&!waiting())message='새 업데이트가 없습니다.'
    }
  }catch{message=failed}
  finally{pending=false;await refresh()}
}

export async function installGame(){
  const event=prompt
  prompt=undefined
  renderOffline()
  try{await event?.prompt()}catch{message='설치 창을 열 수 없습니다.';renderOffline()}
}

if(enabled){
  window.addEventListener('beforeinstallprompt',event=>{
    if(matchMedia('(display-mode: standalone)').matches)return
    event.preventDefault()
    prompt=event as InstallPrompt
    renderOffline()
  })
  window.addEventListener('appinstalled',()=>{prompt=undefined;renderOffline()})
  window.addEventListener('pageshow',openOffline)
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)void openOffline()
  })
  navigator.serviceWorker.addEventListener('controllerchange',openOffline)
}
