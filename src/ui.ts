import {available as unlocked,choices,lookFor,slots,slotName,tryOn,type Slot} from './wardrobe'
import {swatch} from './wardrobe-art'
import {normalName} from './normals'
import {contracts,ranks,rankCoins,nextRematch,type Rematch} from './rematches'
import {tiers,trials,stars,starGoals,trialOpen,trialBonus,tierCount,starCoins,type TrialRun} from './trials'
import {scenes,available,labels,type Film} from './cinematics'
import {gauntletRules,type GauntletRun} from './gauntlet'
import {conditions,objectives,letters,powers} from './chronicle'
import {acts,actStart,actIndex,isBoss,storyLength} from './story'
import {weaponLabel} from './weapons'
import {dashMoves,directionalMoves,swiftKick} from './direction'
import {heroes,heroIds,arts,type Hero,type ArtId} from './roster'
import {missions} from './missions'
import {icon} from './icons'
import {SEAL_BONUS,currentRound,gears,skills,products,rivals,stages,medals,medalMask,medalNames,masteryBonus,MASTERY_BONUS,heroWins,HERO_WIN_BONUS,type Profile} from './progress'


export type Screen='rematches'|'trials'|'roster'|'arts'|'missions'|'home'|'shop'|'gear'|'campaign'|'fight'
export const btn=(id:string,html:string,style='',label='')=>
  `<button data-go="${id}" class="${style}" ${label?'aria-label="'+label+'"':''}>${html}</button>`
const square=(id:string,symbol:string,label:string)=>btn(id,icon(symbol),'square',label)
const title=(en:string,ko:string)=>`<h2><small>${en}</small>${ko}</h2>`
const balance=(p:Profile)=>`<div class="balance"><span>${icon('coin')}${p.coins}</span><span>${icon('gem')}${p.crystals}</span></div>`
export function head(p:Profile,title:string,extra=''){
  return `<header>${square('home','back','홈으로')}<h1>${title}</h1>${extra}${balance(p)}</header>`
}
export function recommendedMission(p:Profile){
  return p.wins===0?missions.slice(0,3).find(m=>!p.completed.includes(m.id)):undefined
}
export function home(p:Profile,offline=''){
  const next=recommendedMission(p)
  const recommendation=next?btn('recommended',icon('practice')+'<span><small>첫걸음 · '+(missions.indexOf(next)+1)+'/3</small><b>'+next.name+' +'+next.coins+'코인</b></span>'+icon('arrow'),'recommendation'):
    p.cleared>=4||masteryBonus(p)>0?btn('mastery',icon('missions')+'<span><small>도전 기록</small><b>'+medals(p)+'/'+(storyLength*3)+' '+(masteryBonus(p)?' · 보상 받기':' · 다시 도전')+'</b></span>'+icon('arrow'),'recommendation'):''
  return `<header><button class="profile" data-go="roster"><img src="./ink.svg" alt=""><div><b>${heroes[p.hero].name}</b><em>${p.wins}승</em>
    <div>${acts.map((_,i)=>'<i class="'+(actStart(i+1)<=p.cleared?'done':'')+'"></i>').join('')}</div>
    </div><span>격투가${icon('arrow')}</span></button><div class="row">${balance(p)}${btn('arts',icon('tech')+'특수기','square options accent')}${square('guide','book','조작법')}${btn('settings',icon('settings')+'설정','square options')}</div></header>
    <h1 class="sr">INK RIVALS</h1>
    ${recommendation}
    <div class="side-modes">${offline}${btn('rematches','재대결','rematch-entry')}${btn('trials','★ 시련'+(trialBonus(p)?' !':''),'trial-entry')}
      ${btn('gauntlet',icon('fight')+'연승전','gauntlet-entry')}</div>
    <nav class="dock">
      ${btn('campaign',icon('fight')+'스토리 '+p.cleared+'/'+storyLength+icon('arrow'),'primary')}
      ${btn('missions',icon('missions')+'미션<small>'+p.completed.length+' / '+missions.length+'</small>','dojo-link')}
      ${btn('practice',icon('practice')+'연습')}${btn('gear',icon('gear')+'장비')}${btn('shop',icon('shop')+'상점')}
    </nav>`
}

export function journal(p:Profile,id:number){
  const n=actIndex(id),act=acts[n]
  const complete=p.cleared>=actStart(n+1)
  const hasSeal=p.seals.some(s=>actIndex(s)===n)
  const letter=n<3?'':complete&&hasSeal?letters[n-3]:'이 막을 끝내고 결전 목표를 하나 달성하면 편지가 열립니다.'
  return title('JOURNAL',act.name)+
    '<p>'+(complete?act.ending:'보스를 이기면 이 막의 결말을 다시 읽을 수 있습니다.')+'</p>'+
    (letter?'<p class="letter">'+letter+'</p>':'')+
    '<div class="buttons">'+btn('contents','목차')+btn('close','대결로 돌아가기','primary')+'</div>'
}

