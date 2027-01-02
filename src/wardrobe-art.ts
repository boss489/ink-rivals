// All coordinates are local to a joint or to the existing weapon axis.
// The catalogue tiles use these same paths, without a second set of assets.
import type {Motif,Slot,Choice} from './wardrobe'
import {toolFor,skins} from './wardrobe'
import {heroes,type Hero} from './roster'
import type {Skin} from './types'

type Ctx=CanvasRenderingContext2D
type Point=[number,number]
const ink='#090e20',ivory='#fff5d8'
const threads={
  wave:['#144396','#188cbd','#65f6ff'],
  sun:['#8b213c','#ef5037','#ffd560'],
  bamboo:['#0b514b','#35a36d','#d0fd77'],
  snow:['#413f8f','#96bbef','#edffff'],
  lotus:['#661b62','#d44991','#ffa9cd']
}
export function disc(c: Ctx, color: string, point: Point, r: number) {
  c.fillStyle = color
  c.beginPath()
  c.arc(...point,r,0,Math.PI*2)
  c.fill()
}
export function patch(c: Ctx, color: string, ...path: number[]) {
  c.beginPath()
  c.moveTo(path[0],path[1])
  for (let k=2; k<path.length; k+=2) c.lineTo(path[k],path[k+1])
  c.closePath()
  c.fillStyle = color
  c.fill()
}

// A repeatable family crest for the wrist clasps, steel and paper.
export function stamp(c:Ctx,m:Motif,r:number){
  const [dark,mid,light]=threads[m]
  c.save()
  c.scale(r/10,r/10)
  disc(c,ink,[0,0],10)
  disc(c,light,[0,0],8.5)
  if(m==='wave'){
    disc(c,dark,[0,0],7)
    disc(c,light,[-2,-1],5)
    disc(c,mid,[-3,1],3)
    patch(c,ivory,-7,3,0,0,6,2,1,4)
  }else if(m==='sun'){
    for(let i=0;i<8;i++){c.rotate(Math.PI/4);patch(c,dark,-2,0,0,-9,2,0)}
    disc(c,mid,[0,0],5)
    disc(c,ivory,[0,0],2.8)
  }else if(m==='bamboo'){
    patch(c,dark,-6,6,-1,-4,6,-6,2,3)
    patch(c,mid,-6,6,4,-4,0,3)
  }else if(m==='snow'){
    for(let i=0;i<3;i++){c.rotate(Math.PI/3);patch(c,dark,-1,-8,1,-8,1,8,-1,8)}
    disc(c,ivory,[0,0],3)
  }else{
    for(let i=0;i<5;i++){c.rotate(Math.PI*.4);disc(c,dark,[0,-4.3],3.4)}
    disc(c,'#ffdc72',[0,0],2.8)
  }
  c.restore()
}

