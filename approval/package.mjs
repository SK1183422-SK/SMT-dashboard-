import {readFileSync} from 'node:fs'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
// The demo shifts all dates in the sample to the current day in India.
export function examples(){return {fixture:JSON.parse(read('../fixtures/brands.json'))}}
export function page(fixture,mode='solo'){
  const standalone=mode==='solo'
  const assets={}
  if(standalone)for(const name of ['weave.png','weave.webm','linen.png','studio.png','coffee.png','coffee.webm','brew.png']){
    const type=name.endsWith('png')?'image/png':'video/webm'
    assets[name]='data:'+type+';base64,'+readFileSync(new URL('../public/'+name,import.meta.url)).toString('base64')
  }
  const css=read('../public/ui.css').replace(/@font-face\{[^}]+\}/g,'')+read('style.css')
  const seed=JSON.stringify(fixture).replaceAll('<','\\u003c')
  const driver=standalone?read('model.mjs').replace('export function','function')+
    '\nconst sim=createDemo('+seed+');async function request(payload,staff){return sim.run(payload,staff)}':
    read('bridge.js')
  let html=read('shell.html').replace('/*STYLES*/',()=>css)
    .replace('/*ASSETS*/',()=> 'const assets='+JSON.stringify(assets)+';')
    .replace('/*APP*/',()=> 'const mode='+JSON.stringify(mode)+';\n'+driver+'\n'+[read('demo.js'),read('finance.js'),read('actions.js')].join('\n'))
  if(!standalone)html=html.replace("connect-src 'none'","connect-src 'self'")
  if(standalone&&/https?:\/\/|\bfetch\(|XMLHttpRequest|WebSocket|@import|\b(?:src|href)="\//i.test(html))throw Error('Unexpected network dependency.')
  return html
}
