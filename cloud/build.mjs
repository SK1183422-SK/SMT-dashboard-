// Assemble only the three role UIs, their shared business rules and a fictional fixture.
import {writeFileSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {examples} from '../approval/package.mjs'
import {read,out} from './assets.mjs'
function swap(src,from,to){
 const next=src.replace(from,()=>to)
 if(next===src)throw Error('Review adapter mismatch: '+String(from).slice(0,60))
 return next
}
function adapt(path,edits){
 let result=read(path).replaceAll('\r\n','\n')
 for(const [source,target] of edits)result=swap(result,source,target)
 return result
}
const staff=adapt('roles/app.js',[
 ["fetch(force?'/view':'/view?v='","fetch(force?'view':'view?v='"],
 ["fetch('/change'","fetch('change'"],
 ["if(!res.ok)throw Error('Could not refresh the dashboard.')","if(res.status===401){location.replace('/');return}\n if(!res.ok)throw Error('Could not refresh the dashboard.')"],
 [/\$\{\['client','manager','founder','office'\].*?\.join\(''\)\}/,`\${showcaseMode?'':editPublicLink()}<a href="/">Review sign-in \${ic('up',14)}</a><a href="/" data-cmd="logout">Sign out \${ic('next',14)}</a>`],
 ["if(op==='nav')go(+id)","if(op==='logout'){e.preventDefault();fetch('logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).then(()=>location.replace('/'));return}\n if(op==='nav')go(+id)"]
])
const portal=adapt('client/portal.js',[
 [/const embed=.*\n/,"const embed=false,officeOrigin=location.origin\n"],
 ["fetch('/client-action',","fetch(location.pathname+'client-action'+location.search,"],
 ['const out=await r.json()', "if(r.status===401){location.replace('/');throw Error('Sign in again.')}\n const out=await r.json()"],
 [/const founderPreview=.*\nconst sample=.*\n/,"const founderPreview=document.documentElement.dataset.preview==='yes'\n"],
 ['CLIENT PORTAL</div><h2>Welcome back.', 'PRIVATE REVIEW</div><h2>Welcome back.'],
 ['Review content, track ad spend and download invoices in one place.', 'Enter the key from SetMyTrend to open your dashboard.'],
 [/<div class="sample-buttons">[\s\S]*?<\/small><\/section>/,`<form id="signin">
 <label>Access key<input name="key" autocomplete="current-password" spellcheck="false" type="password" required maxlength="100" placeholder="Your private review key"></label>
 <button type="submit" class="primary wide">Open dashboard \${icon('go')}</button>
 <div class="error" role="alert">\${h(message)}</div>
 </form><small>Fictional client data. Use only the key assigned to you.</small></section>`],
 [/async function signIn\(code\)[\s\S]*?\n}\n/,`async function enter(key,otp){
 const res=await fetch('/enter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:key.trim(),otp})})
 const result=await res.json()
 if(!res.ok)throw Error(result.error||'Sign-in failed.')
 if(result.challenge){factorForm(result);return}
 location.replace(result.path)
}
`],
 [/    case 'sample':\{[\s\S]*?    case 'filter':/,"    case 'filter':"],
 ["case 'logout':await request({op:'logout',session});login();break","case 'logout':await request({op:'logout'});location.replace('/');break"],
 ["'Switch contact'","'Sign out'"],
 [/     if\(ticket\)[\s\S]*?\n     }\n/,"     await enter(v.key)\n"],
 [/async function start\(\)[\s\S]*?start\(\)\s*$/,`async function start(){
 const key=new URLSearchParams(location.hash.slice(1)).get('access')
 if(key){
   history.replaceState(null,'',location.pathname)
   try{await enter(key)}catch(e){login(e.message)}
   return
 }
 brand=document.documentElement.dataset.brand
 if(!brand){login();return}
 session='signed-in'
 section=location.hash==='#performance'?5:founderPreview&&location.hash==='#billing'?4:0
 await refresh(true)
}
start()`]
]).replaceAll('Local demo','Cloudflare review')
   .replaceAll('Raise requests from the founder dashboard.','Manage requests from the staff dashboard.')
   .replaceAll('Send internal requests from Clients on the founder dashboard.','Return to Clients to manage requests.')
   .replaceAll('To raise an internal request, select this post on the founder’s Clients tab.','Return to Clients to manage this post.')
const scripts={'/app.js':staff+'\n'+read('cloud/directory.js'),'/portal.js':portal+'\n'+read('cloud/factor.js')}
for(const js of Object.values(scripts))new Function(js)
const staffHtml=read('roles/index.html')
const portalHtml=read('client/index.html').replace('<html lang="en-IN">','<html lang="en-IN" data-brand="__BRAND__" data-preview="__PREVIEW__" data-studio="yes">')
const manifest=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8'))
const sqlText={schema:read('fixtures/schema.sql'),sample:read('fixtures/sample.sql'),workspace:read('fixtures/workspace.sql')}
const scriptsData=JSON.stringify({staffHtml,portalHtml,employeeHtml:read('cloud/employee.html'),manifest,scripts})
const fixture=examples().fixture
if(!fixture.contacts.every(c=>c.email.endsWith('@example.test')))throw Error('Unexpected fixture')
const functions=['approval/model.mjs','workspace.mjs','roles/insights.mjs','roles/channels.mjs','roles/planning.mjs','roles/data.mjs','cloud/share.mjs','cloud/people.mjs','cloud/delivery.mjs','cloud/ranges.mjs','cloud/reports.mjs','cloud/sources.mjs'].map(path=>read(path)
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const bundle=[
 'const {staffHtml,portalHtml,employeeHtml,manifest,scripts}='+scriptsData+';',
 'const sqlText='+JSON.stringify(sqlText)+',sql=name=>sqlText[name];',
 'const randomUUID=()=>crypto.randomUUID();',
 'const examples=()=>({fixture:'+JSON.stringify(fixture)+'});',
 "const OTPAuth=(()=>{const exports={},module={exports};\n"+read('node_modules/otpauth/dist/otpauth.umd.min.js')+"\nreturn exports})();",
 functions,
 read('cloud/worker.mjs')
].join('\n')
writeFileSync(join(out,'worker.mjs'),bundle)
console.log('Cloud worker ready, '+Buffer.byteLength(bundle)+' bytes')
