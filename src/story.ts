import {expanded,volumes,type Sheet} from './chronicle'
import type {Hero} from './roster'
export type Intent='jab'|'pair'|'flurry'|'heavy'|'wait'|'cover'|'back'|'rush'|'smash'|'sweep'|'airKick'|'dive'|'signature'|'advanceKick'|'retreatHook'|'grab'|'palm'|'rise'|'slide'|'tripThrow'|'reverseThrow'|'pushThrow'|'retreatKick'|'wheel'|'pierce'|'counter'|'meteor'|'quake'|'reel'
export const acts=[
 {name:'I · 잉크의 시험',short:'도장',ending:'적월의 가면이 갈라지며 흑류의 문장이 드러난다. 잃어버린 문파의 비밀을 찾아 도시로 향한다.'},
 {name:'II · 그림자의 도시',short:'추적',ending:'백야는 훔친 인장 대신 길잡이의 조각을 건넨다. 마지막 봉인이 있는 성채로 가야 한다.'},
 {name:'III · 마지막 인장',short:'성채',ending:'모든 문파의 기술을 하나로 잇고 봉인을 닫았다. 다섯 격투가의 새로운 전설은 여기서 시작된다.'},
 ...volumes
] as const
export type Rival={
 sheet?:Sheet,airGrappler?:boolean,
 name:string,style:string,stage:number,reward:number,gems:number,hint:string,chapter:string,intro:string,
 hp:number,speed:number,power:number,charge:number,hero:Hero,plan:Intent[],phase?:Intent[],finale?:string
}
export const rivals:Rival[]=[
 {name:'단풍',style:'돌려차기',stage:0,reward:90,gems:10,hint:'발차기를 막고 가까이 붙어 약공격을 이어 가세요.',chapter:'첫 걸음',intro:'도장의 초심자 대회. 단풍을 이겨 정식 격투가의 문을 열어라.',hp:86,speed:2.2,power:.65,charge:32,hero:'ink',plan:['heavy','wait','pair','wait','cover','heavy','wait','jab','back']},
 {name:'제비',style:'연속 돌진',stage:1,reward:110,gems:10,hint:'연타와 공중킥은 서서 막고, 하단 쓸기는 점프로 피하세요.',chapter:'밤의 질주',intro:'사라진 도장 문장의 단서를 쥔 제비가 시장의 지붕에서 길을 막는다.',hp:96,speed:3.35,power:.85,charge:14,hero:'ink',plan:['rush','flurry','back','pair','cover','airKick','wait','rush','sweep','wait']},
 {name:'철벽',style:'방어와 반격',stage:1,reward:130,gems:10,hint:'강공격 두 번으로 가드를 깨고, 필살기는 막으세요.',chapter:'닫힌 문',intro:'낡은 성문의 문지기 철벽에게 실력을 보여 비밀의 통로를 얻자.',hp:112,speed:2.65,power:1,charge:22,hero:'ink',plan:['cover','heavy','back','heavy','cover','sweep','back','cover','pair']},
 {name:'적월',style:'파쇄격',stage:2,reward:180,gems:20,hint:'파쇄격은 가드를 뚫습니다. 직전에 막거나 뒤로 두 번 눌러 피하세요.',chapter:'월식의 도전',intro:'가면을 쓴 적월이 도장의 문장을 노린다. 거대한 공격의 빈틈을 노려라.',hp:136,speed:3,power:1,charge:0,hero:'ink',plan:['smash','pair','cover','sweep','back','smash','flurry','wait'],phase:['smash','rush','flurry','heavy','cover','smash','dive','sweep'],finale:acts[0].ending},
 {name:'유리',style:'회전 속공',stage:0,reward:140,gems:10,hint:'빠른 두 타를 방어하고 연속기 뒤의 빈틈에서 반격하세요.',chapter:'깨진 흔적',intro:'도장 밖 폐허에서 인장 조각을 발견했다. 회전술에 능한 유리의 시험을 통과하자.',hp:105,speed:3.65,power:.87,charge:20,hero:'swift',plan:['rush','signature','wait','pair','back','airKick','wait','slide','cover']},
 {name:'해무',style:'장거리 견제',stage:1,reward:150,gems:12,hint:'파동과 긴 사거리를 피하며 한 걸음씩 좁히세요. 밀리면 앞+약으로 접근하세요.',chapter:'안개의 거리',intro:'해무가 가려 버린 도시의 골목. 빈 공간을 읽고 그를 따라가자.',hp:116,speed:2.5,power:.90,charge:24,hero:'reed',plan:['palm','back','signature','wait','cover','retreatHook','back','heavy','wait','slide']},
 {name:'무쇠',airGrappler:true,style:'잡기 압박',stage:1,reward:160,gems:12,hint:'지상과 공중에서 잡기를 씁니다. 잡히면 바로 잡기를 눌러 푸세요.',chapter:'사슬의 골목',intro:'도시를 뒤흔드는 무쇠가 정보상의 통로를 차지했다. 힘을 흘리고 맞서라.',hp:132,speed:2.5,power:.92,charge:25,hero:'titan',plan:['grab','wait','signature','cover','heavy','wait','rush','grab','wait','sweep']},
 {name:'백야',style:'공중 전환',stage:2,reward:220,gems:25,hint:'도약에 맞춰 ↓강으로 요격하세요. 체력 절반 뒤에는 급강하와 중단 내려차기가 늘어납니다.',chapter:'백야의 탑',intro:'인장 도둑 백야가 탑의 꼭대기에 숨어 있다. 하늘로 오르는 적과 결판을 내자.',hp:142,speed:3.15,power:.94,charge:12,hero:'kite',plan:['airKick','wait','signature','cover','rise','back','dive','wait','pair'],phase:['dive','advanceKick','wait','airKick','rise','cover','signature','wait'],finale:acts[1].ending},
 {name:'월영',style:'회피와 반격',stage:0,reward:175,gems:12,hint:'뒤로 물러서면 무리하게 쫓지 말고 긴 중단·돌진장을 사용하세요.',chapter:'달빛의 길',intro:'성채로 향하는 길에 그림자와 싸우는 월영이 나타났다. 상대의 박자를 읽어라.',hp:128,speed:3.45,power:.94,charge:18,hero:'swift',plan:['back','retreatHook','wait','cover','slide','rush','signature','wait','back','advanceKick']},
 {name:'운각',style:'대공과 발차기',stage:1,reward:185,gems:15,hint:'공중 진입을 읽는 상대입니다. 지상 연계와 하단을 먼저 활용하세요.',chapter:'바람의 벽',intro:'거센 바람을 가르는 운각이 마지막 관문 앞에서 기다린다. 지상과 공중을 바꿔라.',hp:135,speed:2.85,power:.96,charge:16,hero:'reed',plan:['cover','heavy','wait','signature','back','rise','palm','wait','sweep','advanceKick']},
 {name:'태산',style:'중단과 장력',stage:2,reward:200,gems:15,hint:'망치권의 저항 구간을 억지로 치지 말고, 방어 후 빈틈을 노리세요.',chapter:'무너지는 돌문',intro:'봉인을 지키는 태산이 마지막 문을 막는다. 완벽한 방어가 길을 만든다.',hp:146,speed:2.6,power:.98,charge:18,hero:'titan',plan:['signature','wait','grab','cover','advanceKick','back','heavy','wait','smash','wait']},
 {name:'흑연',style:'흑류 결계',stage:2,reward:300,gems:30,hint:'첫 단계는 파동·중단, 절반 이후는 파쇄격·잡기·급강하. 공격이 끝난 뒤 확실한 반격을.',chapter:'마지막 인장',intro:'모든 문파의 기술을 훔친 흑연은 결계를 열려 한다. 배워 온 기술을 잇고 인장을 되찾아라.',hp:162,speed:3.2,power:.95,charge:12,hero:'ink',plan:['palm','advanceKick','cover','signature','wait','sweep','rise','wait','heavy'],phase:['smash','wait','grab','dive','retreatHook','cover','palm','wait','advanceKick','wait'],finale:acts[2].ending},
 ...expanded
]
export const actIndex=(rival:number)=>rival<12?Math.floor(rival/4):3+Math.floor((rival-12)/8)
export const actStart=(act:number)=>act<3?act*4:12+(act-3)*8
export const roundCount=(id:number)=>rivals[id]?.sheet?.rounds.length??1
export const isBoss=(rival:number)=>!!rivals[rival]?.phase
export const storyLength=rivals.length
