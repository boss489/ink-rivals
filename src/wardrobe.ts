import {heroes,type Hero} from './roster'
import type {Profile} from './progress'
import type {Skin} from './types'

export const skins:Record<Skin,{name:string,color:string,cost:number,gems?:boolean}>={
  jade:{name:'청옥',color:'#47ffda',cost:0},
  gold:{name:'금빛',color:'#ffce45',cost:120},
  violet:{name:'자운',color:'#bf89ff',cost:190},
  frost:{name:'서리',color:'#acf0ff',cost:50,gems:true}
}
export const slots=['outfit','head','back','tool','dye'] as const
export type Slot=typeof slots[number]
export const motifs=['wave','sun','bamboo','snow','lotus'] as const
export type Motif=typeof motifs[number]
export type Look={dye:Skin}&Partial<Record<Exclude<Slot,'dye'>,Motif>>
export type Wardrobe={base:Skin,owned:string[],looks:Partial<Record<Hero,Look>>}

const collections={
  outfit:['의상','파도포','해돋이','대숲옷','설산복','연화포'],
  head:['머리','물결띠','해 가면','댓잎핀','눈여우','연화관'],
  back:['등','비단결','노을깃','죽간','눈망토','연부채'],
  cuffs:['손목','파도끈','해 팔찌','죽편대','빙갑','연꽃매듭'],
  staff:['장봉','물결봉','일광봉','청죽봉','빙하봉','연화봉'],
  blade:['곡도','너울칼','해오름','청죽도','설월도','꽃잎칼'],
  seal:['부적','물결인','해무리','죽엽인','눈꽃인','연화인']
}
export const toolFor=(hero:Hero)=>hero==='staff'||hero==='blade'||hero==='seal'?hero:'cuffs'
const group=(hero:Hero,slot:Exclude<Slot,'dye'>)=>slot==='tool'?toolFor(hero):slot
export const slotName=(hero:Hero,slot:Slot)=>slot==='dye'?'색상':collections[group(hero,slot)][0]
export type Choice={id:string,name:string,value:Motif|Skin|undefined,cost:number,clears:number,gems?:boolean}
const catalogue=Object.entries(collections).map(([key,names])=>({
  key,items:motifs.map((value,i):Choice=>({
    id:key+'-'+value,name:names[i+1],value,cost:[0,0,30,60,0][i],
    clears:value==='lotus'?(key==='head'||key==='back'?1:4):0
  }))
}))
const paid=new Set(catalogue.flatMap(c=>c.items.filter(x=>x.cost).map(x=>x.id)))
const dyes=(Object.keys(skins) as Skin[]).map(value=>({...skins[value],id:value,value,clears:0}))
export function choices(hero:Hero,slot:Slot):Choice[]{
  if(slot==='dye')return dyes
  const items=catalogue.find(c=>c.key===group(hero,slot))!.items
  return [{id:'default',name:'기본',cost:0,clears:0,value:undefined},...items]
}
export function available(p:Profile,item:Choice){
  if(p.cleared<item.clears)return false
  if(Object.hasOwn(skins,item.id))return p.ownedSkins.includes(item.id as Skin)
  return !item.cost||!!p.wardrobe?.owned.includes(item.id)
}

// Keep the global colour of a pre-wardrobe save as the inherited look,
// even for a fighter unlocked later. Previewing never writes the profile.
export function lookFor(p:Profile,hero:Hero):Look{
  return p.wardrobe?.looks[hero]??{dye:p.wardrobe?.base??p.skin}
}
export function tryOn(look:Look,slot:Slot,item:Choice):Look{
  const next={...look,[slot]:item.value}
  if(!item.value)delete next[slot]
  return next
}
function store(p:Profile,look:Look){
  const w=p.wardrobe??={base:p.skin,owned:[],looks:{}}
  w.looks[p.hero]=look
  p.skin=look.dye // Mirror the active dye for older v3 clients.
  return w
}
export function resetLook(p:Profile){
  store(p,{dye:'jade'})
}

export function wear(p:Profile,slot:Slot,id:string,buy=false){
  if(!slots.includes(slot)||!p.ownedHeroes.includes(p.hero))return '잘못된 선택입니다'
  const item=choices(p.hero,slot).find(x=>x.id===id)
  if(!item)return '이 칸에는 장착할 수 없습니다'
  if(p.cleared<item.clears)return '스토리 '+item.clears+'곳을 클리어하세요'
  const locked=!available(p,item)
  if(locked){
    if(!buy)return '먼저 해금해 주세요'
    const currency=item.gems?'crystals':'coins'
    if(p[currency]<item.cost)return (item.gems?'결정이':'코인이')+' 부족합니다'
    p[currency]-=item.cost
    if(slot==='dye')p.ownedSkins.push(id as Skin)
  }
  const w=store(p,tryOn(lookFor(p,p.hero),slot,item))
  if(locked&&slot!=='dye')w.owned.push(id)
  return item.name+' 적용 완료'
}

function record(value:unknown){
  return !!value&&typeof value==='object'&&!Array.isArray(value)
}
export function validWardrobe(p:Profile){
  const w=p.wardrobe
  if(!w||!record(w)||Object.keys(w).length!==3||!p.ownedSkins.includes(w.base)||
    !Array.isArray(w.owned)||new Set(w.owned).size!==w.owned.length||!w.owned.every(id=>paid.has(id))||!record(w.looks))return false
  for(const [key,look] of Object.entries(w.looks)){
    const hero=key as Hero
    if(!Object.hasOwn(heroes,hero)||!p.ownedHeroes.includes(hero)||!record(look)||!p.ownedSkins.includes(look.dye))return false
    for(const [s,value] of Object.entries(look)){
      const slot=s as Slot
      if(!slots.includes(slot)||!choices(hero,slot).some(item=>item.value===value&&available(p,item)))return false
    }
  }
  return true
}