export function contents(p:Profile,id:number){
  return title('CHRONICLE','막 선택')+`
    <nav class="volume-grid">${acts.map((a,n)=>{
      const from=actStart(n),size=actStart(n+1)-from
      const cleared=Math.max(0,Math.min(size,p.cleared-from))
      return btn('act-'+n,a.name+'<span>'+(from>p.cleared?icon('lock'):cleared+'/'+size)+'</span>',actIndex(id)===n?'selected':'')
    }).join('')}</nav>
    <div class="buttons">${btn('journal',acts[actIndex(id)].short+' · 이야기')}${btn('campaign',p.cleared===storyLength?'마지막 대결':'이어 하기 · '+(p.cleared+1),'primary')}</div>`
}

export function gallery(p:Profile,id:number){
  const act=actIndex(id)
  return title('REPLAY',acts[act].name)+
    '<div class="reels">'+scenes.map(kind=>{
      const ready=available(p,act,kind)
      const hint=kind==='opening'?'막 시작':kind==='boss'?'보스 도달':'보스 격파'
      const caption=kind==='boss'?rivals[actStart(act+1)-1].name:kind==='ending'&&act===acts.length-1?'마지막 획':acts[act].short
      return '<button data-go="replay-'+kind+'" '+(ready?'':'disabled')+'>'+
        icon(ready?'play':'lock')+labels[kind]+'<small>'+(ready?caption:hint+' 후 공개')+'</small></button>'
    }).join('')+'</div><div class="buttons">'+btn('contents','다른 막 선택')+btn('close','돌아가기','primary')+'</div>'
}

export function cinema(film:Film){
  const {act,kind,script}=film
  const name=acts[act].name+' · '+labels[kind]
  return `<section id="cinema" role="dialog" aria-modal="true" aria-describedby="film-caption" aria-label="${name}${kind==='boss'?' · '+rivals[film.rival].name:''}" data-kind="${kind}" style="--light:${script.color}">
    <header><span>${name}</span>
      ${btn('film-pause',icon('pause'),'','일시 정지')}
      ${btn('film-skip','건너뛰기'+icon('skip'),'skip','건너뛰기')}
    </header>
    <p id="film-caption" aria-live="polite" aria-atomic="true"></p><i aria-hidden="true"></i>
  </section>`
}

export function campaign(p:Profile,id:number) {
  const r=rivals[id], first=p.cleared===id, unlocked=id<=p.cleared, act=actIndex(id)
  const from=actStart(act),round=currentRound(p,id),sheet=r.sheet,bout=sheet?.rounds[round]
  const title=first&&round?'이어 하기':unlocked&&!first&&sheet?'결전 재도전':'대결 시작'
  return head(p,'스토리',btn('contents',icon('book')+'목차 '+(act+1)+'/'+acts.length,'record-link')+btn('mastery',icon('missions')+'도전 '+medals(p)+'/'+(storyLength*3),'record-link')+btn('gallery',icon('play')+'영상','record-link film-link','영상 다시보기'))+`
  <article class="chapter story-chapter">

    <div class="stops">${rivals.slice(from,actStart(act+1)).map((_,j)=>{const n=from+j;return btn('chapter-'+n,
      (p.cleared<n?icon('lock'):p.cleared>n?icon('check'):'')+(isBoss(n)?'보스':String(n+1).padStart(2,'0')),(id===n?'selected':'')+(p.cleared<n?' locked':''),'챕터 '+(n+1))}).join('')}</div>
    <div class="intro"><small>${acts[act].name} · ${String(id+1).padStart(2,'0')} / ${r.chapter}</small>
    <h2>${r.name} <em>${bout?.label??r.style}</em></h2><p class="story-line">${sheet&&round===1?sheet.memoryLine:r.intro}</p><p class="story-tip">${bout?.hint??r.hint}</p><p class="round-rule">99초 · 남은 체력 비율 판정 · 동률 도전자 패</p>
    <div class="hero-win-row" aria-label="격투가별 정복">${heroIds.map((hero,i)=>'<span class="'+(p.heroWins[id]&(1<<i)?'earned':'')+'" title="'+heroes[hero].name+'">'+heroes[hero].name+'</span>').join('')}</div></div>
    ${sheet&&bout?`<aside class="impression"><b>${round+1} / 3판 · ${conditions[bout.rule]}</b>
      ${sheet.power?'<span>체력 절반 · '+powers[sheet.power]+'</span>':''}
      <span>${first&&p.losses?'재도전 체력 +'+30*p.losses+' · ':''}${p.seals.includes(id)?'인장 획득':'결전 목표 +'+SEAL_BONUS+'코인'} · ${objectives[sheet.goal]}</span></aside>`:''}
    <div class="row">${unlocked?btn('start',title+icon('arrow'),'primary'):'<button class="primary" disabled>이전 챕터 클리어</button>'}
      <div class="prize">${!unlocked?'잠김':first?sheet?'결전 첫 승리':'첫 승리':'재승리'} 보상<span>${icon('coin')}${id>=p.cleared?r.reward:40}${id>=p.cleared?icon('gem')+r.gems:''}</span></div>
    </div></article>`
}

