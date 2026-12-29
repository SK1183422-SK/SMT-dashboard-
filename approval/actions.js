const info={feedback:'Change requested. Publishing is on hold.',approve:'Revision approved. Back on schedule.',revise:'Revision ready for client review.',create:'The sample post is scheduled.',publish:'Simulated only. Nothing was posted to Meta.',budget:'Budget and available funds updated.',ad:'Sample ad saved.',invoice:'Sample invoice added.',paid:'Payment recorded. A receipt is available.',access:'Access updated.',invite:'Sample contact assigned.'}
async function change(op,fields={}){
 await request({...fields,op,session,brand,version:data.version},staff())
 if(modal.open)close()
 if(['feedback','approve'].includes(op))tab='My requests'
 if(op==='revise')tab='Requests'
 if(['create','ad'].includes(op)){filter='All';day=''}
 await refresh(true)
 signal(info[op]||'Saved')
}
function guide(){
 show('Present the workflow',`<ol>
 <li><b>Play a scheduled Reel.</b> In the client calendar, open Preview & feedback and request a caption change.</li>
 <li><b>Switch to SMT.</b> Open Requests. Select Revise post, update the caption or time, and send a reply.</li>
 <li><b>Review the revision.</b> Return to My requests in the client view. Approve the new version or ask for more changes.</li>
 <li><b>Show the controls.</b> Update an ad budget and record a sample payment in SMT. The client view reflects the change.</li>
 <li><b>Discuss the proposal.</b> Use Manager review to download notes before restarting.</li></ol>
 <div class="hint">${solo?'This file has two fictional brands. Use the top bar to play either role. Reloading clears the demo.':'Choose Side by side to see both views. The client sees the first active sample contact for the selected brand. All changes stay on this device.'}</div>
 <div class="row space">${btn('close','Got it','primary')}</div>`)
}
async function click(action){
 const [op,v,extra]=action.split(':')
 const bill=()=>data.bills.find(i=>i.id===v)
 switch(op){
  case 'tour':return guide()
  case 'close':return close()
  case 'reset':return show('Restart this demo?',`<p>Clear all sample changes and unsaved review notes for this demo session. The original examples will return.</p><div class="row space">${btn('close','Cancel')}${btn('confirm-reset','Restart','primary')}</div>`)
  case 'confirm-reset':
    await request({op:'reset'},true)
    session='';brand='oak';manager={reviewer:'',decision:'',notes:''}
    if(solo)await assumedClient()
    return setView(solo?'client':'office')
  case 'as-staff':return setView('office','Requests')
  case 'as-client':await assumedClient();return setView('client')
  case 'email':login();$('#signin [name=email]').value=emails[v]||'uninvited@example.test';return
  case 'logout':await request({op:'logout',session},false);session='';login();return
  case 'tab':tab=v;filter='All';day='';return refresh(true)
  case 'queue':brand=v;return setView('office','Requests')
  case 'filter':filter=v;day='';return render()
  case 'post':return postDetail(v)
  case 'create':return editPost()
  case 'edit':return editPost(v)
  case 'approve':return change('approve',{id:v})
  case 'publish':return change('publish',{id:v})
  case 'budget':return editBudget()
  case 'report':return downloadReport()
  case 'ad':return editAd(Number(v))
  case 'invoice':return show('Issue sample invoice',`<form id="invoice">${data.engagements?select('engagement','Project',data.engagements.map(e=>[e.id,e.title])):''}${field('service','Service','','maxlength="100" required')}${amt('amount','Agency fee (INR)')}${field('due','Due date',iso(Date.now()+604800000).slice(0,10),'type="date" required')}${submit('Issue invoice')}</form>`)
  case 'payment':return show('Record a sample payment',`<p>${h(bill().service)}</p><form id="paid" data-id="${v}">${amt('amount','Amount received (INR)',val(bill().amount-sum(bill().receipts)))}${submit('Confirm payment')}</form>`)
  case 'doc':case 'receipt':return downloadBill(v,extra)
  case 'access':return change('access',{email:v})
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-view],button[data-action]')
 if(!b)return
 b.disabled=true
 try{
  clearTimeout(toast);$('#notice').textContent=''
  if(b.dataset.view){
   if(b.dataset.view==='client'&&solo)await assumedClient()
   await setView(b.dataset.view)
  }else await click(b.dataset.action)
 }catch(err){fail(err)}finally{b.disabled=false}
})
document.addEventListener('change',async e=>{
 try{
  if(e.target===brandBox){
   brand=brandBox.value;day='';filter='All'
   if(!staff())await assumedClient()
   await refresh(true)
  }
  if(e.target.id==='day'){day=e.target.value;render()}
 }catch(err){fail(err)}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,values=Object.fromEntries(new FormData(f)),send=f.querySelector('button[type="submit"]')
 const fields={...values,id:f.dataset.id}
 send.disabled=true
 try{
  if(f.id==='decision'){
    manager=values
    download('SMT-portal-review.txt',['Set My Trend | Client portal proposal','Reviewed on '+fmt(Date.now()),'Reviewer - '+(values.reviewer||'Unspecified'),'Recommendation - '+values.decision,'','Comments',values.notes||'No comments recorded.','','Scope: a one-brand pilot for content review, ad reporting and agency billing.','This local note records a recommendation only. No deployment, account connection or payment was authorized by this demo.'].join('\r\n'))
    signal('Review notes prepared for download.')
    return
  }
  if(f.id==='signin'){
    if(!ticket){
      const r=await request({op:'code',email:values.email},false)
      ticket=r.ticket
      f.elements.email.readOnly=true
      $('#code').innerHTML='<div class="hint">Simulated inbox<div class="pin">'+r.code+'</div></div>'+field('code','Enter the six-digit code','','inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="off"')
      f.querySelector('.error').textContent='';send.textContent='Open portal';f.elements.code.focus()
    }else{
      const r=await request({op:'login',ticket,code:values.code},false)
      session=r.session;clientBrand=brand=r.id
      await setView('client')
    }
    return
  }
  for(const k of ['spend','agreed','prepaid','amount'])if(k in fields)fields[k]=fields[k]===''?null:Math.round(Number(fields[k])*100)
  if(['revise','create'].includes(f.id))fields.due=Date.parse(values.due+':00+05:30')
  if(f.id==='ad'){fields.index=+fields.id;fields.impressions=+fields.impressions;fields.leads=+fields.leads}
  await change(f.id,fields)
 }catch(err){fail(err)}finally{send.disabled=false}
})
modal.addEventListener('cancel',e=>{e.preventDefault();close()})
async function begin(){
 if(solo)await assumedClient()
 if(!solo){
   if(mode==='client'){
     $('.strip span').innerHTML='<strong>SMT demo</strong> &nbsp; / &nbsp; Fictional data'
     $('footer').textContent='This preview shares fictional changes with the local SMT duplicate. No external service is connected.'
     $('[data-action=tour]').hidden=true
     if(window.parent!==window){
       document.body.classList.add('preview')
       const email=new URLSearchParams(location.hash.slice(1)).get('preview')
       if(email){
         try{
           const issue=await request({op:'code',email},false)
           const r=await request({op:'login',...issue},false)
           session=r.session;clientBrand=brand=r.id
         }catch(e){login(e.message);return}
       }
     }
   }else{
     brand=host.dataset.brand||'oak'
     tab=host.dataset.section||'Calendar'
   }
   const tick=()=>{if(!window.document.hidden&&data&&view!=='decision')refresh().catch(fail)}
   const interval=setInterval(tick,1400)
   window.addEventListener('focus',tick)
   if(mode==='panel')lifetime.addEventListener('abort',()=>{clearInterval(interval);clearTimeout(toast);window.removeEventListener('focus',tick)})
 }
 await refresh(true)
 if(mode==='panel'&&host.dataset.post&&data.posts.some(p=>p.id===host.dataset.post))postDetail(host.dataset.post)
}
begin().catch(fail)