export function garment(c:Ctx,m:Motif,h:number,fold:boolean){
  const [dark,mid,light]=threads[m]
  // Crossed collar, lining and split hems. The belt goes over the cloth.
  c.save()
  c.scale(1,fold?.38:1)
  if(m==='wave'){
    patch(c,ink,-14,-8,-38,24,-15,19,-24,32,8,21,17,10,12,-7)
    patch(c,mid,-11,-6,-31,20,-9,13,-18,27,12,12,7,-5)
    patch(c,light,-11,2,-23,16,-4,10,-9,18,8,9,-14,25,-8,14,-31,20)
  }else if(m==='sun'){
    for(let i=-1;i<=1;i++){
      const x=i*10
      patch(c,ink,x-8,-5,x+8,-5,x+7,13,x-4,18,x-10,11)
      patch(c,mid,x-6,-4,x+5,-4,x+4,11,x-3,15,x-7,10)
      patch(c,light,x-7,6,x+4,9,x-3,13)
    }
  }else if(m==='bamboo'){
    patch(c,ink,-12,-5,-30,28,-11,18,-8,34,9,20,19,23,12,-5)
    for(let i=-1;i<=1;i++){
      c.save();c.rotate(i*.51+.2)
      patch(c,i===0?mid:dark,-9,-4,8,-2,6,13,0,i?24:31,-7,17)
      patch(c,light,-3,0,1,15,0,i?24:31)
      c.restore()
    }
  }else if(m==='snow'){
    patch(c,ink,-16,-9,-25,14,-9,19,-3,9,4,19,24,14,12,-9)
    patch(c,mid,-13,-5,-21,12,-10,16,-2,4,6,16,20,12,10,-5)
    patch(c,light,-20,8,-9,12,-2,4,-10,16,-21,12)
    patch(c,light,2,6,19,7,20,12,6,16)
  }else{
    for(let i=-1;i<=1;i++){
      c.save();c.rotate(i*.59+.34)
      patch(c,ink,-10,-5,10,-5,12,14,0,32,-11,16)
      patch(c,i?mid:light,-7,-3,7,-3,9,13,0,28,-8,15)
      patch(c,dark,0,0,7,12,0,25)
      c.restore()
    }
  }
  c.restore()
  patch(c,dark,-16,-h,13,-h,11,-3,-12,-3)
  patch(c,mid,-16,-h,0,-h+4,10,-4,-5,-4)
  patch(c,light,-16,-h,-9,-h,7,-6,2,-6)
  patch(c,ink,8,-h,17,-h,-7,-5,-13,-6)
  patch(c,light,12,-h,17,-h,-8,-6,-11,-6)
}
export function sleeve(c:Ctx,m:Motif){
  const [dark,mid,light]=threads[m]
  const edge=m==='snow'?15:m==='bamboo'?10:13
  patch(c,ink,-7,-9,16,-edge,17,edge,-6,10,-12,2)
  patch(c,dark,-6,-7,14,-edge+2,15,edge-2,-5,8,-10,1)
  patch(c,mid,-6,-7,14,-edge+2,9,0,-10,1)
  patch(c,light,11,2-edge,15,-edge+2,16,edge-2,12,edge-2)
  if(m==='sun'||m==='lotus')stamp(c,m,7)
  else patch(c,light,-8,-2,9,-6,1,-1,-2,5)
}

export function headwear(c:Ctx,m:Motif){
  const [dark,mid,light]=threads[m]
  if(m==='wave'){
    patch(c,ink,-15,-12,-47,-25,-39,-13,-51,-6,-22,-3)
    patch(c,mid,-15,-9,-43,-21,-34,-13,-45,-7,-21,-6)
    patch(c,light,-15,-9,-38,-17,-28,-10)
    patch(c,mid,-23,-11,-12,-14,19,-11,22,-5,-12,-5,-23,-2)
    patch(c,light,-23,-10,-13,-13,19,-10,-9,-9,-21,-6)
    c.translate(-18,-6);stamp(c,m,6)
  }else if(m==='sun'){
    patch(c,ink,-22,-1,2,7,23,4,20,20,8,24,-16,17)
    patch(c,mid,-20,2,1,9,22,6,15,19,6,21,-11,14)
    patch(c,light,-20,1,4,8,22,6,14,10,7,10,-2,13)
    patch(c,ivory,0,11,7,13,5,21,17,12,11,13,15,18,9,21,3,15)
    patch(c,dark,-32,-10,-12,-5,-18,4,-34,-1)
    c.translate(-19,0);stamp(c,m,9)
  }else if(m==='bamboo'){
    patch(c,ink,-21,0,-56,-12,-39,-15,-52,-31,-30,-22,-28,-39,-12,-9)
    patch(c,mid,-18,-5,-49,-28,-32,-20,-27,-33)
    patch(c,light,-18,-6,-53,-12,-37,-14,-47,-26)
    patch(c,light,-18,-7,-26,-29,-17,-14)
    c.translate(-18,-5);stamp(c,m,7)
  }else if(m==='snow'){
    patch(c,ink,-19,-3,-34,-34,-6,-17,11,-14,21,-27,20,-4,6,-7,-8,4)
    patch(c,light,-17,-4,-30,-29,-8,-14,11,-11,19,-22,18,-6,3,-10,-8,1)
    patch(c,mid,-16,-8,-26,-22,-11,-13)
    patch(c,light,-19,2,4,10,23,7,11,21,-8,15)
    patch(c,dark,-12,6,1,12,15,12,9,16)
  }else{
    c.translate(-18,-8)
    for(let i=-2;i<=2;i++){
      c.save();c.rotate(i*.64-.91)
      patch(c,ink,-7,-6,0,-26,9,-10,2,2)
      patch(c,i%2?mid:light,-5,-6,0,-22,6,-10,1,0)
      c.restore()
    }
    patch(c,light,-4,0,-7,28,-10,21,-8,0)
    disc(c,'#ffda70',[-7,24],4)
    stamp(c,m,8)
  }
}