export function mastery(p:Profile){
  const bonus=masteryBonus(p)
  return title('MASTERY','도전 기록')+`
  <p class="medal-caption">챕터 재도전 · 각 조건 첫 달성 +${MASTERY_BONUS} 코인 (총 ${medals(p)}/${storyLength*3})</p>
  <p class="hero-win-caption">인장 ${p.seals.length}/${rivals.filter(r=>r.sheet).length} · 격투가별 정복 ${heroWins(p)}/${storyLength*heroIds.length} · 다른 격투가 첫 정복 +${HERO_WIN_BONUS} 코인</p>
  <div class="medal-grid story-medals">${rivals.map((r,i)=>{
    const m=p.mastery[i],mask=medalMask(m)
    const metrics=[m.ticks===null?'—':(m.ticks/60).toFixed(1)+'초',m.hp?m.hp+'%':'—',m.combo?m.combo+'타':'—']
    return '<section><b>'+(p.seals.includes(i)?'◆ ':'')+r.name+'</b>'+medalNames.map((label,n)=>'<span class="'+(mask&(1<<n)?'earned':'')+'" aria-label="'+label+' '+metrics[n]+' '+(mask&(1<<n)?'달성':'미달성')+'">'+
      ((mask&(1<<n)?icon('check'):'')+label.split(' ')[0]+' '+metrics[n])+'</span>').join('')+
      btn('mastery-'+i,p.cleared>=i?'도전':'잠김','medal-replay')+'</section>'
  }).join('')}</div>
  <p class="medal-goals">${medalNames.join(' · ')}</p>
  <div class="buttons">${bonus?btn('claim-mastery','보상 받기 +'+bonus+' 코인','primary'):'<button data-go="claim-mastery" class="primary" disabled>수령할 보상 없음</button>'}</div>`
}
export type InventoryTab='gear'|'skills'|'skins'
function inventoryTabs(tab:InventoryTab){
  return `<div class="tabs">${btn('gear','장비',tab==='gear'?'selected':'')}${btn('skills','패시브',tab==='skills'?'selected':'')}${btn('skins','외형',tab==='skins'?'selected':'')}${btn('arts','특수기','accent')}</div>`
}

export function dressingRoom(root:HTMLElement,p:Profile,slot:Slot,preview:string){
  const hero=p.hero,look=lookFor(p,hero),list=choices(hero,slot)
  const current=list.find(x=>x.value===look[slot])!
  const item=list.find(x=>x.id===preview)??current
  const price=(x:typeof item)=>icon(x.gems?'gem':'coin')+x.cost
  const owned=unlocked(p,item),on=item===current
  const gated=item.clears>p.cleared
  const short=!owned&&p[item.gems?'crystals':'coins']<item.cost
  const action=on?'장착 중':gated?'스토리 '+item.clears+'곳 클리어':owned?
    (item.id==='default'?'해제':'장착'):price(item)+(short?' 부족':' 해금 후 장착')
  root.innerHTML=head(p,'외형',inventoryTabs('skins'))+`
    <div class="fit-caption"><b>${on?'장착 중':'미리보기'} · ${item.name}</b></div>
    <div class="fit-hero">
      ${btn('fit-prev',icon('left'),'','이전 격투가 선택')}
      <div><b>${heroes[hero].name}</b><small>능력치 변화 없음</small></div>
      ${btn('fit-next',icon('right'),'','다음 격투가 선택')}
    </div>
    <article class="closet">
      <div class="fit-slots">${slots.map(key=>btn('filter-'+key,slotName(hero,key),key===slot?'active':'')).join('')}</div>
      <div class="fit-grid" data-slot="${slot}">${list.map(x=>{
        const toggle=x===current?'장착 중':x.clears>p.cleared?icon('lock')+x.clears+'곳':
          unlocked(p,x)?(x.id==='default'?'해제':x.cost?'보유':x.clears?'달성':'무료'):price(x)
        return `<button data-go="try-${x.id}" aria-pressed="${x===item}" class="${x===current?'equipped':''}">
          <canvas width="128" height="128" aria-hidden="true"></canvas>
          <span>${x.name}<small>${toggle}</small></span></button>`
      }).join('')}</div>
      <div class="fit-actions">
        ${btn('fit-reset','외형 초기화','','현재 격투가의 외형만 기본값으로')}
        <button data-go="wear-${item.id}" class="primary" ${on||gated||short?'disabled':''}>${action}</button>
      </div>
    </article>`
  root.querySelectorAll<HTMLCanvasElement>('.fit-grid canvas').forEach((canvas,i)=>
    swatch(canvas.getContext('2d')!,hero,slot,list[i]))
  return tryOn(look,slot,item)
}

export function loadout(p:Profile,tab:Exclude<InventoryTab,'skins'>){
  const [items,owned,on] = tab==='skills'?[skills,p.ownedSkills,p.skill]:[gears,p.ownedGear,p.gear]
  return head(p,'장비')+`
  <article class="inventory">
    ${inventoryTabs(tab)}
    <div class="items" style="grid-template-rows:repeat(${Object.keys(items).length},1fr)">${Object.entries(items).map(([key,item])=>{
      return btn('equip-'+key,icon(tab==='gear'?'gear':'special')+
        '<div>'+item.name+'<small>'+item.effect+'</small></div>'+
        '<span>'+(on===key?icon('check')+'장착 중':(owned as string[]).includes(key)?'장착':icon('coin')+item.cost)+'</span>',on===key?'equipped':'')
    }).join('')}</div>
    <p>미보유 항목은 선택하면 해금과 동시에 장착됩니다.</p>
  </article>`
}

