// Generate private review material locally for a new deployment.
import {createHash,randomBytes} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {out} from './assets.mjs'
const target=join(out,'private')
mkdirSync(target,{recursive:true,mode:0o700})
const file=join(target,'review-keys.json')
const names={founder:'Founder / CEO',manager:'Manager',oak:'Oak & Linen',drift:'Drift Coffee',cove:'Cove Studio',moss:'Moss Garden'}
const address=new URL(process.argv[2]||'about:blank')
if(address.protocol!=='https:'||address.username||address.password||address.pathname!=='/'||address.search||address.hash)throw Error('Supply an HTTPS origin for your own review deployment.')
const url=address.origin+'/'
if(!existsSync(file))writeFileSync(file,JSON.stringify(Object.fromEntries(Object.keys(names).map(id=>[id,randomBytes(24).toString('base64url')]))),{mode:0o600,flag:'wx'})
const secrets=JSON.parse(readFileSync(file,'utf8'))
if(Object.keys(names).some(k=>!/^[a-zA-Z0-9_-]{32}$/.test(secrets[k])))throw Error('Invalid review key file')
const hashes=Object.fromEntries(Object.keys(names).map(k=>[k,createHash('sha256').update(secrets[k]).digest('hex')]))
writeFileSync(join(out,'access-hashes.json'),JSON.stringify(hashes))
const cards=Object.entries(names).map(([id,label])=>`<article><div><small>${id==='founder'||id==='manager'?'STAFF':'CLIENT'}</small><h2>${label.replace('&','&amp;')}</h2></div><a href="${url}#access=${secrets[id]}" rel="noreferrer" target="_blank">Open dashboard ↗</a><details><summary>Show access key</summary><code>${secrets[id]}</code></details></article>`).join('')
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><title>SetMyTrend · Private review links</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><style>*{box-sizing:border-box}body{font:16px/1.55 system-ui;color:#1a191b;background:#f6f5f1;margin:6vh auto 50px;width:min(92%,925px)}header,small{font-weight:700;letter-spacing:.1em;font-size:12px}h1{font-size:clamp(35px,6vw,65px);line-height:1;letter-spacing:-.07em;margin:28px 0 18px}span{color:#d65370}p{color:#56505a;max-width:70ch}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(325px,100%),1fr));gap:16px;margin-top:35px}article{background:white;border-radius:20px;padding:23px;border:1px solid #eae8e4}article:first-child{background:#ffdfdc}article:nth-child(2){background:#e9e6ff}h2{letter-spacing:-.045em;margin:1px 0 16px}a{display:inline-block;color:#fff;background:#201e21;border-radius:50px;text-decoration:none;font-size:14px;padding:10px 17px;font-weight:650}details{font-size:14px;margin-top:16px}summary{cursor:pointer;color:#514c56}code{display:block;margin-top:10px;font-size:14px;overflow-wrap:anywhere;user-select:all}</style>
<header>SET<span>MY</span>TREND &nbsp; / &nbsp; PRIVATE REVIEW</header><h1>Dashboard access<span>.</span></h1>
<p>Use a button to sign in on Cloudflare. Each link grants access to the named dashboard. Keep this file private. Share only the individual key for the intended reviewer.</p>
<main>${cards}</main><p>Sample data only. Sessions expire in 8 hours. To use another device, open ${url} and enter the corresponding key.</p></html>`
writeFileSync(join(target,'Review access.html'),page,{mode:0o600})
console.log('Local review launcher saved in '+target)