export function mantle(c:Ctx,m:Motif,lift:number){
  const [dark,mid,light]=threads[m]
  c.save()
  c.rotate(lift)
  if(m==='wave'){
    for(let i=0;i<2;i++){
      c.rotate(-i*.25)
      c.beginPath()
      c.moveTo(1,-4);c.bezierCurveTo(-45,-24,-53,28,-100,5)
      c.lineTo(-92,18);c.lineTo(-107,21)
      c.bezierCurveTo(-71,45,-38,0,1,11)
      c.fillStyle=i?dark:mid;c.fill()
      patch(c,light,-100,7,-79,16,-56,13,-76,21,-92,18)
      patch(c,ivory,-84,18,-78,18,-86,26,-91,24)
    }
  }else if(m==='sun'){
    for(let i=0;i<4;i++){
      c.rotate(i?-.32:.34)
      const x=-80+i*7
      patch(c,ink,1,0,-36,-17,x,-9,x+20,9,-23,17)
      patch(c,i%2?dark:mid,-1,2,-32,-14,x+5,-8,x+22,6,-24,13)
      patch(c,light,-12,3,x+5,-8,x+26,1,x+23,-3)
    }
  }else if(m==='bamboo'){
    c.translate(-34,8);c.rotate(.43)
    patch(c,ink,-13,-36,12,-36,12,48,-13,48)
    for(let i=-1;i<2;i++){
      const x=i*7
      patch(c,i?mid:dark,x-3,-33,x+3,-33,x+3,45,x-3,45)
      patch(c,light,x-3,-33,x,-33,x-2,45)
    }
    for(const y of [-24,-18,26,32])patch(c,ivory,-12,y,11,y,11,y+3,-12,y+3)
    stamp(c,m,11)
  }else if(m==='snow'){
    patch(c,ink,1,-6,-28,2,-76,58,-54,53,-59,67,-24,53,-19,61,2,19)
    patch(c,dark,-4,0,-27,6,-68,54,-47,48,-54,61,-25,48,-20,54)
    patch(c,mid,-4,0,-25,9,-59,47,-38,36,-48,54,-27,41)
    patch(c,light,-6,-5,-40,2,-35,7,-49,15,-34,14,-39,23,-12,15)
    c.translate(-30,27);stamp(c,m,9)
  }else{
    c.translate(-8,9);c.rotate(.51)
    for(let i=0;i<6;i++){
      c.rotate(-.27)
      patch(c,ink,1,2,-52,-13,-68,-1,-57,13)
      patch(c,i%2?mid:dark,-6,0,-50,-10,-64,-1,-55,10)
      patch(c,light,-15,1,-59,-6,-62,-3)
      disc(c,ivory,[-49,0],2.4)
    }
  }
  c.restore()
}