export function shop(p:Profile){
  return head(p,'상점')+`
  <article class="shop"><div class="disclaimer"><b>모의 구매 / 실제 결제 없음</b> 상품별 1회</div>
    <div class="offers">${products.map((v,i)=>{
      const done=p.receipts.some(r=>r.sku===v.sku)
      return `<section>${icon(v.icon)}<div><h3>${v.name}</h3><p>${v.contents}</p></div>
        ${btn('buy-'+i,done?icon('check')+'지급 완료':'모의 구매',done?'owned':'primary')}</section>`
    }).join('')}</div>
    <p>캠페인 첫 승리 보상으로도 결정 50개를 모을 수 있습니다. ${btn('skins','외형 보기 '+icon('arrow'),'link')}</p>
  </article>`
}

export function purchase(index:number){
  const v=products[index]
  return `<b class="warning">모의 구매 / 실제 결제 없음</b>${title('SIMULATION',v.name)}
  <p>${v.contents}</p><code>${v.sku}</code>
  <div class="buttons">${btn('cancel','취소')}${btn('failure','실패 테스트')}${btn('success','성공 테스트','primary')}</div>`
}

type Controls=Profile['controls']
const modes={dpad:'방향 패드',joystick:'조이스틱'}
export function settings(p:Profile,temporary:boolean){
  const option=(mode:Controls)=>`<button data-go="${mode}" aria-pressed="${p.controls===mode}">
    ${icon(mode)}${modes[mode]}${p.controls===mode?icon('check'):''}</button>`
  const hint=p.controls==='joystick'?'가운데에서 밀어 이동 · 위로 밀어 점프':'화살표로 이동하고, 위를 눌러 점프하세요.'
  return title('OPTIONS','설정')+`
    <div class="choice-label"><h3>왼손 조작</h3><small>${temporary?'이번 세션에서만 적용':'자동 저장'}</small></div>
    <div class="control-choice" role="group" aria-label="왼손 조작">${option('dpad')}${option('joystick')}</div>
    <p role="status">${modes[p.controls]} 적용 중 · ${hint}</p>
    <div class="preferences">
      <div class="audio-setting">
        ${btn('sound',icon(p.sound?'sound':'mute')+'효과음 <b>'+(p.sound?'ON':'OFF')+'</b>')}
        <label class="audio-level"><span class="sr">효과음 음량</span><input type="range" min="0" max="100" step="5" value="${p.soundLevel}" data-volume="soundLevel" aria-label="효과음 음량"><output>${p.soundLevel}%</output></label>
      </div>
      <div class="audio-setting">
        ${btn('music',icon(p.music?'sound':'mute')+'BGM <b>'+(p.music?'ON':'OFF')+'</b>')}
        <label class="audio-level"><span class="sr">배경음악 음량</span><input type="range" min="0" max="100" step="5" value="${p.musicLevel}" data-volume="musicLevel" aria-label="배경음악 음량"><output>${p.musicLevel}%</output></label>
      </div>
      <div class="motion-settings">
        ${btn('reduced','화면 움직임 <b>'+(p.reduced?'꺼짐':'켜짐')+'</b>')}
        ${btn('cinematics','영상 자동 재생 <b>'+(p.cinematics?'켜짐':'꺼짐')+'</b>')}
      </div>
    </div>`
}

export function guide(paused:boolean,controls:Controls,pattern:string,fromPractice=false){
  const stick=controls==='joystick'
  return title('HOW TO PLAY','조작법')+`
    ${btn('direction-guide','방향 기술표','guide-tab')}
    <div class="manual">
      <section><h3>${modes[controls]} · 홈 설정에서 변경</h3>
        <p><b>← →</b>${stick?'같은 쪽 두 번 탭해 대시·회피':'두 번 눌러 대시·회피'}</p>
        <p><b>↑ ↓</b>${stick?'점프 · 앉기 · ↗로 전진 점프':'점프 · 앉아 잽 피하기 · 대각선 이동'}</p>
        <p><b>약 × 3</b>기본 연타 · 약 → 강은 고유기</p>
        <p><b>잡기</b>잡히면 바로 풀기 · 바위는 약 2~3타 뒤 잡기</p>
        <p><b>가드</b>직전에 눌러 반격 · ↓로 하단 방어</p>
        <p><b>대시 중</b>약 또는 강으로 한 번 공격 · 회피 종료</p>
        <p><b>벽 돌파</b>벽에 몰아 강공격 · 한 판에 한 번</p>
      </section>
      <section><h3>자세별 기술</h3>
        <p><b>↓ + 약</b>쓸기 → 약 → 약 또는 강</p>
        <p><b>↓ + 강</b>적중 후 ↑+기술 고공 / ↑+약 일반</p>
        <p><b>공중</b>약 → 약 → 강 · 내려찍기</p>
        <p><b>기술</b>A 슬롯 · ↓ + 기술은 B 슬롯</p>
        <p><b>고공</b>↑기술 → 약 → 강(찍기) / 기술(벽)</p>
        <p><b>기 충전</b>멈춰서 기 버튼 길게 누르기</p>
        <p><b>필살</b>완충 뒤 다시 탭 · 고공 초필살</p>
      </section>
    </div><div class="buttons">${fromPractice?btn('practice-config','연습 설정으로 돌아가기','primary'):paused?btn('pause','돌아가기'):btn('drills','연습장 · '+pattern)+btn('missions','콤보 미션')+btn('practice-go','연습 시작'+icon('arrow'),'primary')}</div>`
}

