// This module loads only on a report download. Its input is one client's display data.
let library
function loadPDF(){
 if(window.PDFLib)return Promise.resolve(window.PDFLib)
 if(!library)library=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='/vendor/pdf-lib.js'
   script.onload=()=>resolve(window.PDFLib)
   script.onerror=()=>{library=null;reject(Error('The PDF library could not be loaded.'))}
   document.head.append(script)
 })
 return library
}
async function getLogo(doc){
 const img=new Image()
 img.src='/media/smt.svg'
 await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=350;canvas.height=154
 const ctx=canvas.getContext('2d')
 ctx.filter='invert(1) hue-rotate(180deg) brightness(1.25)'
 ctx.drawImage(img,0,0,350,154)
 return doc.embedPng(canvas.toDataURL('image/png'))
}
export async function makePerformancePDF(report){
 const pdf=await loadPDF()
 const doc=await pdf.PDFDocument.create()
 const logo=await getLogo(doc).catch(()=>null)
 await renderPerformance(doc,pdf,report,logo)
 return doc.save()
}

export async function renderPerformance(doc,{StandardFonts,rgb},report,logo=null){
 const {name,period,previous,length,partial,channels}=report
 const available=channels.filter(c=>!c.missing),missing=channels.filter(c=>c.missing).map(c=>c.name)
 if(!available.length)throw Error('No complete channel data')
 const demo=available.every(c=>c.kind==='Sample')
 const hasPrior=available.some(c=>c.metrics.some(m=>m.previous!=null))
 const count=Math.ceil(available.length/2)
 const black=rgb(.105,.10,.12),muted=rgb(.32,.32,.37),soft=rgb(.963,.96,.95),white=rgb(1,1,1)
 const rule=rgb(.885,.88,.87),pink=rgb(1,.62,.68)
 const colors={instagram:rgb(.66,.18,.38),facebook:rgb(.14,.34,.71),youtube:rgb(.72,.20,.15),ads:rgb(.31,.23,.68)}
 const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold)
 const W=595,H=842,L=36,R=W-L,D=R-L
 const created=new Date().toLocaleString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' IST'
 doc.setTitle(name+' | Performance report | '+period)
 doc.setAuthor('SetMyTrend')
 doc.setSubject(available.map(c=>c.name).join(', ')+(demo?' | Sample data':''))
 let page
 const box=(x,y,width,height,color)=>page.drawRectangle({x,y:H-y-height,width,height,color})
 const line=(x1,y1,x2,y2,color=rule,thickness=.65)=>page.drawLine({start:{x:x1,y:H-y1},end:{x:x2,y:H-y2},color,thickness})
 const clean=s=>String(s).replace(/₹/g,'INR ').replace(/\s+/g,' ').trim()
 function text(x,y,s,size=10,font=regular,color=black,maxWidth=520,right=false){
   s=clean(s)
   const width=font.widthOfTextAtSize(s,size)
   if(width>maxWidth){
     size=Math.max(Math.min(8,size),size*maxWidth/width)
     if(font.widthOfTextAtSize(s,size)>maxWidth){
       while(s.length&&font.widthOfTextAtSize(s+'...',size)>maxWidth)s=s.slice(0,-1)
       s+='...'
     }
   }
   page.drawText(s,{x:right?x-font.widthOfTextAtSize(s,size):x,y:H-y,size,font,color})
 }
 // Keep numeric values and Latin text searchable. Rasterize only labels that need font shaping.
 async function label(x,y,s,size,font,color,maxWidth,right=false){
   const value=clean(s)
   try{font.encodeText(value)}catch{
     const canvas=document.createElement('canvas'),scale=4
     canvas.width=Math.ceil(maxWidth*scale);canvas.height=Math.ceil(size*1.75*scale)
     const ctx=canvas.getContext('2d')
     ctx.scale(scale,scale)
     ctx.font=(font===bold?'700 ':'500 ')+size+'px DM, sans-serif'
     ctx.fillStyle=color===white?'#ffffff':'#201f23'
     ctx.textAlign=right?'right':'left'
     const chars=Array.from(value)
     if(ctx.measureText(value).width>maxWidth)while(chars.length&&ctx.measureText(chars.join('')+'…').width>maxWidth)chars.pop()
     ctx.fillText(chars.join('')+(chars.length<Array.from(value).length?'…':''),right?maxWidth:0,size*1.2)
     const image=await doc.embedPng(canvas.toDataURL('image/png'))
     page.drawImage(image,{x:right?x-maxWidth:x,y:H-y-size*.55,width:maxWidth,height:size*1.75})
     return
   }
   text(x,y,value,size,font,color,maxWidth,right)
 }
 function metricStrip(c,y){
   const width=D/c.metrics.length
   box(L,y,D,75,soft)
   c.metrics.forEach((m,i)=>{
     const x=L+i*width
     if(i)line(x,y+11,x,y+64)
     text(x+10,y+18,m.name,9,regular,muted,width-18)
     text(x+10,y+42,m.value,17,bold,black,width-19)
     if(m.previous!=null){
       const delta=m.delta!=null?(m.delta>0?'+':'')+m.delta.toFixed(1)+'%   ':''
       text(x+10,y+62,delta+'vs '+m.previous,9,regular,muted,width-18)
     }
   })
 }
 function chart(c,x,y,width,color){
   const bins=c.bins
   const peak=bins.reduce((a,b)=>b.value>a.value?b:a)
   const max=Math.max(1,peak.value),step=width/bins.length
   text(x,y,c.interval+(c.key==='ads'?' ad spend':' views'),12,bold)
   text(x,y+18,'Peak   '+peak.text+'   /   '+peak.date,9,regular,muted,width)
   const base=y+83
   for(const d of [0,26,52])line(x,base-d,x+width,base-d,rule,.45)
   const pale=rgb(.73+.27*color.red,.73+.27*color.green,.73+.27*color.blue)
   bins.forEach((bin,i)=>{
     const h=52*bin.value/max
     const w=Math.min(32,step*.65)
     box(x+step*(i+.5)-w/2,base-h,w,h,bin===peak?color:pale)
   })
   const axis=s=>s.replace(/ \d{4}$/,'')
   text(x,y+98,axis(bins[0].date.split(' – ')[0]),8.8,regular,muted,width/2)
   text(x+width,y+98,axis(bins.at(-1).date.split(' – ').at(-1)),8.8,regular,muted,width/2,true)
 }
 async function ranking(c,x,y,width,color){
   const title=c.key==='ads'?'Top ads by conversations':c.key==='youtube'?'Top videos by views':'Top content by views'
   text(x,y,title,12,bold,black,width)
   if(c.lifetime)text(x,y+14,'Lifetime views for posts published in this period',8.5,regular,muted,width)
   for(const [i,entry] of c.top.entries()){
     const base=y+32+i*29+(c.lifetime?6:0)
     text(x,base,'0'+(i+1),9,bold,color)
     await label(x+21,base,entry.title,10,regular,black,width-92)
     text(x+width,base,entry.value,10,bold,black,66,true)
     if(i<c.top.length-1)line(x,base+9,x+width,base+9)
   }
 }
 async function extras(entries,x,y,width,cols,step){
   const col=(width-(cols-1)*18)/cols
   for(const [i,[key,value]] of entries.entries()){
     const left=x+(i%cols)*(col+18),base=y+Math.floor(i/cols)*step
     const labelWidth=Math.min(col*.58,regular.widthOfTextAtSize(key,8.8)+1)
     line(left,base-12,left+col,base-12)
     text(left,base,key,8.8,regular,muted,labelWidth)
     await label(left+col,base,value,9.3,bold,black,col-labelWidth-6,true)
   }
 }
 async function panel(c,y){
   const color=colors[c.key]
   box(L,y,4,20,color)
   text(L+13,y+16,c.name,20,bold)
   const source={API:'API report',Sample:'Sample data',Combined:'Saved results',Imported:'Imported report'}[c.kind]||'Saved results'
   text(R,y+14,source+(c.time?'   /   '+c.time:''),9,regular,muted,304,true)
   metricStrip(c,y+33)
   const hasPlot=c.bins?.length>1,hasTop=c.top.length>0
   // Give audience highlights priority when the channel has extra metrics.
   const details=[...c.extra].sort((a,b)=>Number(/^(Top |Largest )/.test(b[0]))-Number(/^(Top |Largest )/.test(a[0])))
   const half=(D-30)/2
   if(hasPlot&&hasTop){
     chart(c,L,y+133,half,color)
     await ranking(c,L+half+30,y+133,half,color)
     await extras(details.slice(0,6),L,y+265,D,3,23)
   }else if(hasPlot||hasTop){
     const w=details.length?half:D
     if(hasPlot)chart(c,L,y+133,w,color)
     else await ranking(c,L,y+133,w,color)
     if(details.length)await extras(details.slice(0,7),L+half+30,y+143,half,1,24)
   }else if(details.length){
     text(L,y+137,c.key==='ads'?'Delivery and costs':'Audience and engagement',12,bold)
     await extras(details.slice(0,10),L,y+165,D,2,28)
   }else{
     text(L,y+137,'Only headline totals were available for this period.',10,regular,muted)
   }
 }
 for(let i=0;i<count;i++){
   page=doc.addPage([W,H])
   box(0,0,W,111,black)
   if(logo)page.drawImage(logo,{x:L,y:H-47,width:70,height:31})
   else text(L,36,'SETMYTREND',12,bold,white)
   text(R,35,'PERFORMANCE REPORT'+(demo?'    /    SAMPLE DATA':''),10,bold,pink,370,true)
   await label(L,87,name,30,bold,white,310)
   text(R,73,period,13,bold,white,198,true)
   text(R,92,length+(length===1?' day':' days')+'   /   IST'+(partial?'   /   Today so far':''),9,regular,white,196,true)
   text(L,133,hasPrior?'Compared with '+previous:'No previous period available',9.5,regular,muted,282)
   text(R,133,'Generated '+created,9.5,regular,muted,220,true)
   await panel(available[i*2],156)
   if(available[i*2+1]){
     line(L,464,R,464,rule,1.1)
     await panel(available[i*2+1],485)
   }
   if(i===count-1&&missing.length){
     const y=available[i*2+1]?788:490
     text(L,y,'No complete data for '+missing.join(', ')+' in this range.',9.5,bold,muted,D)
   }
   line(L,802,R,802)
   text(L,821,available.slice(i*2,i*2+2).some(c=>c.key==='ads')?'Ad spend is in INR. Conversations count messaging starts.':'SetMyTrend    /    Channel performance',9,regular,muted,D-75)
   text(R,821,(i+1)+'   /   '+count,9,bold,black,65,true)
 }
}
