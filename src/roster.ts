// Combat and collection share the same identities and costs. Speed scales
// horizontal movement, reach is a signed adjustment in arena units.
export type Hero='ink'|'swift'|'titan'|'reed'|'kite'
export type ArtId='rush'|'rise'|'quake'|'reel'|'wheel'|'palm'|'counter'|'vault'|'pierce'|'slide'|'flurry'|'meteor'
type Style={
  name:string,role:string,speed:number,reach:number,hp:number,cost:number,color:string,
  unique:string,ultimate:string,throwName:string
}
export const heroes:Record<Hero,Style>={
  ink:{name:'묵영',role:'균형',speed:1,reach:0,hp:100,cost:0,color:'#47ffda',
    unique:'어깨 밀기 · 약으로 잇기',ultimate:'흑류 돌진',throwName:'업어치기'},
  swift:{name:'비연',role:'속공',speed:1.2,reach:-6,hp:91,cost:0,color:'#ff8ec9',
    unique:'쌍연각 · 연속 두 타',ultimate:'섬광 삼연권',throwName:'회전 던지기'},
  titan:{name:'석갑',role:'잡기',speed:.84,reach:2,hp:114,cost:120,color:'#ffad55',
    unique:'망치권 · 경직 저항',ultimate:'철벽 분쇄',throwName:'바닥 메치기'},
  reed:{name:'장우',role:'견제',speed:.95,reach:14,hp:94,cost:150,color:'#97d6ff',
    unique:'긴 앞차기 · 거리 벌리기',ultimate:'관통 일섬',throwName:'발걸이'},
  kite:{name:'하늘',role:'공중',speed:1.05,reach:-2,hp:96,cost:170,color:'#c4a2ff',
    unique:'무릎 띄우기 · 공중 추격',ultimate:'낙하 비상격',throwName:'공중 뒤집기'}
}

type Technique={name:string,cost:number,gems?:boolean,cooldown:number,color:string,hint:string}
export const arts:Record<ArtId,Technique>={
  rush:{name:'질풍권',cost:0,cooldown:180,color:'#6deade',hint:'빠르게 파고들며 주먹을 뻗습니다. 적중하면 약으로 이어 보세요.'},
  rise:{name:'승천권',cost:0,cooldown:240,color:'#caa0ff',hint:'가까운 상대를 띄웁니다. ↑와 약으로 따라가 공중전을 여세요.'},
  quake:{name:'지맥파',cost:80,cooldown:270,color:'#ffbb52',hint:'바닥을 내리쳐 중거리 하단을 노립니다. 점프하는 상대에게 주의하세요.'},
  reel:{name:'당김손',cost:100,cooldown:270,color:'#79deff',hint:'상대를 끌어당겨 간격을 줄입니다. 약이나 강으로 이어 가세요.'},
  wheel:{name:'회전각',cost:90,cooldown:210,color:'#cdf074',hint:'회전하며 전진해 앉은 상대를 위에서 후려칩니다.'},
  palm:{name:'파동장',cost:120,cooldown:300,color:'#83bfff',hint:'손바닥에서 장거리 파동을 내보내 상대를 밀어냅니다.'},
  counter:{name:'반월반격',cost:90,cooldown:240,color:'#ff9dd9',hint:'상대의 타격 직전에 자세를 잡아 받아칩니다. 잡기는 막지 못합니다.'},
  vault:{name:'도약각',cost:110,cooldown:210,color:'#8affcf',hint:'낮은 공격 위로 몸을 띄워 발을 뻗습니다. 하단을 읽고 쓰세요.'},
  pierce:{name:'철산격',cost:120,cooldown:300,color:'#ff8554',hint:'방어를 무너뜨리는 직선 강타입니다. 가드를 굳힌 상대에게 쓰세요.'},
  slide:{name:'미끄럼차기',cost:75,cooldown:180,color:'#ffce79',hint:'몸을 낮춰 상단을 흘리면서 발목을 노립니다.'},
  flurry:{name:'연타권',cost:15,gems:true,cooldown:300,color:'#ff8cb6',hint:'빠른 세 타로 몰아칩니다. 가까이 붙어 콤보에 섞으세요.'},
  meteor:{name:'낙성각',cost:20,gems:true,cooldown:330,color:'#bc9aff',hint:'지상에서 도약한 뒤 급강하합니다. 앉은 방어를 위에서 노리세요.'}
}
export const heroIds=Object.keys(heroes) as Hero[]
export const artIds=Object.keys(arts) as ArtId[]