export function directionGuide(hero:Hero='ink'){
  const swift=hero==='swift',staff=hero==='staff'
  const cell=(id:keyof typeof directionalMoves,detail:string)=>'<b>'+(swiftKick(hero,id)?.name??normalName(hero,id)??weaponLabel(hero,id)??directionalMoves[id].name)+'</b><small>'+detail+'</small>'
  return title('MOVE LIST','방향 기술표')+`
    ${btn('guide-basic','기본 조작','guide-tab')}
    <p class="direction-lead">앞은 상대 쪽 · 같은 방향 두 번 → 약 또는 강 한 번 · 앞대시 ${weaponLabel(hero,'dashDrive')??dashMoves.dashDrive} / 백대시 ${weaponLabel(hero,'dashCheck')??dashMoves.dashCheck}</p>
    <div class="direction-table" role="table" aria-label="방향 기술표">
      <div role="row" class="head"><span>방향</span><span>약</span><span>강</span><span>잡기</span></div>
      <div role="row"><b>중립</b><span>${normalName(hero,'jab')} 연타</span><span>${normalName(hero,'heavy')}</span><span>고유 잡기</span></div>
      <div role="row"><b>앞</b><span>${cell('advancePalm',hero==='seal'?'전진 부적':'파고들기')}</span><span>${cell('advanceKick',staff?'전진 중단 찍기':swift?'늦은 중단 찍기':'서서 방어')}</span><span>${cell('pushThrow','거리 벌리기')}</span></div>
      <div role="row"><b>뒤</b><span>${cell('retreatHook','후퇴 후 반격')}</span><span>${cell('retreatKick',staff?'빠른 상단 견제':swift?'후퇴 후 하단':'서서·앉아 방어')}</span><span>${cell('reverseThrow','위치 교대')}</span></div>
      <div role="row"><b>↓</b><span>${normalName(hero,'sweep')??'쓸기'}</span><span>${normalName(hero,'uppercut')??weaponLabel(hero,'uppercut')??'어퍼컷'}</span><span>${cell('tripThrow','긴 다운')}</span></div>
      <div role="row"><b>↑</b><span>${normalName(hero,'airKick')??weaponLabel(hero,'airKick')??'공중 타격'}</span><span>${normalName(hero,'dive')??'급강하'}</span><span>바위만 공중잡기<small>그 외 사용 불가</small></span></div>
    </div>
    <p class="direction-foot">${hero==='seal'?'기 0 · 약은 앉아 피하고 강은 서서 가드 · 앞+기술 꽃인 / 뒤+기술 물인(하단) · 공통 1.4초':staff?'벼락봉은 서서 막거나 봉을 들 때 끊으세요. 턱찌르기는 앉아서 피한 뒤 반격하세요.':swift?'제비돌기는 서서 막고, 달쓸기는 앉아 막거나 점프로 피하세요. 두 기술 모두 빗나가면 빈틈이 큽니다.':'바위 전용 · 약 2~3타 또는 약 → 강 적중 시 잡기 · ↓강으로 띄운 뒤 잡기 · 잡히면 바로 잡기로 풀기'}</p>`
}

export function practiceSetup(p:Profile,pattern:string,stage:string,fromPause=false) {
  const toggle=(key:'infiniteHealth'|'stationary',label:string,detail:string)=>
    `<button data-go="training-${key}" aria-pressed="${p.training[key]}" class="training-toggle">
      <span><b>${label}</b><small>${detail}</small></span><strong>${p.training[key]?'ON':'OFF'}</strong></button>`
  return title('TRAINING','자유 연습')+`
    <p class="practice-loadout">기술 A · ${p.arts[0]?arts[p.arts[0]].name:'미장착'}　↓ + 기술 B · ${p.arts[1]?arts[p.arts[1]].name:'미장착'}</p>
    <div class="training-options" role="group" aria-label="연습 상대 설정">
      ${toggle('infiniteHealth','상대 체력 무한','KO 없이 기술을 반복 연습')}
      ${toggle('stationary','상대 행동 정지','이동·가드·공격 없음, 피격 반응 유지')}
    </div>
    <p class="training-summary">${p.training.stationary?'정지 모드에서는 대련 패턴보다 정지가 우선합니다.':'상대 패턴 · '+pattern} · 전장 ${stage} · 미션·실전에는 적용되지 않음</p>
    <div class="buttons practice-buttons">${fromPause?'':btn('handbook','콤보 수첩')}${btn('drills','전장·상대')}${btn('guide','조작법')}${btn('missions','콤보 미션')}${btn('practice-go',(fromPause?'설정 적용·재시작':'연습 시작')+icon('arrow'),'primary')}</div>`
}

