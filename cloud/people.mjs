// Private review only. Never put credentials or the directory into a workspace snapshot.
function accessTables(db){
 db.exec(`CREATE TABLE IF NOT EXISTS studio_people(
   id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, audience TEXT NOT NULL,
   active INTEGER NOT NULL DEFAULT 1, code TEXT UNIQUE, expires INTEGER, challenge TEXT UNIQUE,
   factor TEXT, enrolled INTEGER DEFAULT 0, failures INTEGER DEFAULT 0,
   last_step INTEGER DEFAULT -1, signed_in INTEGER, revision INTEGER DEFAULT 1
 )`)
 db.exec('CREATE TABLE IF NOT EXISTS studio_identity(token TEXT PRIMARY KEY, person TEXT NOT NULL)')
 db.exec('CREATE TABLE IF NOT EXISTS studio_paused(audience TEXT PRIMARY KEY)')
 db.exec('CREATE TRIGGER IF NOT EXISTS forget_identity AFTER DELETE ON studio_sessions BEGIN DELETE FROM studio_identity WHERE token=OLD.token; END')
}
function identity(db,hash){
 return db.exec('SELECT p.email FROM studio_people p JOIN studio_identity i ON i.person=p.id WHERE i.token=?',hash).toArray()[0]?.email
}
function directory(db){
 const people=db.exec(`SELECT id,email,audience,active,enrolled,signed_in,revision,CASE WHEN failures<5 THEN expires ELSE NULL END AS expires,
   (SELECT COUNT(*) FROM studio_identity i JOIN studio_sessions s ON i.token=s.token WHERE i.person=p.id AND s.expires>?) AS sessions
   FROM studio_people p ORDER BY active DESC,email`,Date.now()).toArray()
 return {people,paused:db.exec('SELECT audience FROM studio_paused').toArray().map(r=>r.audience)}
}
async function changeAccess(studio,input){
 const db=studio.db,{op,id,audience}=input
 const key=secret().slice(0,32),digest=toHex(await sha(key)),until=Date.now()+600000
 const current=typeof id==='string'&&db.exec('SELECT * FROM studio_people WHERE id=?',id).toArray()[0]
 const email=typeof input.email==='string'?input.email.trim().toLowerCase():''
 if(op==='invite'){
   if((!validIds.includes(audience)&&!employeeIds.includes(audience))||email.length>150||!/^[-a-z0-9._+]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))return error('Choose a role and enter a valid email address.')
   if(db.exec('SELECT 1 FROM studio_people WHERE email=?',email).toArray().length)return error('This address already has a profile. Use its access controls.',409)
   if(db.exec('SELECT count(*) AS n FROM studio_people').toArray()[0].n>=200)return error('This review workspace supports 200 profiles.')
 }else if(['pause','resume'].includes(op)){
   if(![...brands,'manager'].includes(audience))return error('Choose a client or the manager role.')
 }else if(!['revoke','issue','restore','reset'].includes(op)||!current||current.revision!==input.revision||!!current.active===(op==='restore')||(op==='reset'&&!staffAccount(current.audience))){
   return error('Access has changed. Refresh and try again.',409)
 }
 const target=op==='invite'?email:['pause','resume'].includes(op)?audience:current.email
 const scope=['pause','resume','invite'].includes(op)?audience:current.audience
 const action={invite:'invited',issue:'issued code for',revoke:'revoked',restore:'restored',reset:'reset authenticator for',pause:'paused shared key for',resume:'resumed shared key for'}[op]
 studio.ctx.storage.transactionSync(()=>{
   if(op==='invite'){
     db.exec('INSERT INTO studio_people(id,email,audience,code,expires) VALUES (?,?,?,?,?)',crypto.randomUUID(),email,audience,digest,until)
   }else if(op==='pause'){
     db.exec('INSERT OR IGNORE INTO studio_paused VALUES (?)',scope)
     db.exec('DELETE FROM studio_sessions WHERE audience=? AND token NOT IN (SELECT token FROM studio_identity)',scope)
   }else if(op==='resume'){
     db.exec('DELETE FROM studio_paused WHERE audience=?',scope)
   }else{
     db.exec('DELETE FROM studio_sessions WHERE token IN (SELECT token FROM studio_identity WHERE person=?)',id)
     db.exec(`UPDATE studio_people SET active=?,code=?,expires=?,challenge=NULL,failures=0,revision=revision+1 WHERE id=?`,
       op==='revoke'?0:1,op==='revoke'?null:digest,op==='revoke'?null:until,id)
     if(op!=='issue')db.exec('UPDATE studio_people SET factor=NULL,enrolled=0,last_step=-1 WHERE id=?',id)
   }
   logPlanAction(studio.extra,'Owner',action+' '+target,brands.includes(scope)?scope:null)
   studio.notify()
 })
 return json(['issue','reset','invite','restore'].includes(op)?{key,until}:{ok:true})
}
async function personalLogin(studio,digest,otp){
 const db=studio.db,now=Date.now(),verify=otp!==undefined
 const deny=()=>error(verify?'Invalid or expired code. After five attempts, request a new sign-in code.':'Check your access key or request a fresh code.',403)
 const p=db.exec('SELECT * FROM studio_people WHERE active=1 AND '+(verify?'challenge':'code')+'=? AND expires>? AND failures<5',digest,now).toArray()[0]
 if(!p)return deny()
 const staff=staffAccount(p.audience)
 if(staff&&!verify){
   // Burn the invitation before disclosing first-time setup. A retry needs a fresh code.
   const challenge=secret().slice(0,32)
   const factor=p.enrolled?p.factor:new OTPAuth.Secret({size:20}).base32
   db.exec('UPDATE studio_people SET code=NULL,challenge=?,factor=? WHERE id=?',toHex(await sha(challenge)),factor,p.id)
   return json({challenge,setup:p.enrolled?undefined:factor})
 }
 let step=-1
 if(staff){
   const authenticator=new OTPAuth.TOTP({secret:OTPAuth.Secret.fromBase32(p.factor)})
   const delta=typeof otp==='string'&&/^\d{6}$/.test(otp)?authenticator.validate({token:otp,timestamp:now,window:1}):null
   step=Math.floor(now/30000)+delta
   if(delta===null||step<=p.last_step){
     db.exec('UPDATE studio_people SET failures=failures+1 WHERE id=?',p.id)
     return deny()
   }
 }
 db.exec('UPDATE studio_people SET signed_in=?,expires=NULL,challenge=NULL,code=NULL,enrolled=?,last_step=? WHERE id=?',now,staff?1:0,step,p.id)
 if(staff){
   await studio.load()
   // Refresh the private directory without attributing a visit to a client.
   logPlanAction(studio.extra,p.email,'staffSignIn',null)
   studio.notify()
 }
 return studio.issueSession(p.audience,p.id)
}
