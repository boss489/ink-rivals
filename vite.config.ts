import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,relative} from 'node:path'
import {defineConfig} from 'vite'

const digest=(data:Buffer|string)=>createHash('sha256').update(data)
export default defineConfig({
  base:'/ink-rivals/',server:{host:'127.0.0.1'},preview:{host:'127.0.0.1'},
  plugins:[{
    name:'ink-offline',apply:'build',
    // Vite has copied public/ and written the final HTML and hashed bundles.
    writeBundle({dir}){
      if(!dir)throw new Error('Missing build directory')
      const files=readdirSync(dir,{recursive:true,withFileTypes:true})
        .filter(file=>file.isFile())
        .map(file=>relative(dir,join(file.parentPath,file.name)).replaceAll('\\','/'))
        .filter(path=>path!=='sw.js').sort()
      const assets=files.map(path=>[path,'sha256-'+digest(readFileSync(join(dir,path))).digest('base64')])
      const source='const assets = '+JSON.stringify(assets,null,2)+'\n'+readFileSync('src/worker.js','utf8')
      const revision=digest(source).digest('hex')
      writeFileSync(join(dir,'sw.js'),"const revision = '"+revision+"'\n"+source)
    }
  }]
})