export function pause(inMission:boolean,loadout:[ArtId|null,ArtId|null],training=false,gauntlet=false,trial?:TrialRun,rematch?:Rematch) {
  return title('PAUSED','일시 정지')+`
    <p>기술 A · ${loadout[0]?arts[loadout[0]].name:'비움'}　 ↓ + 기술 B · ${loadout[1]?arts[loadout[1]].name:'비움'}</p>
    ${rematch?'<p>'+rematch.spec.goal+' '+rematch.count+'/'+rematch.spec.target+' · 목표 달성 후 체력 50% 이상으로 KO하면 금메달</p><p>'+rematch.spec.hint+'</p>':''}
    ${trial?'<p>'+trial.spec.goal+'</p><p>'+trial.spec.hint+'</p>':''}
    <div class="buttons">${btn(rematch?'rematches':trial?'trials':gauntlet?'gauntlet-exit':inMission?'missions':'home',rematch?'대진표':trial?'시련 목록':gauntlet?'연승 포기':inMission?'미션 목록':icon('home')+'홈')}${btn('guide','조작법')}${training?btn('practice-config','연습 설정'):''}${gauntlet?'':btn('retry','재시작')}${btn('resume','계속','primary')}</div>`
}

export function gauntletMenu(p:Profile){
 return title('GAUNTLET','연승전')+`
 <p>현재 격투가 · ${heroes[p.hero].name} / 장비와 기술은 대진 시작 시 고정됩니다.</p>
 <p>매 대진 무작위 상대 · 체력과 기는 다음 경기로 이어집니다. 스토리 진행과 별도이며 기록 갱신만 보상을 받습니다.</p>
 <div class="gauntlet-options">${Object.entries(gauntletRules).map(([key,rule])=>{
   const mode=key as keyof typeof gauntletRules
   const locked=mode==='marathon'&&p.cleared<4
   return '<section><b>'+rule.name+'</b><p>'+rule.description+'</p><small>최고 '+p.gauntlet[mode][p.hero]+'/'+rule.rounds+' · 기록 1승 갱신 +'+rule.bonus+'코인</small>'+
    (locked?'<button disabled>1막 클리어 필요</button>':btn('gauntlet-'+mode,'도전 시작','primary'))+'</section>'
 }).join('')}</div>
 <p class="gauntlet-note">포기해도 이미 달성한 최고 기록은 유지됩니다. 새 대진은 무료입니다.</p>`
}
export function gauntletResult(g:GauntletRun,won:boolean,maxHp:number){
 const next=!g.finished
 return `<div class="result gauntlet-verdict"><small>GAUNTLET · ${gauntletRules[g.mode].name}</small>
 <strong class="${won?'win':''}">${g.finished&&won?'ALL CLEAR':won?'VICTORY':'DEFEAT'}</strong>
 <h3>연승 ${g.wins} / ${g.rounds} · 갱신 보상 +${g.reward}코인</h3>
 ${next?'<p>다음 상대 · '+rivals[g.rival].name+' / 회복 후 체력 '+g.hp+' / '+maxHp+' · 기 '+g.meter+'</p>':'<p>최고 기록을 자동 저장했습니다. 다른 대진과 격투가로 도전하세요.</p>'}
 <div class="buttons">${btn('gauntlet-exit',next?'연승 종료':'홈')}${next?btn('gauntlet-next','다음 경기'+icon('arrow'),'primary'):''}</div></div>`
}

export function intermission(id:number,round:number,temporary:boolean){
  const sheet=rivals[id].sheet!,next=sheet.rounds[round+1]
  return `<div class="result"><small>${rivals[id].name} · ${round+1} / 3판 승리 · ${temporary?'임시 진행':'저장 완료'}</small>
    <strong class="win">VICTORY</strong><h3>${next.label} · ${conditions[next.rule]}</h3>
    <p>${round?'선택 목표 · '+objectives[sheet.goal]+' 후 승리하면 인장과 '+SEAL_BONUS+'코인을 받습니다.':sheet.memoryLine}</p>
    <p class="story-ending">${next.hint}</p><div class="buttons">${btn('home','홈')}${btn('campaign','대결 정보')}${btn('start',(round+2)+'판 시작'+icon('arrow'),'primary')}</div></div>`
}
export function result(id:number,practice:boolean,won:boolean,best:number,loot:{coins:number,crystals:number,first:boolean},decision=false,bonus=0,heroBonus=0,round=0,seal=0){
  const clear=loot.first&&id===storyLength-1
  const next=won&&id<storyLength-1&&!practice
  return `<div class="result">
    <small>${practice?'PRACTICE':clear?'ALL CLEAR':'CHAPTER '+String(id+1).padStart(2,'0')+(rivals[id].sheet?' · '+(round+1)+'/3':'')} &nbsp; / &nbsp; VS ${rivals[id].name}</small>
    <strong class="${won?'win':''}">${won?'VICTORY':'DEFEAT'}</strong>
    <h3>${practice?'연습 완료':decision?won?'시간 종료 · 판정승':'시간 종료 · 판정패':clear?'모든 챕터 정복!':won?'승리':'패배'} &nbsp;·&nbsp; 최고 ${best}연타</h3>
    ${loot.coins?`<p class="loot">${loot.first?'첫 승리':'재승리'} 보상 ${icon('coin')} +${loot.coins} ${loot.crystals?icon('gem')+' +'+loot.crystals:''}</p>`:
    '<p>'+(practice?'연습에서는 보상이 지급되지 않습니다.':rivals[id].sheet?.rounds[round].hint??rivals[id].hint)+'</p>'}
    ${won&&!practice&&loot.first&&rivals[id].finale?'<p class="story-ending">'+rivals[id].finale+'</p>':''}
    ${seal?'<p class="result-medal">결전 인장 획득 +'+seal+' 코인</p>':''}
    ${heroBonus?'<p class="result-medal">새 격투가 첫 정복 +'+heroBonus+' 코인</p>':''}
    ${bonus&&!practice?'<p class="result-medal">홈 또는 캠페인 도전 기록 · 수령 가능 +'+bonus+' 코인</p>':''}
    <div class="buttons">${btn('home',icon('home')+'홈')}${btn('gear','장비')}${btn('retry',icon('retry')+'재경기',next?'':'primary')}${next?btn('next','다음 챕터'+icon('arrow'),'primary'):''}</div>
  </div>`
}

