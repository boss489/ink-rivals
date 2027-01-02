import type {Hero} from './roster'
import type {Move} from './types'

// Directions are relative to the rival, not absolute screen arrows. Shared
// labels drive the combat decoder, live pad captions and move list.
export const dashMoves={dashDrive:'쇄도권',dashCheck:'밀어차기'}
export type DashMove=keyof typeof dashMoves
export function isDashMove(move:string):move is DashMove{return move==='dashDrive'||move==='dashCheck'}
export type DirectionMove='advancePalm'|'advanceKick'|'retreatHook'|'retreatKick'|'pushThrow'|'reverseThrow'|'tripThrow'
export const directionalMoves:Record<DirectionMove,{name:string,short:string,recipe:string,detail:string}>={
  advancePalm:{name:'돌진장',short:'돌진장',recipe:'앞 + 약',detail:'짧게 파고드는 손바닥. 적중 후 약으로 잇기.'},
  advanceKick:{name:'쇄풍각',short:'쇄풍각',recipe:'앞 + 강',detail:'전진 내려차기(중단). 앉은 가드는 맞고 서서 가드는 막음.'},
  retreatHook:{name:'백스핀 블로',short:'백스핀',recipe:'뒤 + 약',detail:'반 걸음 물러나 몸을 회전시켜 백핸드 타격. 적중 후 연계.'},
  retreatKick:{name:'회신각',short:'회신각',recipe:'뒤 + 강',detail:'몸을 뒤로 빼고 긴 견제 차기. 앉거나 서서 막을 수 있음.'},
  pushThrow:{name:'전방투척',short:'밀치기',recipe:'앞 + 잡기',detail:'상대를 앞쪽 멀리 던져 거리를 벌리기.'},
  reverseThrow:{name:'반신던지기',short:'뒤집기',recipe:'뒤 + 잡기',detail:'상대를 등 뒤로 넘기고 서로의 위치 교대.'},
  tripThrow:{name:'발걸어넘기기',short:'걸기',recipe:'↓ + 잡기',detail:'가까운 지상 상대를 걸어 오래 눕히기.'}
}
export function directionInfo(move:string):typeof directionalMoves[DirectionMove]|undefined{return directionalMoves[move as DirectionMove]}
export const isThrow=(move:string):move is 'grab'|'pushThrow'|'reverseThrow'|'tripThrow'|'airGrab'|'clinch'=>move==='clinch'||move==='airGrab'||move==='grab'||move==='pushThrow'||move==='reverseThrow'||move==='tripThrow'
export const directionThrow=(move:string)=>isThrow(move)&&move!=='clinch'&&move!=='grab'&&move!=='airGrab'
export function horizontal(face:1|-1,left:boolean,right:boolean){
  const dir=Number(right)-Number(left)
  return dir===0?'neutral':dir===face?'forward':'back'
}

// Both kicks retain their directional slots for missions and rematch goals.
// Reach here is the final centre-to-centre distance, including Swift's build.
export const swiftKicks={
  advanceKick:{name:'제비돌기',level:'overhead',startup:25,active:5,recovery:30,reach:133,damage:18,push:42,stun:25,pressure:52,step:46,stepFrames:10},
  retreatKick:{name:'달쓸기',level:'low',startup:15,active:4,recovery:29,reach:146,damage:13,push:26,stun:21,pressure:36,step:-22,stepFrames:5}
} as const
export function swiftKick(hero:Hero,move:Move){
  return hero==='swift'&&(move==='advanceKick'||move==='retreatKick')?swiftKicks[move]:undefined
}
// The heel descends through the guard. A crouching target is reached later.
export function heelHeight(frame:number){
  const {startup,active}=swiftKicks.advanceKick
  return 119-15*Math.max(0,Math.min(active-1,frame-startup))
}
