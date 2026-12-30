const accessName=id=>id.startsWith('employee-')?'Employee · '+person(id.slice(9)):find(id)?.name||({founder:'Founder',manager:'Manager'})[id]
const accessButton=(op,id,label)=>btn('access:'+op+':'+id,label,'outline mini')
function peopleView(){
 const {people,paused}=state.access
 const rows=people.map(p=>{
   const staff=['manager','founder'].includes(p.audience)||p.audience.startsWith('employee-')
   const pending=p.expires>Date.now()
   return [brief(p.email,accessName(p.audience)),tag(!p.active?'Revoked':pending?'Code issued':p.sessions?'Signed in':'Signed out',!p.active?'s2':p.sessions?'s3':'s1'),
     staff?(p.enrolled?'Enrolled':p.active?'Setup required':'—'):'Client',p.signed_in?when(p.signed_in):'Never',
     `<div class="tools">${p.active?accessButton('issue',p.id,'New code')+(p.enrolled?accessButton('reset',p.id,'Reset MFA'):'')+accessButton('revoke',p.id,'Revoke'):accessButton('restore',p.id,'Restore')}</div>`]
 })
 const shared=['manager',...state.clients.map(c=>c.id)].map(id=>{
   const off=paused.includes(id)
   return [h(accessName(id)),tag(off?'Paused':'Enabled',off?'':'s1'),accessButton(off?'resume':'pause',id,off?'Resume shared key':'Pause shared key')]
 })
 return block('People & access',detail('Each client gets one brand. Employees can read reports for clients assigned to them. Managers work across both teams. Founders see company reports and can raise requests. Only the owner key can manage people.')+
   detail('Privately share each 10-minute code with its intended recipient. No email is sent. Sessions last eight hours. Staff also use an authenticator app.')+
   (rows.length?grid(['Person','Access','Authenticator','Last sign-in · IST','Actions'],rows):empty('No personal accounts yet. Invite a client or staff member to start.')),
   btn('access:invite','Invite person','primary'))+
 block('Shared review keys',detail('Shared keys work independently of personal accounts. Pause a shared key to end those sessions and require personal sign-in for that role. Keep the founder owner key private.')+
 grid(['Dashboard','Shared key','Action'],shared))
}
function accessDialog(title,body){
 modal.innerHTML=`<div class="line"><h2 id="title">${h(title)}</h2>${btn('close',ic('close',20),'arrow','Close')}</div>${body}`
 if(!modal.open)modal.showModal()
}
function openAccess(action,id){
 if(!state.access||pending)return
 if(action==='copy'){
   const code=el('#one-code')
   code.select()
   if(!navigator.clipboard){showToast('Copy the selected code.');return}
   navigator.clipboard.writeText(code.value).then(()=>showToast('Code copied')).catch(()=>showToast('Select the code and copy it.'))
   return
 }
 const person=state.access.people.find(p=>p.id===id)
 const labels={invite:'Invite person',revoke:'Revoke access',issue:'Issue new code',restore:'Restore access',reset:'Reset authenticator',pause:'Pause shared key',resume:'Resume shared key'}
 const notes={
  invite:'Use a test address in this review workspace. Verify the recipient yourself before sharing their code.',
  revoke:'This ends all personal sessions and cancels their code immediately. Pause the shared review key too if they know it.',
  restore:'Issue a fresh sign-in code. Staff must set up their authenticator again.',
  issue:'End existing sessions and replace any previous sign-in code. The enrolled authenticator stays in place.',
  reset:'Verify the person first. This ends their sessions and replaces their authenticator on next sign-in.',
  pause:'Existing shared-key sessions will end. Personal accounts keep their access.',
  resume:'The existing shared key will work again. Anyone with a copy can sign in.'}
 const fields=action==='invite'?field('Email address',input('email','','email','maxlength="150" autocomplete="off"'),true)+
   field('Dashboard',select('audience',[...state.clients.map(c=>[c.id,'Client · '+c.name]),...state.teams.flatMap(t=>t.people.map(p=>['employee-'+p.id,'Employee · '+p.name+' · '+t.name])),['manager','Manager · Both teams'],['founder','Founder · Company reports']]),true):
   brief(person?.email||accessName(id),person?accessName(person.audience):'Shared review key')
 accessDialog(labels[action],`<form data-kind="access"><div class="fields">${fields}</div><p class="note">${h(notes[action])}</p><div class="error" role="alert"></div>
  <div class="tools">${btn('close','Cancel','outline')}<button type="submit" class="primary">${action==='invite'?'Create code':labels[action]}</button></div></form>`)
 const form=modal.querySelector('form')
 form.addEventListener('submit',async event=>{
   event.preventDefault()
   event.stopPropagation()
   if(pending)return
   pending=true
   const payload={op:action,...(person?{id,revision:person.revision}:{audience:id}),...Object.fromEntries(new FormData(form))}
   modal.querySelectorAll('button').forEach(b=>b.disabled=true)
   try{
     const response=await fetch('people',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
     const data=await response.json()
     if(!response.ok)throw Error(data.error||'Check access and try again.')
     if(data.key&&modal.open){
       accessDialog('One-time access code',detail((person?.email||payload.email)+' · '+accessName(person?.audience||payload.audience))+
         `<p class="note">Send the code privately. It works once at <a href="/" target="_blank" rel="noopener">${h(location.origin)}</a> until ${when(data.until)} IST. You cannot view it again after closing.</p>
         <input id="one-code" aria-label="One-time access code" readonly autocomplete="off"><div class="tools">${btn('access:copy','Copy code','outline')}${btn('close','Done','primary')}</div>`)
       el('#one-code').value=data.key
       el('#one-code').focus()
     }else{modal.close();showToast('Access updated')}
     pending=false
     await refresh(true).catch(()=>showToast('Access saved. Refresh to see the latest list.'))
   }catch(err){form.querySelector('.error').textContent=err.message}
   finally{
     pending=false
     modal.querySelectorAll('button').forEach(b=>b.disabled=false)
   }
 })
}
