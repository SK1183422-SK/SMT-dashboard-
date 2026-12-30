import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,dirname,extname} from 'node:path'
import {root} from '../paths.mjs'
export const out=join(root,'runtime','cloud')
export const assets=join(out,'assets')
export const read=f=>readFileSync(join(root,f),'utf8')
const types={'.js':'text/javascript','.png':'image/png','.webm':'video/webm','.mp4':'video/mp4','.webp':'image/webp','.woff2':'font/woff2','.css':'text/css','.svg':'image/svg+xml'}
const manifest={}
function asset(path,src){
 const raw=typeof src==='string'?Buffer.from(src):src
 const type=types[extname(path)]
 if(!type)throw Error('Bad asset type')
 const dest=join(assets,path)
 mkdirSync(dirname(dest),{recursive:true})
 writeFileSync(dest,raw)
 manifest[path]={hash:createHash('sha256').update(raw).update(extname(path)).digest('hex').slice(0,32),size:raw.length,type}
}
function file(path,src){asset(path,readFileSync(join(root,src)))}
const media='node_modules/@fontsource-variable/'
file('/media/dm.woff2',media+'dm-sans/files/dm-sans-latin-wght-normal.woff2')
file('/media/manrope.woff2',media+'manrope/files/manrope-latin-wght-normal.woff2')
file('/media/smt.svg','client/media/agency.svg')
file('/media/winter.png','client/media/winter.png')
file('/media/film.webp','client/media/reelmark.webp')
file('/media/film.mp4','client/media/reelmark.mp4')
for(const name of ['weave.png','weave.webm','linen.png','studio.png','coffee.png','coffee.webm','brew.png'])file('/preview/'+name,'public/'+name)
asset('/performance.js',read('cloud/ranges.mjs').replace(/^export /gm,'')+'\n;\n'+read('cloud/performance.js'))
file('/performance.css','cloud/performance.css')
file('/report-pdf.js','cloud/report-pdf.mjs')
file('/showcase.css','cloud/showcase.css')
file('/vendor/pdf-lib.js','node_modules/pdf-lib/dist/pdf-lib.min.js')
for(const name of ['vendor/typed.umd.js','opening.js','downloads.js','review.js','portal.css'])file('/'+name,'client/'+name)
for(const name of ['focus.js','planning.js','style.css'])file('/'+name,'roles/'+name)
writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest))
console.log(Object.keys(manifest).length+' reviewed media and UI assets')
