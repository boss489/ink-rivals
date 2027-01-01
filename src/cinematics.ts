import {actIndex,acts,actStart,isBoss,rivals} from './story'
import type {Profile} from './progress'
import type {Move} from './types'

export const scenes=['opening','boss','ending'] as const
export type Scene=typeof scenes[number]
export const labels={opening:'오프닝',boss:'보스 등장',ending:'결말'}

type Script={
  color:string
  strike:Move
  opening:[string,string,string]
  boss:[string,string,string]
  ending:[string,string,string]
}
// One line per shot. Keep each on screen long enough to read on a phone.
export const scripts:Script[]=[
  {
    color:'#ff764e',strike:'smash',
    opening:['해가 지면 도장 문이 열린다.','문 위에 있어야 할 문장이 사라졌다.','“찾으러 가려면 나부터 이겨 봐!”'],
    boss:['달이 가려지자 가면이 붉게 빛났다.','“도장의 문장, 아직도 찾고 있나?”','“가져가 봐. 내 주먹이 닿기 전에.”'],
    ending:['적월의 가면에 금이 갔다.','갈라진 틈에 흑류의 문장이 보인다.','“사라진 문파가 도시에 남아 있었어.”']
  },{
    color:'#80dfff',strike:'dive',
    opening:['흑류의 자취는 폐허에서 끊겼다.','깨진 인장 한 조각이 발밑에서 빛난다.','“그걸 어디서 주웠지?”'],
    boss:['탑 꼭대기엔 발자국이 하나도 없다.','“고개 좀 들어. 난 여기 있어!”','“내가 땅에 닿을 때까지 버텨 봐.”'],
    ending:['백야가 손을 펴자 조각 하나가 떨어졌다.','“인장은 아니야. 길을 찾아 주는 거지.”','조각의 뾰족한 끝이 성채를 가리켰다.']
  },{
    color:'#cc9aff',strike:'palm',
    opening:['성채로 가는 길에 달이 두 개 떴다.','발밑의 그림자도 둘로 갈라졌다.','“어느 쪽이 네 그림자 같아?”'],
    boss:['봉인 너머에서 익숙한 발소리가 난다.','“이 걸음은 네 스승에게 배웠지.”','“이제 네 기술도 내게 다오.”'],
    ending:['배운 기술을 한 동작으로 이었다.','인장이 맞물리며 결계가 닫혔다.','그날 밤, 강에서 노 젓는 소리가 났다.']
  },{
    color:'#ffbd66',strike:'signature',
    opening:['봉인을 닫은 날, 빈 배가 들어왔다.','배가 사람을 가득 태운 듯 가라앉는다.','“발소리는 들리는데 아무도 안 보여.”'],
    boss:['사공이 노를 거두고 강물을 살핀다.','“내 배에 누가 탔는지 기억이 안 나.”','“딱 하나, 그 발놀림은 기억나지.”'],
    ending:['해일이 물에 젖은 승선부를 폈다.','배가 가벼워질수록 나루가 붐볐다.','맨 아래 한 칸만 끝내 비어 있었다.']
  },{
    color:'#81ffe0',strike:'wheel',
    opening:['편지를 따라 유리 숲에 들어섰다.','거울 속 아이가 눈을 꼭 감고 있다.','“잠깐, 방금 눈을 떴어!”'],
    boss:['거울에 뿔 한 쌍이 비쳤다.','“저 애가 내 뿔에 묶어 준 리본이야.”','“거울을 깨면 저 애는 날 기억할까?”'],
    ending:['거울 안에서 손가락이 움직였다.','아이가 쓴 두 글자. 소리.','소리가 서쪽 가마를 가리켰다.']
  },{
    color:'#ff944d',strike:'heavy',
    opening:['공방의 불은 밤새 꺼지지 않았다.','가마 속에서 아이의 입술이 움직인다.','“저 안에 목소리가 갇혀 있어.”'],
    boss:['가마 앞에 대장장이가 버티고 섰다.','“쇳물이 굳으면 목소리도 굳어 버려.”','“종을 살릴 박자를 알고 왔나?”'],
    ending:['망치가 멎고 종이 한 번 더 울렸다.','종이 식자 작은 글씨가 떠올랐다.','“엄마, 난 여기 있어.”']
  },{
    color:'#ffd976',strike:'meteor',
    opening:['종루의 계단을 한 칸씩 올랐다.','지붕이 발밑에서 머리 위로 넘어갔다.','“집들이 줄 하나에 매달려 있잖아!”'],
    boss:['열두 번째 울림이 가셨다.','“하나가 더 남았어. 우리 둘만 아는 신호.”','까마귀가 종을 향해 날아올랐다.'],
    ending:['부리 끝이 종에 닿았다.','온 골목에 잊고 있던 목소리가 울렸다.','“다시 잠가! 물이 온다!”']
  },{
    color:'#ffacca',strike:'rush',
    opening:['종소리를 따라 물에 잠긴 정원에 왔다.','씨앗마다 소리의 이름이 적혀 있다.','“밟지 마. 저 안에 집이 있어.”'],
    boss:['매듭 아래로 두 팔이 보인다.','“열 해 동안 한 번도 놓지 않았어.”','“내가 놓으면 누가 이 문을 잡지?”'],
    ending:['큰뿌리가 마침내 손을 놓았다.','수문 아래서 소리의 어머니가 나왔다.','“도시를 살리려고 딸의 이름을 새겼어.”']
  },{
    color:'#f8ddaa',strike:'reel',
    opening:['연지가 판결문을 내밀었다.','판결 날짜는 소리가 태어나기 전이다.','“누가 벌써 그 애 이름을 알았지?”'],
    boss:['판사가 빈 종이를 펼쳤다.','“물길을 아홉으로 나누겠다고?”','“그럼 아홉 길을 맡을 사람을 데려와.”'],
    ending:['방청석에서 손이 하나둘 올라왔다.','한 사람에 한 획씩 도면을 채웠다.','이제 옛 문을 지키는 연지에게 가자.']
  },{
    color:'#83eaff',strike:'pierce',
    opening:['밀물이 들기 전에 배를 띄웠다.','도면 위의 선들이 물살을 타고 뻗는다.','“저기야. 첫 말뚝은 내가 박을게.”'],
    boss:['아홉 물길이 열렸다. 옛 문만 남았다.','“해마다 이 칼에 키를 새겼어.”','“문을 열고도 그 애를 못 보면 어떡해?”'],
    ending:['수천 개의 획이 파도를 갈랐다.','“엄마, 마지막 획은 내가 쓸게.”','나루에 두 사람의 발자국이 나란히 찍혔다.']
  }
]

