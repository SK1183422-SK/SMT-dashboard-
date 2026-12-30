// The build embeds the shared UI, fixture and domain modules above this entry point.
import {DurableObject} from 'cloudflare:workers'
const brands=['oak','drift','cove','moss']
const roles=['manager','founder']
const validIds=[...roles,...brands]
const toHex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('')
const sha=value=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
const secret=()=>toHex(crypto.getRandomValues(new Uint8Array(32)))
const home=id=>employeeIds.includes(id)?'/employee/'+id.slice(9)+'/':roles.includes(id)?'/'+id+'/':'/client/'+id+'/'
const cookie=(id,token,duration=28800)=>'__Host-smt-'+id+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+duration
const json=(data,status=200,headers={})=>Response.json(data,{status,headers})
const error=(message,status=400)=>json({error:message},status)
const expired=()=>error('Sign in again with your review key.',401)
const html=value=>new Response(value,{headers:{'Content-Type':'text/html; charset=utf-8'}})
const portal=(id='',preview=false)=>html(portalHtml.replace('__BRAND__',id).replace('__PREVIEW__',preview?'yes':'no'))
const entry=()=>portal()
function route(path){
 const employee=path.match(/^\/employee\/([a-z]+)\/(view|logout)?$/)
 if(employee&&employeeIds.includes('employee-'+employee[1]))return {id:'employee-'+employee[1],op:employee[2]||''}
 const m=path.match(/^\/(manager|founder)\/(preview\/)?(view|change|client-action|people|logout)?$/)
 if(m)return {id:m[1],preview:!!m[2],op:m[3]||''}
 const c=path.match(/^\/client\/(oak|drift|cove|moss)\/(client-action)?$/)
 return c?{id:c[1],preview:false,op:c[2]||''}:null
}
function withHeaders(response){
 const out=new Response(response.body,response)
 out.headers.set('Cache-Control','private, no-store')
 out.headers.set('X-Robots-Tag','noindex, nofollow, noarchive')
 out.headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
 out.headers.set('X-Content-Type-Options','nosniff')
 out.headers.set('Referrer-Policy','no-referrer')
 out.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 return out
}
function sqlite(storage){
 const {sql}=storage
 return {
   prepare(query){
     return {params:[],bind(...args){this.params=args;return this},
       all(){return {results:sql.exec(query,...this.params).toArray()}},
       first(){return sql.exec(query,...this.params).toArray()[0]||null},
       run(){sql.exec(query,...this.params)}}
   },
   batch(steps){storage.transactionSync(()=>{for(const item of steps)item.run()})}
 }
}
export class Studio extends DurableObject {
 constructor(ctx,env){
   super(ctx,env)
   this.db=ctx.storage.sql
   this.clients=new Map()
   this.db.exec('CREATE TABLE IF NOT EXISTS studio_sessions (token TEXT PRIMARY KEY, audience TEXT NOT NULL, expires INTEGER NOT NULL)')
   accessTables(this.db)
   this.db.exec('CREATE TABLE IF NOT EXISTS studio_periods(brand TEXT,channel TEXT,starting TEXT,ending TEXT,account TEXT,payload TEXT,PRIMARY KEY(brand,channel,starting,ending))')
   this.db.exec('CREATE TABLE IF NOT EXISTS studio_reports(brand TEXT,channel TEXT,ending TEXT,account TEXT,payload TEXT,PRIMARY KEY(brand,channel,ending))')
   this.db.exec('CREATE TABLE IF NOT EXISTS studio_state (id INTEGER PRIMARY KEY, state TEXT NOT NULL, extra TEXT NOT NULL)')
 }
 async load(){
   if(this.api)return
   const api=createWorkspace(),adapter=sqlite(this.ctx.storage)
   const saved=this.db.exec('SELECT state,extra FROM studio_state WHERE id=1').toArray()[0]
   if(saved){
     this.extra=JSON.parse(saved.extra)
     await api.attach(adapter,JSON.parse(saved.state))
   }else{
     await api.initialize(adapter)
     this.extra=await seed(api)
   }
   this.api=api
   api.observe(id=>this.notify(id))
   if(!saved)this.notify()
 }
 // dispatch serializes actions. Write each audit entry with its successful state change.
 async audited(actor,op,brand,apply){
   this.pendingAudit=[actor,op,brands.includes(brand)?brand:null]
   try{return await apply()}finally{this.pendingAudit=null}
 }
 notify(id){
   const extra=this.extra
   if(id)extra.visits.push({client:id,at:Date.now()})
   if(!id&&this.pendingAudit){
     logPlanAction(extra,...this.pendingAudit)
     this.pendingAudit=null
   }
   extra.version++
   if(!id)extra.revision=extra.version
   const {state}=this.api.snapshot()
   holdChanged(extra,state)
   adSnapshot(state,extra)
   for(const task of state.tasks)if(task.done)extra.completed[task.id]??=date()
   this.db.exec('INSERT OR REPLACE INTO studio_state (id,state,extra) VALUES(1,?,?)',JSON.stringify(state),JSON.stringify(extra))
 }
 async enter(key,otp){
   if(typeof key!=='string'||key.length!==32)return error('Check your private review key.',403)
   const hashes=JSON.parse(this.env.REVIEW_HASHES)
   const digest=await sha(key)
   let id
   for(const name of validIds){
     const stored=Uint8Array.from(hashes[name].match(/../g),x=>parseInt(x,16))
     if(crypto.subtle.timingSafeEqual(digest,stored))id=name
   }
   if(!id)return personalLogin(this,toHex(digest),otp)
   if(this.db.exec('SELECT 1 FROM studio_paused WHERE audience=?',id).toArray().length)return error('This shared key is paused. Request a personal code.',403)
   return this.issueSession(id)
 }
 async issueSession(id,person){
   await this.load()
   if(brands.includes(id)){
     if(!this.api.snapshot().state.contacts.some(c=>c.id===id&&c.enabled))return expired()
     this.notify(id)
   }
   const token=secret(),hash=toHex(await sha(token))
   this.db.exec('DELETE FROM studio_sessions WHERE expires<=?',Date.now())
   this.db.exec('INSERT INTO studio_sessions VALUES (?,?,?)',hash,id,Date.now()+28800000)
   if(person)this.db.exec('INSERT INTO studio_identity VALUES (?,?)',hash,person)
   return json({path:home(id)},200,{'Set-Cookie':cookie(id,token)})
 }
 async validate(header,id){
   const token=header.match(new RegExp('(?:^|;\\s*)__Host-smt-'+id+'=([a-f0-9]{64})(?:;|$)'))?.[1]
   if(!token)return
   const hash=toHex(await sha(token))
   if(this.db.exec('SELECT 1 FROM studio_sessions WHERE token=? AND audience=? AND expires>?',hash,id,Date.now()).toArray().length)return hash
 }
 async canEditDemo(header,role){
   return roles.includes(role)&&!!(await this.validate(header,role))
 }
 async showcaseView(role,brand,probe){
   return this.ctx.blockConcurrencyWhile(async()=>{
     await this.load()
     if(role==='employee')return this.employeeView('arjun',true)
     if(role==='client')return this.clientAction(brand,true,{op:'view'},true)
     if(!roles.includes(role))return error('Unavailable.',403)
     const minute=Math.floor(Date.now()/60000)
     if(probe.version===String(this.extra.version)&&probe.day===date()&&probe.minute===String(minute))return json({unchanged:true})
     const links={client:'/demo/client',manager:'/demo/manager/',founder:'/demo/founder/'}
     const view=overview(this.api.snapshot(),this.extra,role)
     if(role==='manager')view.reports=managerReportsFor(this,view,true)
     return json({...view,links,minute})
   })
 }
 async showcaseEdit(role,input){
   if(['mapAccounts','importAds','queueDelivery','holdDelivery','fetchReport','saveReport'].includes(input.op))return error('Use the private review for account setup.',403)
   return this.ctx.blockConcurrencyWhile(async()=>{
     if(!roles.includes(role))return error('Unavailable.',403)
     await this.load()
     try{
       await this.audited(role,input.op,input.brand,()=>change(this.api,this.extra,role,input,()=>this.notify()))
       return json({ok:true})
     }catch(e){
       if(/SQLITE|SQL error|constraint failed|internal error/i.test(e.message))return error('Demo storage is temporarily unavailable.',503)
       return error(e.message)
     }
   })
 }
 async canSeeMedia(header,path){
   // The only preview files are the sample creatives for the selected brand.
   for(const id of validIds){
     if(!(await this.validate(header,id)))continue
     if(roles.includes(id))return true
     await this.load()
     if(this.api.snapshot().state.brands[id]?.posts.some(p=>!['published','draft'].includes(p.state)&&[p,...(p.versions||[])].some(v=>['.webm','.png'].some(ext=>'/preview/'+v.art+ext===path))))return true
   }
   return false
 }
 async clientAction(id,preview,input,showcase=false,email){
   // Never accept a browser-supplied identity, login ticket or preview mode.
   if(!brands.includes(id)||!['view','feedback','approve'].includes(input.op))return error('Unavailable.',403)
   if(preview&&input.op!=='view')return error('This preview is read-only.',403)
   const current=this.api.snapshot().state
   const contact=current.contacts.find(c=>c.enabled&&c.id===id)
   if(!contact)return expired()
   const key=(preview?'staff:':'client:')+id
   if(!this.clients.has(key)){
     const challenge=await this.api.action({op:'code',email:contact.email})
     // Portal adoption is counted only on an actual Cloudflare sign-in.
     const user=await this.api.action({op:'login',...challenge,preview:preview?'founder':true})
     this.clients.set(key,user.session)
   }
   const {op,id:post,version,message,mark}=input
   const apply=()=>this.api.action({op,id:post,version,message,mark,session:this.clients.get(key)})
   const result=op==='view'?await apply():await this.audited(email||'client',op,id,apply)
   if(op==='view'){
     const media={}
     for(const p of result.posts.flatMap(p=>[p,...(p.versions||[])]))for(const ext of ['.png','.webm']){
       const file=p.art+ext,path='/preview/'+file
       if(Object.hasOwn(manifest,path))media[file]=(showcase?'/demo':'')+path
     }
     if(email)result.email=email
     result.media=media
     result.tools=clientTools(this.extra,result)
     const own=overview(this.api.snapshot(),this.extra,'manager').clients.find(c=>c.id===id)
     if(own)result.reports=[reportBundle(this,own,false,showcase)]
   }
   return json(result)
 }
 employeeView(person,showcase=false){
   const view=overview(this.api.snapshot(),this.extra,'manager')
   const assignedIds=new Set(this.api.snapshot().tables.client_memberships.filter(m=>m.staff===person).map(m=>m.client))
   const assigned=view.clients.filter(c=>assignedIds.has(c.id)&&c.person===person&&c.enabled)
   return json({version:view.version,reports:assigned.map(c=>reportBundle(this,c,false,showcase))})
 }
 async handle(url,header,input){
   const u=new URL(url),path=u.pathname
   if(path==='/enter'&&input)return this.enter(input.key,input.otp)
   const match=route(path)
   if(!match)return error('Not found.',404)
   const {id,op,preview}=match
   const hash=await this.validate(header,id)
   if(!hash)return !op&&!input?entry():expired()
   if(input&&(op==='logout'||op==='client-action'&&input.op==='logout')&&!preview){
     this.db.exec('DELETE FROM studio_sessions WHERE token=?',hash)
     return json({},200,{'Set-Cookie':cookie(id,'',0)})
   }
   const staff=roles.includes(id)
   const client=preview?u.searchParams.get('demo'):id
   await this.load()
   const email=identity(this.db,hash)
   if(employeeIds.includes(id)){
     if(!email||input)return error('This account has read-only access.',403)
     return op==='view'?this.employeeView(id.slice(9)):html(employeeHtml)
   }
   const owner=id==='founder'&&!email&&!preview
   if(op==='people'&&input)return owner?changeAccess(this,input):error('Only the workspace owner can manage access.',403)
   if(preview||!staff){
     if(!brands.includes(client))return error('Select a client from your dashboard.',400)
     if(!input&&!op)return portal(client,preview)
     if(op==='client-action'&&input)return this.clientAction(client,preview,input,false,preview?undefined:email)
   }else{
     if(!input&&!op)return html(staffHtml.replaceAll('__ROLE__',id))
     if(!input&&op==='view'){
       const minute=Math.floor(Date.now()/60000)
       if(u.searchParams.get('v')===String(this.extra.version)&&u.searchParams.get('day')===date()&&u.searchParams.get('minute')===String(minute))return json({unchanged:true})
       const links={client:'/'+id+'/preview',manager:'/manager/',founder:'/founder/'}
       const view=overview(this.api.snapshot(),this.extra,id)
       if(id==='manager')view.reports=managerReportsFor(this,view)
       return json({...view,links,minute,deliveries:this.extra.deliveries||[],access:owner?directory(this.db):undefined})
     }
     if(input&&op==='change'){
       if(['saveReport','fetchReport'].includes(input.op))return id==='manager'?saveReport(this,input,email||id):error('Manager access required.',403)
       await this.audited(email||id,input.op,input.brand,()=>id==='manager'&&['queueDelivery','holdDelivery'].includes(input.op)?
         editDelivery(this,input):change(this.api,this.extra,id,input,()=>this.notify()))
       return json({ok:true})
     }
   }
   return error('Unavailable.',405)
 }
 async alarm(){
   await this.ctx.blockConcurrencyWhile(async()=>{
     await this.load()
     await rehearseDue(this)
   })
 }
 async dispatch(url,header,payload){
   return this.ctx.blockConcurrencyWhile(async()=>{
     try{return await this.handle(url,header,payload)}
     catch(e){
       if(!this.api||/SQLITE|SQL error|no such table|constraint failed|internal error/i.test(e.message))return error('Dashboard storage is temporarily unavailable.',503)
       return error(e.message)
     }
   })
 }
}
async function handle(request,env){
 const u=new URL(request.url),path=u.pathname,method=request.method
 if(!['GET','HEAD','POST'].includes(method))return error('Unavailable.',405)
 const header=request.headers.get('Cookie')||''
 const studio=env.STUDIO.getByName('smt-review-v1')
 let data=null
 if(method==='POST'){
   if(request.headers.get('Origin')!==u.origin||request.headers.get('Content-Type')!=='application/json')return error('Open the dashboard to continue.',403)
   const limit=path==='/manager/change'?65536:12000
   if(!request.body||Number(request.headers.get('Content-Length')||0)>limit)return error('Check your entry.',413)
   const reader=request.body.getReader(),decoder=new TextDecoder()
   let size=0,body=''
   for(;;){
     const {value,done}=await reader.read()
     if(done)break
     if((size+=value.byteLength)>limit){await reader.cancel();return error('Check your entry.',413)}
     body+=decoder.decode(value,{stream:true})
   }
   try{data=JSON.parse(body+decoder.decode())}catch{return error('Invalid entry.')}
   if(!data||typeof data!=='object'||Array.isArray(data))return error('Invalid entry.')
 }else{
   if(['/', '/client/', '/client'].includes(path))return entry()
   if(path==='/ceo'||path==='/ceo/')return Response.redirect(u.origin+'/founder/',302)
   if(['/founder','/manager'].includes(path))return Response.redirect(u.origin+path+'/',302)
   if(Object.hasOwn(scripts,path))return new Response(scripts[path],{headers:{'Content-Type':'text/javascript; charset=utf-8'}})
   if(Object.hasOwn(manifest,path)){
     if(path.startsWith('/preview/')&&!(await studio.canSeeMedia(header,path)))return expired()
     return env.ASSETS.fetch(request)
   }
 }
 if(path==='/demo'||path.startsWith('/demo/'))return showcase(request,env,u,header,data)
 return studio.dispatch(request.url,header,data)
}
export default {async fetch(req,env){
 try{return withHeaders(await handle(req,env))}
 catch{return withHeaders(error('Please retry in a moment.',503))}
}}
