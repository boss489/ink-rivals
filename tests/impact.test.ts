import {test} from 'node:test'
import assert from 'node:assert/strict'
import {kick,force,type Contact} from '../src/impact'
import {Match,moveData} from '../src/combat'
import {Effects} from '../src/effects'
import {strikePoint} from '../src/fighter'
import {heroIds} from '../src/roster'

const blow:Contact={kind:'hit',target:1,move:'heavy',x:520,y:-90,damage:17,age:0,finish:false}

test('scaled heavy hits stay weighty while guard, parry, counter and KO differ',()=>{
  const light=force({...blow,move:'jab',damage:8})
  const medium=force({...blow,move:'cross',damage:9})
  const heavy=force({...blow,damage:8})
  assert.ok(light<medium&&medium<heavy)
  assert.ok(force({...blow,kind:'guard'})<force({...blow,kind:'parry'}))
  assert.ok(force({...blow,counter:true})>heavy)
  assert.ok(force({...blow,finish:true})>force({...blow,move:'nova'}))
  for(const kind of ['whiff','dodge','land','jump','charge'] as const)assert.equal(force({...blow,kind}),0)
})

test('kick mirrors both sides, tracks elevation, rebounds and settles exactly',()=>{
  const a=kick(blow,0,440)!
  const b=kick({...blow,target:0},0,440)!
  assert.equal(a.x,-b.x)
  assert.ok(a.x>0 && kick({...blow,kind:'parry'},0,440)!.x<0)
  assert.ok(kick(blow,-1.2,440)!.y<0)
  assert.ok(kick(blow,1.3,440)!.y>0)
  assert.ok(kick({...blow,age:6},0,440)!.x<0)
  assert.equal(kick({...blow,age:17,finish:true},0,440),undefined)
})

test('camera overscan covers all edges without pulling the head into the HUD',()=>{
  for(const [w,h] of [[568,320],[667,375],[844,390],[932,430]]){
    const height=960*h/w
    for(let age=0;age<=17;age++)for(let angle=-1.6;angle<=1.6;angle+=.1){
      const k=kick({...blow,age,finish:true},angle,height)
      if(!k)continue
      assert.ok(Math.abs(k.x)<=480*(k.scale-1))
      assert.ok(Math.abs(k.y)<=height*(k.scale-1)/2)
      assert.ok(height*(.5-.308*k.scale)+k.y>=height*.174-1e-6)
    }
  }
})

test('anchoring uses the actual limb and preserves the actor for all five builds',()=>{
  for(const hero of heroIds){
    const m=new Match({gear:'none',hero,rival:0,practice:true,drill:'idle'})
    for(const move of ['jab','heavy','uppercut','sweep','special','grab'] as const){
      const a=m.player,d=m.enemy
      a.enter('attack')
      a.move=move
      a.frame=moveData(a).startup
      const before=JSON.stringify(a)
      const tip=strikePoint(a,d,0,0)
      assert.equal(JSON.stringify(a),before)
      if(move==='grab'||move==='special'&&(hero==='reed'||hero==='seal')){
        assert.equal(tip,undefined)
        continue
      }
      assert.ok(tip&&Math.abs(tip.x-d.x)<42 && tip.y<=0 && tip.y>=-180,hero+' '+move)
      a.height=80
      const raised=strikePoint(a,d,0,0)!
      assert.ok(Math.abs(raised.y-tip.y+80)<.01)
      a.height=0
    }
  }
})

test('hitstop reaction survives KO, follows the arena origin and expires on reset',()=>{
  const fx=new Effects()
  fx.emit(blow)
  fx.emit({...blow,kind:'ko'})
  fx.align(20)
  assert.equal(blow.x,520)
  assert.equal(fx.reaction(1)?.x,500)
  assert.equal(fx.reaction(0),undefined)
  for(let n=0;n<16;n++)fx.advance()
  assert.equal(fx.reaction(1)?.finish,true)
  fx.reset()
  assert.equal(fx.reaction(1),undefined)
  fx.emit({...blow,kind:'parry'})
  assert.equal(fx.reaction(1)?.kind,'parry')
  assert.equal(fx.reaction(0)?.kind,'parry')
  for(let n=0;n<32;n++)fx.advance()
  assert.equal(fx.reaction(1),undefined)
})
