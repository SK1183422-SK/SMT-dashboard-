'use strict'
;(()=>{
 const ocean=document.getElementById('tide')
 if(!ocean)return
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const hover=matchMedia('(pointer: fine)')
 const root=document.documentElement
 try{if(localStorage.getItem('smt-still')==='yes')root.dataset.still='yes'}catch{}
 const still=()=>motion.matches||root.dataset.still==='yes'
 const motionLabel=()=>still()?'Enable motion':'Reduce motion'
 window.smtMotionButton=()=>`<button type="button" class="toggle-motion"><svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8v8m4-8v8"/></svg><span>${motionLabel()}</span></button>`
 document.addEventListener('click',e=>{
  const button=e.target.closest('.toggle-motion')
  if(!button)return
  if(still())delete root.dataset.still
  else root.dataset.still='yes'
  try{localStorage.setItem('smt-still',still()?'yes':'no')}catch{}
  button.querySelector('span').textContent=motionLabel()
  reset()
 })
 // Animate the selection lens across the newly rendered masthead. Text and
 // targets stay in place. Ignore menu reflows and keyboard focus updates.
 document.addEventListener('click',e=>{
  const target=e.target.closest('nav button:not(.more-pages,.extra-page)')
  const selected=target?.parentElement.querySelector('.selected')
  if(!selected||selected===target||still())return
  const box=selected.getBoundingClientRect()
  requestAnimationFrame(()=>{
   const next=document.querySelector('nav .selected')
   if(!next||next===selected)return
   const dest=next.getBoundingClientRect()
   if(!dest.width||Math.abs(dest.y-box.y)>10)return
   next.style.setProperty('--start',((box.left+box.right-dest.left-dest.right)*.5)+'px')
   next.style.setProperty('--ratio',box.width/dest.width)
   next.classList.add('gliding')
   setTimeout(()=>next.classList.remove('gliding'),480)
  })
 },true)
 const image=new Image()
 image.src='/media/water.png'
 const sample=document.createElement('canvas')
 sample.width=1024;sample.height=560
 const ctx=sample.getContext('2d',{willReadFrequently:true})
 const {min,max,abs,round,sqrt,exp,atan2,cos,sin}=Math
 let sky,paintID
 const cap=t=>max(0,min(1,t))
 // Water lenses. Trace a ray through both sides of the sphere. The sky
 // behind each drop is sampled only at layout time, never every frame.
 function makeLens(u,v,w,h,scale,index){
  const size=round(min(400,max(38,scale*1.65)))
  const lens=document.createElement('canvas')
  lens.width=lens.height=size
  const surface=lens.getContext('2d'),pixels=surface.createImageData(size,size)
  const data=pixels.data
  const offset=.18*sin(5.81*index)
  const gaussian=(a,s)=>exp(-(a*a)/(s*s))
  for(let j=0;j<size;j++){
   const y=(j+.5)*2/size-1
   for(let i=0;i<size;i++){
    const x=(i+.5)*2/size-1,rr=x*x+y*y
    if(rr>1)continue
    const r=sqrt(rr),z=sqrt(1-rr),a=atan2(y,x)+offset
    const incidence=Math.asin(r)
    const deviation=2*(incidence-Math.asin(r/1.333))
    const bend=(.35-2.74*sin(deviation)/(r+.0001))
    const fresnel=.028+.972*(1-z)**4
    const hue=cos(a*3.1+.3)
    const shoulder=max(0,cos(a+2.14))
    const strip=gaussian(r-.806,.036)*shoulder**8
    const inner=gaussian(r-.69,.124)*max(0,cos(a-1.24))**5
    const rim=gaussian(r-.971,.017)*(.38+.62*abs(cos(a+2.1)))
    const edge=gaussian(r-.978,.074)
    const spot=gaussian(x+.42,.122)*gaussian(y+.64,.081)
    const fleck=gaussian(x-.605,.034)*gaussian(y-.53,.04)
    const reflection=gaussian(r-.868,.009)*max(0,cos(a-.98))**3
    const luster=cap(1.23*strip+1.18*spot+rim+fleck+reflection+
      .24*gaussian(r-.69,.26)*shoulder**6+.45*fresnel)
    const k=(j*size+i)*4
    for(let c=0;c<3;c++){
     const dispersion=(c-1)*.047*r
     const sx=round(1023*cap(u+x*(bend+dispersion)*w))
     const sy=round(559*cap(v+y*(bend+dispersion)*h))
     const raw=sky[(sy*1024+sx)*4+c]
     const band=gaussian(r-.915+dispersion*.27,.037)
     const body=raw*(1-.52*band-.31*edge)+[49,106,161][c]*inner+
        (86+cos(3*a+c*1.4)*69)*edge+[13,21,34][c]*(1-rr)
     data[k+c]=body+(255-body)*luster+band*max(0,hue)*[51,7,25][c]
    }
    data[k+3]=255*cap((1-r)*size*.5)*(.72+.28*cap(r+.2))
   }
  }
  surface.putImageData(pixels,0,0)
  return lens
 }
 function renderWater(){
  if(!sky)return
  const W=ocean.offsetWidth,H=ocean.offsetHeight
  if(!W||!H)return
  const sign=!!document.querySelector('.signin')
  const client=!!document.querySelector('.home')
  const phone=W<=700
  // x and y in frame fractions. Keep large lenses clear of controls and metrics.
  const coords=phone?
   [[.935,client ? .17 : .204,.175],[.775,.148,.044],[.974,.292,.052],[.67,.438,.082],[.03,.54,.154],[.975,.79,.19],[.025,.388,.03],[.82,.255,.029]]:
   sign?[[.555,.191,.089],[.504,.246,.019],[.04,.341,.054],[.962,.708,.18],[.89,.819,.038],[.59,.669,.068],[.37,.911,.037],[.172,.113,.018],[.932,.199,.052],[.616,.34,.015]]:
   [[client ? .438 : .56, client ? .398 : .268,client ? .086 : .073],
    [client ? .436 : .503,client ? .214 : .193,.022],
    [1.017,.348,.115],[.023,.58,.064],[.959,.843,.09],[.96,.56,.026],[.349,.545,.017],
    [client ? .477 : .612,client ? .32 : .322,.014],[.017,.24,.014],[.796,.104,.035],[.129,.835,.018]]
  const fragment=document.createDocumentFragment()
  const indexLimit=i=>i===0&&!sign?(client?136:102):200
  coords.forEach(([u,v,s],i)=>{
   const size=min(indexLimit(i),W*s)
   const drop=document.createElement('div')
   drop.className='bead'
   drop.style.cssText=`left:${100*u}%;top:${100*v}%;width:${size}px;--drift:${i%3===0?-1:1};--depth:${.32+(i%4)*.25};--phase:-${(i*3.61)%10}s;--cycle:${10+i%5*2}s`
   drop.append(makeLens(u,v/(sign?1.66:1),size*.5/W,size*.5/H/(sign?1.66:1),size,i))
   fragment.append(drop)
  })
  ocean.replaceChildren(fragment)
 }
 function layout(){
  clearTimeout(paintID)
  paintID=setTimeout(renderWater,64)
 }
 image.onload=()=>{
  if(!ctx)return
  ctx.drawImage(image,0,0,sample.width,sample.height)
  sky=ctx.getImageData(0,0,sample.width,sample.height).data
  layout()
 }
 new ResizeObserver(layout).observe(ocean)
 let tile,frame
 function reset(){
  if(!tile)return
  tile.classList.remove('lit')
  for(const k of ['--tx','--ty','--rx','--ry'])tile.style.removeProperty(k)
  tile=null
 }
 function look(e){
  if(!hover.matches||still()||!e.target.closest)return
  const x=e.clientX,y=e.clientY
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(()=>{
   ocean.style.setProperty('--px',(x/innerWidth-.5)*38+'px')
   ocean.style.setProperty('--py',(y/innerHeight-.5)*30+'px')
   const el=e.target.closest('.metric,.signal,.team,.login-box,.shot')
   if(tile!==el)reset()
   if(!el)return
   tile=el
   const rect=tile.getBoundingClientRect()
   const u=cap((x-rect.x)/rect.width),v=cap((y-rect.y)/rect.height)
   tile.style.setProperty('--tx',100*u+'%')
   tile.style.setProperty('--ty',100*v+'%')
   tile.style.setProperty('--rx',(.5-v)*4+'deg')
   tile.style.setProperty('--ry',(u-.5)*5+'deg')
   tile.classList.add('lit')
  })
 }
 document.addEventListener('pointermove',look,{passive:true})
 document.addEventListener('pointerleave',reset)
 motion.addEventListener('change',reset)
 document.addEventListener('pointerdown',e=>{
  if(still()||e.button||!e.target.closest('button,select,.bead'))return
  const ripple=document.createElement('i')
  ripple.className='water-ring';ripple.setAttribute('aria-hidden','true')
  ripple.style.left=e.clientX+'px';ripple.style.top=e.clientY+'px'
  document.body.append(ripple)
  setTimeout(()=>ripple.remove(),740)
 },{passive:true})
 // Anchor the current section on small screens, with the remaining destinations
 // in an accessible second deck that only opens on request.
 const more=()=>document.querySelector('nav .more-pages')
 function collapse(){
  more()?.setAttribute('aria-expanded','false')
 }
 document.addEventListener('click',e=>{
  const trigger=e.target.closest('.more-pages')
  if(!trigger){collapse();return}
  const expanded=trigger.getAttribute('aria-expanded')==='true'
  trigger.setAttribute('aria-expanded',String(!expanded))
  if(!expanded&&e.detail===0)trigger.parentElement.querySelector('.extra-page')?.focus()
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&more()?.getAttribute('aria-expanded')==='true'){
   collapse()
   more().focus()
  }
 })
 document.addEventListener('focusin',e=>{if(!e.target.closest('nav'))collapse()})
})()
