import {mkdirSync,writeFileSync} from 'node:fs'
import {campaignRun} from '../tests/campaign-play.ts'
const output=process.env.INK_EVIDENCE||'.cache/evidence'
mkdirSync(output,{recursive:true})
for(const seed of [71,314,2027]){
 const result=campaignRun(seed)
 console.log(result.summary)
 writeFileSync(output+'/playthrough-'+seed+'.json',JSON.stringify(result,null,2)+'\n')
}