export function cuff(c:Ctx,m:Motif){
  const [dark,mid,light]=threads[m]
  patch(c,ink,-11,-11,10,-11,10,11,-11,11)
  patch(c,mid,-9,-10,8,-10,8,10,-9,10)
  if(m==='wave'){
    for(const x of [-12,-5,2])patch(c,light,x,-10,x+4,-10,x+10,10,x+6,10)
  }else if(m==='sun'){
    for(const x of [-9,6])patch(c,light,x,-12,x+4,-12,x+4,12,x,12)
  }else if(m==='bamboo'){
    for(const y of [-10,-4,2,8])patch(c,light,-12,y,8,y,8,y+2,-12,y+2)
  }else if(m==='snow'){
    patch(c,light,-16,-13,8,-9,8,9,-14,13,-9,0)
    patch(c,dark,-14,-10,7,-6,-10,-4)
  }else{
    for(let i=0;i<6;i++)disc(c,light,[-9,i*4-10],3.1)
  }
  stamp(c,m,8.5)
}
export function finishWeapon(c:Ctx,m:Motif,staff:boolean,l:number,tail:number){
  const [dark,mid,light]=threads[m]
  if(staff){
    patch(c,dark,tail,-4,l,-4,l,4,tail,4)
    patch(c,mid,tail,-4,l,-4,l,1,tail,2)
    for(let x=tail+16;x<l-12;x+=m==='bamboo'?24:17){
      if(m==='bamboo'){
        patch(c,ink,x-1,-5,x+5,-5,x+5,5,x-1,5)
        patch(c,light,x,-5,x+3,-5,x+3,5,x,5)
      }else if(m==='wave')patch(c,light,x,-4,x+10,-4,x+4,3,x+6,-1)
      else if(m==='sun')disc(c,light,[x,0],3.6)
      else if(m==='snow')patch(c,light,x-4,0,x+2,-4,x+10,0,x+2,4)
      else{
        patch(c,light,x-4,-4,x+2,-3,x+5,2)
        patch(c,light,x+5,2,x+8,-3,x+11,-4)
      }
    }
    for(const x of [tail,l-12]){
      patch(c,light,x,-5,x+12,-5,x+12,5,x,5)
      patch(c,mid,x+3,-4,x+8,-4,x+8,4,x+3,4)
    }
    c.save();c.translate(l-18,0);stamp(c,m,6);c.restore()
  }else{
    patch(c,dark,7,-7,l*.58,-1,l-1,0,l-11,7,l*.55,10,7,6)
    patch(c,light,9,3,l*.56,7,l-1,0,l-11,7,l*.55,10,9,6)
    if(m==='wave'){
      patch(c,mid,10,-4,l*.42,0,l*.56,4,l*.8,1,l*.57,6,11,1)
      patch(c,light,3,14,8,-16,18,-12,12,-10,10,10)
    }else if(m==='sun'){
      for(let x=18;x<l*.65;x+=9)patch(c,mid,x,-2,x+9,0,x+1,5)
      disc(c,mid,[10,0],13)
    }else if(m==='bamboo'){
      for(let x=16;x<l*.68;x+=12)patch(c,light,x,-2,x+8,0,x+1,4,x-3,4)
      patch(c,mid,3,-17,12,-12,14,16,3,10)
    }else if(m==='snow'){
      patch(c,mid,9,-6,l*.35,-2,l*.56,6,l*.58,1,l-8,1,l*.55,9)
      patch(c,light,8,-18,16,-8,10,16,5,9)
    }else{
      for(let x=18;x<l*.62;x+=10)disc(c,mid,[x,1],3)
      patch(c,light,9,4,2,-10,10,-17,17,-11,13,1,20,12,9,16,2,12)
    }
    c.save();c.translate(10,0);stamp(c,m,9);c.restore()
  }
}

export function swatch(c:Ctx,hero:Hero,slot:Slot,item:Choice){
  const m=item.value as Motif
  c.translate(64,64)
  if(!m){
    c.strokeStyle='#cabfd8';c.lineWidth=7
    c.beginPath();c.arc(0,0,35,0,Math.PI*2);c.moveTo(-25,25);c.lineTo(25,-25);c.stroke()
  }else if(slot==='dye'){
    const color=item.id==='jade'?heroes[hero].color:skins[item.id as Skin].color
    patch(c,color,-36,1,7,-50,36,-3,-9,50)
    patch(c,ivory,-36,1,7,-50,-4,-6)
    patch(c,'#110b2744',-36,1,-4,-6,-9,50)
  }else if(slot==='head'){
    c.scale(1.6,1.6);c.translate(9,5);disc(c,ink,[0,0],21);headwear(c,m)
    patch(c,ivory,0,-3,18,2,14,5)
  }else if(slot==='outfit'){
    c.translate(6,8);c.scale(1.52,1.52);garment(c,m,36,false)
    patch(c,ivory,-14,-6,12,-6,13,0,-13,0)
  }else if(slot==='back'){
    c.translate(m==='bamboo'?35:50,-13);mantle(c,m,.08)
  }else{
    c.rotate(-.72)
    switch(toolFor(hero)){
      case 'cuffs':c.scale(3.4,3.4);cuff(c,m);break
      case 'seal':patch(c,ivory,-29,-44,29,-44,29,44,-29,44);stamp(c,m,27);break
      case 'staff':c.scale(1.3,1.6);finishWeapon(c,m,true,54,-54);break
      case 'blade':c.scale(1.55,1.55);c.translate(-34,0);finishWeapon(c,m,false,69,-22);break
    }
  }
}
