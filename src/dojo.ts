import {armed,weaponLabel} from './weapons'
import {btn,head} from './ui'
import {icon} from './icons'
import {heroes,heroIds,normalStyle,styleGuide,arts,artIds,artRoute,type Hero,type ArtId,type RouteMove} from './roster'
import {missions,type Mission,type MissionRun} from './missions'
import {handbook,shotLessons,superLessons,superGuide,type Recipe,type ComboCoach} from './handbook'
import {rivals,type Profile} from './progress'
import type {MatchOptions} from './types'

export const drills={free:'자유 대련',idle:'정지',sky:'고공 연계',guard:'서서 가드',lowGuard:'앉아 가드',grab:'잡기',strike:'타격',jump:'점프',power:'기 충전',wall:'벽 돌파',seal:'부적 대련'}
export type Pattern=NonNullable<MatchOptions['drill']>|'free'
export function opponents(pattern:Pattern,stage:number){
  return `<h2><small>SPARRING</small>연습장</h2>
    <p>전장을 먼저 고른 뒤 연습할 항목을 누르세요.</p>
    <div class="opponents arenas">${['도장','도시','성채'].map((name,i)=>
      btn('arena-'+i,(i===stage?icon('check'):'')+name,i===stage?'active':'')).join('')}</div>
    <div class="opponents drills-list">${Object.entries(drills).map(([key,name])=>
      btn('drill-'+key,(pattern===key?icon('check'):'')+name,pattern===key?'active':'')).join('')}</div>
    <p>바위 공중잡기는 ‘점프’, 단비의 꽃인을 피하고 반격하려면 ‘부적 대련’을 고르세요.</p>`
}

const price=(cost:number,gems=false)=>icon(gems?'gem':'coin')+cost
const num=(n:number)=>String(n).padStart(2,'0')
const medal=(id:Hero)=>heroes[id].name
const artName=(id:ArtId|null)=>id?arts[id].name:'비움'
const paid=(p:Profile,m:Mission)=>p.completed.includes(m.id)
function bounty(m:Mission){
  return `<div class="bounty">${m.coins?price(m.coins):''}${m.crystals?price(m.crystals,true):''}${m.unlock?icon('roster')+medal(m.unlock):''}</div>`
}
export function roster(p:Profile,focus:Hero){
  const h=heroes[focus], owns=p.ownedHeroes.includes(focus), current=p.hero===focus
  const earn=missions.find(m=>m.unlock===focus)
  const detail=focus==='ink'?'긴 돌진':focus==='swift'?'첫 타 적중 시 3연타':focus==='titan'?'중단 내려찍기':focus==='reed'?'원거리 직선 관통':focus==='kite'?'높이 뛰어 중단 급강하':focus==='crane'?'하단 → 중단 2연각':focus==='lock'?'가드 무시 · 잡기 풀기 가능':focus==='staff'?'장거리 찌르기 → 내리치기':focus==='blade'?'중단 베기 → 교차 베기':focus==='seal'?'꽃잎 폭발':''
  return head(p,'격투가')+`<article class="lineup lab" style="--hue:${h.color}">
    <nav class="portraits">${heroIds.map(id=>btn('see-'+id,(id===p.hero?icon('check'):p.ownedHeroes.includes(id)?'':icon('lock'))+heroes[id].name,focus===id?'active':'')).join('')}</nav>
    <div class="hero-info">
      <div class="hero-name"><h2>${h.name}</h2><strong>${h.role}</strong></div>
      <div class="attributes"><span>체력 <b>${h.hp}</b></span><span>속도 <b>${Math.round(h.speed*100)}%</b></span><span>약 사거리 <b>${normalStyle(focus,'jab')?.reach??110+h.reach}</b></span></div>
      <p class="style-note">${focus==='seal'?'<b>앞+기술</b>꽃인 · 직선　<b>뒤+기술</b>물인 · 하단　(공통 1.4초)':'<b>약 3타</b>'+styleGuide[focus].combo}</p><p class="style-note"><b>강</b>${styleGuide[focus].heavy} · ${styleGuide[focus].tradeoff}</p><p><b>약 → 강</b>${h.unique}${focus==='swift'?' · 앞강 중단 / 뒤강 하단':focus==='staff'?' · 앞강 중단 / 뒤강 상단':''}</p><p class="style-note"><b>잡기</b>${h.throwName}<b>필살</b>${h.ultimate}${detail?' · '+detail:''}</p>
    </div>
    <div class="choices">${btn('handbook',icon('book')+'콤보·필살 수첩','learn')}
    ${!owns&&earn?btn('find-'+earn.id,'미션으로 해금'+icon('arrow')):''}
    ${current?btn('practice','연습하기'+icon('arrow'),'primary'):btn('select-hero',owns?'선택하기':price(h.cost)+' 구매 후 선택','primary')}
    ${current?btn('arts','특수기 장착'):''}</div>
    </article>`
}

