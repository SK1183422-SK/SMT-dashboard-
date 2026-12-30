// Manual reconciliation for the private review. No Meta tokens are accepted or returned.
function requiredField(ok,message){if(!ok)throw Error(message)}
export function reportingStatus(extra,id,today){
 const mapping=extra.channels?.[id],batch=extra.adImports?.[id]
 const status=!(mapping?.page||mapping?.instagram||mapping?.account)?'Unmapped':mapping.expires<today?'Expired':mapping.permission==='checked'?'Manually checked':'Needs review'
 const warning=batch?.account&&batch.account!==mapping?.account?'Previous account':batch&&batch.month!==today.slice(0,7)?'Previous period':''
 return {status,warning,source:batch?batch.manual?'Manually edited':'Spreadsheet':'Sample data',at:batch?.at,month:batch?.month,currency:'INR'}
}
function parseRows(text,mapping,month){
 requiredField(typeof text==='string'&&text.trim()&&text.length<=8000,'Paste a report of up to 8,000 characters.')
 const [head,...rows]=text.trim().split(/\r?\n/).map(row=>row.split('\t').map(s=>s.trim()))
 requiredField(head.length===3&&head[0]===mapping.account,'Ad account does not match this brand. Check the first row.')
 requiredField(head[1]===month&&head[2]==='INR','Use this reporting month and INR.')
 requiredField(rows.length>0&&rows.length<=50,'Include 1 to 50 campaigns.')
 const seen=new Set()
 return rows.map((fields,i)=>{
   const [ad,platform,status,rupees,views,contacts]=fields
   const row='Row '+(i+2)+' · '
   requiredField(fields.length===6&&ad&&ad.length<=100&&!/^[=+@-]/.test(ad),row+'Use a campaign name and six tab-separated fields.')
   requiredField(['Instagram','Facebook','Other'].includes(platform),row+'Check the platform.')
   requiredField(['Active','Paused','In review','Ended'].includes(status),row+'Check the campaign status.')
   const key=platform+'/'+ad.toLowerCase()
   requiredField(!seen.has(key),row+'Duplicate campaign on the same platform.')
   seen.add(key)
   requiredField(/^\d{1,9}(\.\d{1,2})?$/.test(rupees)&&[views,contacts].every(n=>/^\d{1,10}$/.test(n)),row+'Enter spend in rupees, then whole impressions and leads. Omit currency symbols and commas.')
   const [whole,fraction='']=rupees.split('.')
   return {ad,platform,status,spend:Number(whole)*100+Number(fraction.padEnd(2,'0')),impressions:Number(views),leads:Number(contacts)}
 })
}
export async function updateChannels(api,extra,c,view,input,notify){
 const mapping=extra.channels?.[c.id]
 if(input.op==='mapAccounts'){
   const {page,instagram,account,permission,expires}=input
   const ids={page,instagram,account}
   const youtube=input.youtube?.trim()||''
   if(youtube){
     requiredField(/^UC[\w-]{22}$/.test(youtube),'Enter the 24-character YouTube channel ID starting with UC.')
     requiredField(!Object.entries(extra.channels||{}).some(([id,other])=>id!==c.id&&other.youtube===youtube),'This channel already belongs to another client.')
   }
   const meta=!!(page||instagram||account)
   requiredField(meta||youtube,'Add at least one account ID.')
   for(const [field,value] of Object.entries(ids)){
     if(value==null||value==='')continue
     requiredField(typeof value==='string'&&/^[1-9]\d{3,24}$/.test(value),'Use only the numeric IDs, without account prefixes or passwords.')
     requiredField(!Object.entries(extra.channels||{}).some(([id,other])=>id!==c.id&&other[field]===value),'One of these accounts already belongs to a different client.')
   }
   requiredField(['pending','checked'].includes(permission),'Check the permission status.')
   if(meta)requiredField(typeof expires==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(expires)&&Number.isFinite(Date.parse(expires))&&new Date(expires).toISOString().startsWith(expires),'Choose a valid permission expiry date.')
   extra.channels??={}
   extra.channels[c.id]={...ids,youtube,permission,expires:meta?expires:''}
   notify()
   return
 }
 requiredField(mapping?.account&&c.reporting.status==='Manually checked','Check the account mapping and permission expiry before importing.')
 const ads=parseRows(input.rows,mapping,view.month)
 await api.prepare([['INSERT INTO activity(client,actor,detail) VALUES(?,?,?)',c.id,'Manager','Imported '+ads.length+' campaigns for '+view.month]],records=>{
   const b=records.brands[c.id]
   b.ads=ads
   // A reporting file is never proof of prepaid funds.
   b.budget.prepaid=null
   extra.adImports??={}
   extra.adImports[c.id]={at:Date.now(),month:view.month,account:mapping.account}
   return records
 })
}