export type RouteMove='airTrio'|'airVault'|'airMeteor'|'flurryEnd'|'slideEnd'
export const routes:Record<RouteMove,{art:ArtId,name:string,short:string,air:boolean,hits:number,recipe:string}>={
  airTrio:{art:'wheel',name:'삼연풍각',short:'삼연각',air:true,hits:3,recipe:'점프 → 기술 · 앞차기 → 뒤차기 → 내려차기'},
  airVault:{art:'vault',name:'비상쌍각',short:'쌍각',air:true,hits:2,recipe:'점프 → 기술 → 강 · 공중 쌍각 후 찍기'},
  airMeteor:{art:'meteor',name:'낙성쇄각',short:'쇄각',air:true,hits:2,recipe:'점프 → 기술 · 회전 무릎 → 급강하 양발'},
  flurryEnd:{art:'flurry',name:'쇄연장',short:'쇄연장',air:false,hits:1,recipe:'연타권 3타 적중 → 강 · 팔꿈치 장타'},
  slideEnd:{art:'slide',name:'용솟음각',short:'용솟음',air:false,hits:1,recipe:'미끄럼차기 적중 → 강 → ↑약 · 무릎 띄우기'}
}
const airByArt:Partial<Record<ArtId,RouteMove>>={wheel:'airTrio',vault:'airVault',meteor:'airMeteor'}
export function airRoute(id:ArtId|null|undefined){return id?airByArt[id]:undefined}
export function routeInfo(move:string):typeof routes[RouteMove]|undefined{return routes[move as RouteMove]}
export function artRoute(id:ArtId){return Object.values(routes).find(r=>r.art===id)}

// Ordinary attack style is independent of purchased arts. Identical action
// names let old missions, touch input, buffers and saves remain compatible.
export type NormalMove='jab'|'cross'|'kick'|'heavy'
type NormalStats={damage?:number,pressure?:number,push?:number,reach?:number,hits?:number,launch?:boolean,armor?:boolean,hand?:string}
export const normalStyles:Record<Hero,Partial<Record<NormalMove,NormalStats>>>={
 ink:{},
 swift:{jab:{damage:7},cross:{damage:8},kick:{damage:11,push:23},heavy:{damage:8,pressure:29,push:27,reach:124,hits:2}},
 titan:{jab:{damage:9},cross:{damage:11,push:14},kick:{damage:15,push:55,reach:127},heavy:{damage:21,pressure:62,push:66,reach:132,armor:true}},
 reed:{jab:{damage:7,reach:124},cross:{damage:8,push:17,reach:140},kick:{damage:11,push:55,reach:153},heavy:{damage:15,pressure:55,push:70,reach:168}},
 kite:{jab:{damage:7},cross:{damage:9},kick:{damage:10,push:10,launch:true,reach:122},heavy:{damage:16,pressure:57,push:45,reach:138}}
}
export function normalStyle(hero:Hero,move:string){return normalStyles[hero][move as NormalMove]}
export const styleGuide:Record<Hero,{combo:string,heavy:string,tradeoff:string}>={
 ink:{combo:'정통 연환권 · 짧은 거리 균형형',heavy:'돌려차기 · 중단 1타',tradeoff:'기본 방어·연계에 균형적'},
 swift:{combo:'속권 → 발차기 · 빠른 근접 연계',heavy:'쌍월각 · 중단 2타',tradeoff:'낮은 체력과 짧은 사거리'},
 titan:{combo:'망치 주먹 → 밀치기 · 큰 피해',heavy:'낙철권 · 초반 경직 저항',tradeoff:'느린 이동과 짧은 사거리'},
 reed:{combo:'손날 → 장거리 앞차기',heavy:'창풍각 · 긴 사거리와 밀치기',tradeoff:'한 타 피해가 비교적 낮음'},
 kite:{combo:'약·약·약 · 무릎 띄우기 → ↑약',heavy:'학익각 · 중단 내려차기',tradeoff:'지상 막타 피해가 낮은 대신 공중 추격'}
}
