import {launch,phone,save} from './phone.mjs'
import {audit} from './audit.mjs'
const browser=await launch()
const screens=[]
try{
  for(const [w,h] of [[568,320],[844,390],[667,375],[932,430]]){
    const {page,tap,open,shot,end}=await phone(browser,w,h)
    await open()
    const check=async(name,...taps)=>{
      for(const t of taps)await tap(t)
      if([568,844].includes(w))await shot('dojo/'+w+'-'+name)
      screens.push(await audit(page,w+'-'+name))
    }
    await check('home')
    await check('roster','roster','see-titan')
    await check('seal','see-seal')
    await check('swift','see-swift')
    await check('arts','home','arts','art-slide')
    await check('equip','art-rush')
    await check('missions','home','missions','group-1','mission-six')
    for(const n of [0,2,3,4,5,6,7,8])await check('group'+n,'group-'+n)
    await check('guide','home','practice')
    await check('drills','drills')
    await check('practice','drill-grab','practice-go')
    if(w===568||w===844){
      await page.locator('[data-state=live]').waitFor()
      await tap('pause');await tap('home')
      const inset=w===568?34:59
      await page.addStyleTag({content:'#ui,#overlay{--left:'+inset+'px;--right:'+inset+'px;--bottom:21px}'})
      await check('safe-home')
      await check('safe-hero','roster','see-kite')
      await check('safe-seal','see-seal')
      await check('safe-skill','home','arts','art-slide')
      await check('safe-mission','home','missions','group-1','mission-low-air')
      await check('safe-fight','attempt')
    }
    await end()
    console.log('PASS',w,h)
  }
  save('dojo/layout',screens)
}finally{await browser.close()}