export function filmFor(act:number,kind:Scene){
  const script=scripts[act]
  const rival=kind==='opening'?actStart(act):actStart(act+1)-1
  const shotMs=kind==='ending'&&act===acts.length-1?3600:kind==='boss'?2400:2700
  return {act,kind,rival,script,lines:script[kind],shotMs,duration:shotMs*3}
}
export type Film=ReturnType<typeof filmFor>
export function available(p:Profile,act:number,kind:Scene){
  return !!acts[act] && p.cleared>=(kind==='opening'?actStart(act):actStart(act+1)-(kind==='boss'?1:0))
}

// Progress is linear. Only the current rival can ever need an entrance.
// Acknowledge on entry (including opt-out), never on closing the film.
export function entrance(p:Profile,id:number){
  if(!rivals[id]||id!==p.cleared||id<=p.presented||p.checkpoint||p.losses)return
  const act=actIndex(id)
  if(id===actStart(act))return filmFor(act,'opening')
  if(isBoss(id))return filmFor(act,'boss')
}
export function takeEntrance(p:Profile,id:number){
  const film=entrance(p,id)
  if(film)p.presented=id
  return p.cinematics?film:undefined
}
export function conclusion(p:Profile,id:number,first:boolean){
  if(p.cinematics&&first&&isBoss(id)&&p.cleared===id+1)return filmFor(actIndex(id),'ending')
}

export class Playback {
  ms=0
  paused=false
  constructor(readonly film:Film){}
  get shot(){return Math.min(2,Math.floor(this.ms/this.film.shotMs))}
  get fraction(){return this.ms/this.film.shotMs-this.shot}
  advance(delta:number){
    if(!this.paused)this.ms=Math.min(this.film.duration,this.ms+Math.max(0,delta))
    return this.ms===this.film.duration
  }
}