function commands(recipe:Recipe,current=-1){
  return recipe.steps.map(([key],i)=>`<kbd class="${i===current?'next':i<current?'passed':''}">${key}</kbd>`).join('<i>›</i>')
}
export function comboBook(hero:Hero,records:ReadonlyMap<Recipe,number>,special=false,shots=false){
  const h=heroes[hero]
  const all=shots?shotLessons:Object.values(special?superLessons:handbook).flat()
  const done=all.filter(r=>records.get(r)===r.steps.length).length
  return `<div class="book-body" style="--hue:${h.color}">
    <header class="book-heading"><h2>${h.name} <span>${shots?'부적 수첩':special?'필살 수첩':'콤보 수첩'}</span><small>전체 ${done} / ${all.length}</small></h2>
      ${hero==='seal'?btn('book-shots',shots?'콤보 연습':'부적 연습','book-switch'):''}
      ${btn('book-switch',special?'콤보 연습':'필살기 연습',special?'primary':'book-switch',special?'콤보 수첩 보기':'필살 수첩 보기')}</header>
    ${shots?'<p class="super-intro">앞은 상대 쪽, 뒤는 반대쪽입니다. 점프나 대시로 피하거나 발사 전에 파고드세요.</p>':special?`<p class="super-intro"><strong>${h.ultimate}</strong> · ${superGuide(hero).idea} · 기본 피해 ${superGuide(hero).damage}<br><small>${superGuide(hero).counter}</small></p>`:'<p>앞은 상대 쪽, 뒤는 반대쪽입니다. +는 동시에 누르세요. 노란 테두리가 다음 입력을 알려 줍니다.</p>'}
    <div class="book-pages ${special||shots?'super-pages':''}">${(shots?shotLessons:special?superLessons[hero]:handbook[hero]).map((recipe,i)=>{
      const n=records.get(recipe)??0
      const status=n===recipe.steps.length?icon('check')+'성공':n?'최고 '+n+'/'+recipe.steps.length:recipe.guard?drills[recipe.guard]:'거리 '+recipe.gap
      return `<section>
        <h3>${recipe.name}<span>${status}</span></h3>
        <div class="commands">${commands(recipe)}</div>
        <p>${recipe.hint}</p>
        ${btn((shots?'shot-':special?'super-':'combo-')+i,'바로 연습'+icon('arrow'),'primary',recipe.name+' 바로 연습')}
      </section>`
    }).join('')}</div>
    <p>잠긴 격투가도 무료 · 장비와 특수기 없이 연습합니다. 새로고침하면 수첩 기록은 사라집니다.</p>
  </div>`
}
export function comboBar(slow:boolean,seal=false){
  return `<nav class="combo-bar" aria-label="콤보 연습">
    ${seal?btn('combo-mirror','반대편'):''}
    ${btn('combo-book',icon('book')+'수첩')}
    <button data-go="combo-speed" aria-label="절반 속도로 연습" aria-pressed="${slow}">${slow?'0.5':'1'}배속</button>
    ${btn('combo-retry',icon('retry')+'다시','primary','다시 연습')}
  </nav>`
}
export function comboProgress(c:ComboCoach){
  return `<span>${c.count}/${c.recipe.steps.length}</span>${commands(c.recipe,c.count)}`
}
export function comboPause(c:ComboCoach){
  return `<h2>${heroes[c.hero].name} · ${c.recipe.name}</h2>
    <div class="commands">${commands(c.recipe,c.count)}</div><p>${c.recipe.hint}</p>
    <div class="buttons">${btn('combo-book','콤보 수첩')}${btn('combo-retry','다시 연습')}${btn('resume','계속','primary')}</div>`
}