export function battle(id:number,practice:boolean,controls:Controls,hero:Hero,timed=false) {
  const bars=(side:string,name:string)=>`
    <div class="stats ${side}">
      <div class="names"><b>${name}</b><em></em></div>
      <div class="hp" role="meter" aria-label="${name} 체력" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <div class="meters"><div class="power" role="meter" aria-label="${name} 기" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="pressure"><i></i></div></div>
    </div>`
  const pad=(id:string,label:string,short='')=>`<button class="pad ${id}" data-action="${id}" aria-label="${label}">${icon(id)}${short?'<span>'+short+'</span>':''}</button>`
  return `
    <div class="hud">${bars('player',heroes[hero].name)}<div class="fight-center">${square('pause','pause','일시 정지')}${timed?'<div id="round-time" role="timer" aria-label="남은 경기 시간">99</div>':''}<div id="facing-hint" aria-label="현재 앞 방향">앞 →</div></div>${bars('enemy',rivals[id].name)}</div>
    <div id="callout"></div><div id="chain"></div><div id="notice"></div><div id="route"></div>
    <div id="sky-hud" hidden aria-label="고공 연계 안내">
      <div class="sky-title"><b id="sky-stage"></b><span id="sky-alt" title="일반 점프 정점 대비 높이"></span></div>
      <div class="sky-gauge" aria-hidden="true"><i></i></div><small id="sky-next"></small>
    </div>
    ${practice?'<div id="coach"></div>':''}
    ${controls==='joystick'?`<div class="move joystick" role="group" aria-label="가상 조이스틱" data-direction="neutral">
      <div class="compass" aria-hidden="true">${['up','right','down','left'].map(dir=>icon(dir)).join('')}</div>
      <div class="knob" aria-hidden="true"></div></div>`:
    `<div class="move" role="group" aria-label="방향패드">${pad('up','점프')}${pad('down','앉기')}${pad('left','왼쪽')}${pad('right','오른쪽')}</div>`}
    <div class="actions">${pad('light','약공격','약')}${pad('heavy','강공격','강')}${pad('guard','가드','가드')}${pad('special','필살기','필살')}${pad('grab','잡기와 풀기','잡기')}${pad('tech','장착 기술','기술')}</div>`
}
export const closeButton=square('close','close','닫기')

function trialStars(p:Profile,i:number){
  const n=stars(p.trials[i],i)
  return `<span class="trial-stars" aria-label="별 ${n}개">${'★'.repeat(n)}<i>${'★'.repeat(3-n)}</i></span>`
}
const trialTime=(ticks:number)=>(ticks/60).toFixed(2)+'초'
function trialBest(p:Profile,i:number){
  const r=p.trials[i]
  return r.ticks?'최단 '+trialTime(r.ticks)+' · 최고 체력 '+r.hp:'아직 기록이 없습니다'
}
function trialAwards(p:Profile,i:number){
  const earned=starGoals(p.trials[i],i)
  return ['성공',trials[i].fast+'초 이내','무피격'].map((goal,k)=>
    '<span class="'+(earned[k]?'earned':'')+'">'+(earned[k]?'✓ ':'★ ')+goal+'</span>').join('　')
}
function trialClaim(p:Profile){
  const coins=trialBonus(p)
  return coins?btn('trial-claim',icon('coin')+'+'+coins+' 받기','claim-stars'):''
}
export function trialBoard(p:Profile,i:number){
  const t=trials[i],tier=Math.floor(i/4),from=tier*4,r=rivals[t.rival],open=trialOpen(p,i)
  const tabs=tiers.map((name,n)=>btn('tier-'+n,(!trialOpen(p,n*4)?icon('lock'):'')+
    name+' '+tierCount(p,n)+'/4',n===tier?'selected':'')).join('')
  return head(p,'시련','<nav class="tabs">'+tabs+'</nav>')+`
    <article class="trial-board">
      <nav>${trials.slice(from,from+4).map((spec,j)=>btn('trial-'+(from+j),
        '<small>'+String(from+j+1).padStart(2,'0')+'</small>'+spec.name+trialStars(p,from+j),
        from+j===i?'selected':'')).join('')}</nav>
      <section>
        <b>${heroes[t.hero].name} VS ${r.name}　·　${stages[r.stage]}　·　${t.seconds}초</b>
        <h2>${t.goal}</h2>
        <p>${t.hint}</p>
        <p class="trial-record">${trialBest(p,i)}</p>
        <p class="trial-awards">${trialAwards(p,i)}　·　별당 ${starCoins}코인</p>
      </section>
      <aside>★ ${p.trials.reduce((sum,r,k)=>sum+stars(r,k),0)} / ${trials.length*3}${trialClaim(p)}</aside>
      <div class="row">${open?btn('trial-go',(p.trials[i].ticks?'기록 도전':'시련 시작')+icon('arrow'),'primary'):
        '<button disabled>'+icon('lock')+tiers[tier-1]+' 시련 2개 성공 시 개방</button>'}
        <span>지정 격투가 · 기본 기술 · 장비 없음<br>${tier===2?'목표를 달성하면 즉시 성공':'시련 2개 성공 시 다음 단계 개방'}</span>
      </div>
    </article>`
}
export function trialResult(p:Profile,run:TrialRun,improved:boolean,temporary:boolean){
  const i=run.index,t=run.spec,m=run.match
  return `<div class="trial-result"><small>TRIAL ${i+1} · ${t.name} / VS ${rivals[t.rival].name}${temporary?' · 임시 진행':''}</small>
    <strong class="${run.won?'win':''}">${run.won?'CLEAR':'FAILED'}</strong>
    <h3>${run.won?'✓ '+t.goal:run.failure}</h3>
    <p>${run.won?trialTime(m.tick)+' · 남은 체력 '+m.player.hp+(improved?'　신기록!':''):t.goal}</p>
    <p>${run.won?trialBest(p,i)+'　·　'+trialAwards(p,i):t.hint}</p>
    <div class="buttons">${btn('home',icon('home')+'홈')}${btn('trials','시련 목록')}${btn('retry',icon('retry')+'재도전',trialBonus(p)?'':'primary')}${trialClaim(p)}</div>
  </div>`
}

