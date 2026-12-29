const officeOrigin='http://127.0.0.1:'+(Number(location.port)+1)
window.addEventListener('message',event=>{
  if(event.origin!==officeOrigin||event.source!==parent||event.data!=='smt-view-changed'||!session)return
  if(!modal.open)refresh(true).catch(fail)
})
async function request(payload){
  const res=await fetch('/client-action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,known:Object.keys(assets)})})
  const result=await res.json()
  if(result.error||payload.op==='logout'){
    if(payload.op==='view'||payload.op==='logout')for(const key of Object.keys(assets))delete assets[key]
    if(result.error)throw Error(result.error)
  }
  if(result.media){
    Object.assign(assets,result.media)
    delete result.media
  }
  if(result.ok&&parent!==window)parent.postMessage('smt-view-changed',officeOrigin)
  return result
}