// Small ink marks share a frame, with distinct silhouettes for each move.
const marks:Record<ArtId,string>={
  rush:'M2 9h15M6 14h12M12 4l9 7-10 8',
  rise:'M5 21 15 4l4 9M15 4 4 9M13 20l4-6',
  quake:'M1 17h5l2-7 4 11 4-10 2 6h5M12 2v7',
  reel:'M20 6H9a6 6 0 0 0 0 12h11m-5-5-5 5 5 4',
  wheel:'M20 12a8 8 0 1 1-5-8L11 10 4 13m14-6 3 5-6 1',
  palm:'M4 7q8 5 0 10m5-13q13 8 0 16m6-18q14 10 0 20',
  counter:'M18 3Q-4 15 19 21L12 12l8-5',
  vault:'M2 19Q8-9 20 13M13 11l7 3 2-7M10 18l8 3',
  pierce:'M3 20 19 4l-4 10M19 4 8 8M3 13l5-1m4 9 1-5',
  slide:'M2 20h20M3 14h16l-5-6M4 8l5-4',
  flurry:'M3 18 9 4M9 20l6-16m0 16 6-14',
  meteor:'M17 3 4 16l3-9m-3 9 9-3m-4 7h10l-1-4 4-3'
}
function mark(id:ArtId){
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${arts[id].color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${marks[id]}"/></svg>`
}
const weaponHints:Partial<Record<ArtId,string>>={
  rush:'파고들며 무기로 공격합니다. 적중하면 약으로 이어 보세요.',
  palm:'무기 끝에서 파동을 내보내 상대를 멀리 밀어냅니다.',
  vault:'하단을 뛰어넘으며 무기로 내려칩니다.'
}
const weaponRecipes:Partial<Record<ArtId,[RouteMove,string]>>={
  wheel:['airTrio','점프 → 기술 · 무기 3연타'],
  vault:['airVault','점프 → 기술 → 강 · 공중 2연타 후 찍기'],
  meteor:['airMeteor','점프 → 기술 · 올려치기 후 급강하'],
  flurry:['flurryEnd','연타권 3타 적중 → 강'],
  slide:['slideEnd','미끄럼차기 적중 → 강 → ↑약']
}
export function arsenal(p:Profile,focus:ArtId){
  const skill=arts[focus], owns=p.ownedArts.includes(focus)
  const weapon=armed(p.hero)
  const hint=weapon?weaponHints[focus]??skill.hint:skill.hint
  const route=artRoute(focus)
  const adapted=weapon?weaponRecipes[focus]:undefined
  return head(p,'특수기')+`<article class="library lab">
    <nav class="moves-list">${artIds.map(id=>{
      const a=arts[id],slot=p.arts.indexOf(id)
      return btn('art-'+id,mark(id)+'<span>'+a.name+'<small>'+(slot!==-1?(slot?'B':'A')+' 장착':p.ownedArts.includes(id)?'보유':price(a.cost,a.gems))+'</small></span>',focus===id?'active':'')
    }).join('')}</nav>
    <div class="page" style="--hue:${skill.color}">
      <div class="art-title">${mark(focus)}<h2>${skill.name}</h2><small>재사용 ${skill.cooldown/60}초</small></div>
      <p>${weapon?heroes[p.hero].role+' · ':''}${hint}</p>
      ${route?'<p class="art-route"><b>'+(adapted?weaponLabel(p.hero,adapted[0]):route.name)+'</b> · '+(adapted?.[1]??route.recipe)+'</p>':''}
      <div class="slots">${p.arts.map((id,i)=>btn('slot-'+i,
       '<b>'+(i?'↓ + 기술 B':'기술 A')+'</b><span>'+artName(id)+'</span>'+(owns?(id===focus?'해제':'장착'):''),
       id===focus?'in-use':'')).join('')}</div>
      ${owns?(p.arts.includes(focus)?btn('practice','장착 완료 · 연습하기'+icon('arrow'),'primary'):'<p class="art-equip-hint">습득 완료 · 위 A/B 슬롯 중 하나를 눌러 장착하세요.</p>'):btn('buy-art',price(skill.cost,skill.gems)+' 확정 구매','primary')}
    </div></article>`
}

export const groups=[...new Set(missions.map(m=>m.group))]
export function prerequisite(p:Profile,m:Mission){
  if(!m.drill&&p.cleared<m.rival)return '챕터 '+m.rival+' 클리어 필요'
  if(m.hero&&m.hero!==p.hero)return heroes[m.hero].name+' 선택 필요'
  if(m.art&&!p.arts.includes(m.art))return arts[m.art].name+' 장착 필요'
  if(m.noGear&&p.gear!=='none')return '맨손 장착 필요'
  return ''
}
export function stepLabel(m:Mission,index:number,slots:Profile['arts']){
  if(m.art&&index===0&&slots.includes(m.art))return slots[1]===m.art?'↓기술 B':'기술 A'
  return m.steps[index]
}
export function board(p:Profile,focus:Mission){
  const section=missions.filter(m=>m.group===focus.group)
  const locked=prerequisite(p,focus)
  return head(p,'미션 도장')+`<article class="lesson lab">
    <nav class="chapters">${groups.map((g,i)=>btn('group-'+i,g,focus.group===g?'active':'')).join('')}</nav>
    <div class="course">
      <nav>${section.map(m=>btn('mission-'+m.id,
        '<small>'+num(missions.indexOf(m)+1)+'</small>'+m.name+
        (paid(p,m)?icon('check'):prerequisite(p,m)?icon('lock'):''),
        (m===focus?'active ':'')+(paid(p,m)?'complete':''))).join('')}</nav>
      <div class="page brief">
        <div class="lesson-head"><b>${focus.drill?'연습 · '+drills[focus.drill]:'실전 · '+rivals[focus.rival].name}</b><span>${p.completed.length} / ${missions.length} 완료</span></div>
        <h2>${focus.name}</h2>
        <div class="recipe">${focus.steps.map((_,i)=>stepLabel(focus,i,p.arts)).join(' → ')}</div>
        <p>${focus.hint}</p>
        <div class="prizes">${paid(p,focus)?'보상 수령 완료':'첫 성공'}${bounty(focus)}</div>
        ${btn('attempt',locked||(paid(p,focus)?'다시 연습':'미션 시작')+icon('arrow'),locked?'require':'primary')}
      </div>
    </div></article>`
}
export function verdict(run:MissionRun,m:Mission,granted:boolean,best:number){
  return `<div class="result">
    <small>MISSION ${num(missions.indexOf(m)+1)} · ${m.name}</small>
    <strong class="${run.done?'win':''}">${run.done?'SUCCESS':'RETRY'}</strong>
    <h3>${run.done?'미션 성공':'미션 실패'} · ${run.count} / ${m.steps.length} 단계 · 최고 ${best}연타</h3>
    ${granted?bounty(m):`<p>${run.done?'이미 첫 성공 보상을 받았습니다.':(run.feedback+' · '+m.hint)}</p>`}
    <div class="buttons">${btn('home','홈')}${btn('missions','미션 목록')}${btn('retry','재도전',run.done?'':'primary')}
    ${run.done?btn('advance-lesson','다음 미션'+icon('arrow'),'primary'):''}</div></div>`
}