function medalTag(rank:number){
  return `<span class="grade grade-${rank}" aria-label="${ranks[rank]}">${rank?ranks[rank]:'–'}</span>`
}
export function rematchBoard(p:Profile,index:number,hero:Hero){
  const spec=contracts[index],row=p.rematches[index],slot=heroIds.indexOf(hero)
  const gold=p.rematches.flat().filter(n=>n===3).length
  const left=(3-Math.max(...row))*rankCoins
  const progress=`<span class="gold-count">금메달 ${gold} / ${contracts.length*heroIds.length}</span><span class="loan-kit">99초 · 기본 기술 · 장비 없음</span>`
  return head(p,'라이벌 재대결',progress)+`
    <article class="rematch-board">
      <nav aria-label="라이벌 선택">${contracts.map((c,i)=>btn('rival-'+i,
        `<b>${rivals[c.rival].name} ${medalTag(p.rematches[i][slot])}</b><small>${c.title}</small>`,i===index?'selected':'')).join('')}</nav>
      <section>
        <b>${heroes[hero].name} VS ${rivals[spec.rival].name}　·　후반 주의 · ${spec.rematch.shift}</b>
        <h2>${spec.goal} ${spec.target}${spec.rule==='mix'?'종 적중':spec.rule==='chase'||spec.rule==='retreat'?'회 적중':'회'}</h2>
        <p>${spec.hint}</p>
        <p class="grades">동 · 승리　 은 · 목표 달성 후 승리　 금 · 은 + 체력 50% 이상 KO</p>
        <div class="row">${btn('rematch-go','무료 대결'+icon('arrow'),'primary')}
          <span>상대별 첫 메달마다 +${rankCoins}코인<br>${left?'남은 보상 '+left+'코인':'보상 모두 획득'}</span>
        </div>
      </section>
      <nav aria-label="무료 격투가 선택">${heroIds.map((h,i)=>btn('loan-'+h,
        `<b>${heroes[h].name} ${medalTag(row[i])}</b><small>${heroes[h].role}</small>`,h===hero?'selected':'')).join('')}</nav>
    </article>`
}
export function rematchResult(p:Profile,run:Rematch,bonus:number,temporary:boolean){
  const {spec,hero,rank,match}=run
  const next=nextRematch(p,hero,run.index)
  const suggest=next&&(next.index!==run.index||next.hero!==hero)
  const record=p.rematches[run.index][heroIds.indexOf(hero)]
  const advice=rank<2?spec.hint:rank===2?'목표를 달성하고 체력 50% 이상으로 KO하면 금메달을 받습니다.':
    !next?'모든 조합에서 금메달을 받았습니다!':'대진표에서 다른 격투가로도 도전해 보세요.'
  return `<div class="rematch-result"><small>REMATCH · ${heroes[hero].name} VS ${rivals[spec.rival].name}${temporary?' · 임시 진행':''}</small>
    <strong class="${rank?'win':''}">${['DEFEAT','BRONZE','SILVER','GOLD'][rank]}</strong>
    <h3>${match.decision?'판정':'KO'}${rank?'승 · '+ranks[rank]+'메달':'패'}　·　${record?'최고 '+ranks[record]+'메달':'기록 없음'}${bonus?'　+'+bonus+'코인':''}</h3>
    <p>${spec.goal} ${run.count}/${spec.target}　·　남은 체력 ${Math.floor(match.player.hp*100/match.player.maxHp)}%</p>
    <p>${advice}</p>
    <div class="buttons">${btn('home',icon('home'),'','홈')}${btn('rematches','대진표')}${btn('retry','무료 재도전',rank<3?'primary':'')}
      ${suggest?btn('rematch-next','다음 · '+heroes[next.hero].name+' VS '+rivals[contracts[next.index].rival].name,rank===3?'primary':''):''}
    </div></div>`
}
