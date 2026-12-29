const minimal=matchMedia('(prefers-reduced-motion: reduce)')
const entry=document.getElementById('entry')
let endIntro,typer
function typeLine(el,copy,delay=0){
  if(!el||minimal.matches||document.documentElement.dataset.still||!window.Typed)return
  if(typer){
    const previous=typer.el,original=previous.dataset.original
    typer.destroy()
    previous.textContent=original
    previous.classList.remove('typing')
  }
  el.dataset.original=copy
  el.textContent=''
  el.classList.add('typing')
  typer=new Typed(el,{strings:[copy],typeSpeed:32,startDelay:delay,showCursor:false,contentType:'null',onComplete:()=>el.classList.remove('typing')})
}
function playIntro(replay=false){
  if(minimal.matches||document.documentElement.dataset.still)return
  clearTimeout(endIntro)
  entry.hidden=false
  document.getElementById('shell').inert=true
  document.body.classList.add('playing')
  const line=entry.querySelector('.entry-byline')
  typeLine(line,'DIGITAL + STUDIOS',440)
  if(replay)entry.querySelector('button').focus({preventScroll:true})
  endIntro=setTimeout(exitIntro,2420)
}
function exitIntro(){
  clearTimeout(endIntro)
  if(entry.hidden)return
  entry.hidden=true
  document.getElementById('shell').inert=false
  document.body.classList.remove('playing')
  const sign=document.querySelector('.showcase')
  if(sign&&!minimal.matches){
    sign.classList.remove('arrive')
    void sign.offsetWidth
    sign.classList.add('arrive')
  }
}
entry.querySelector('.skip').onclick=exitIntro
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!entry.hidden)exitIntro()})
if(window===parent)playIntro()

// Reelmark's film strip. Each window samples one region of the same local
// video, so even on a phone there is only one playback clock and decoder.
function makeStrip(){
  const band=document.getElementById('strip')
  if(!band)return ()=>{}
  const order=[5,2,1,3,6,4,8,7,9]
  const cells=order.map(k=>{
    const tile=document.createElement('div')
    tile.className='tile'
    tile.style.setProperty('--bx',k%5*25+'%')
    tile.style.setProperty('--by',k>4?'100%':'0%')
    const c=document.createElement('canvas');c.width=284;c.height=400
    tile.append(c);band.append(tile)
    return {tile,c:c.getContext('2d'),k}
  })
  const clip=document.createElement('video')
  clip.muted=true;clip.playsInline=true;clip.loop=true;clip.preload='none'
  let motion=!minimal.matches&&!document.documentElement.dataset.still,drag=false,start=0,last=0,speed=0,x=0,clock=0,raf,paint=-1,hover=false,ended=false
  const control=document.getElementById('pause-film')
  const toggle=()=>{
    if(motion){
      if(!clip.getAttribute('src'))clip.src='/media/film.mp4'
      clip.play().catch(()=>{})
    }else clip.pause()
    control.innerHTML=icon(motion?'pause':'play',16)
    control.setAttribute('aria-label',motion?'Pause gallery':'Play gallery')
  }
  toggle()
  control.onclick=()=>{motion=!motion;toggle();draw(performance.now())}
  band.onpointerdown=e=>{drag=true;band.setPointerCapture(e.pointerId);speed=0;start=e.clientX;last=e.timeStamp}
  band.onpointermove=e=>{
    if(!drag)return
    const delta=e.clientX-start
    x+=delta;speed=Math.max(-1.1,Math.min(1.1,delta/Math.max(8,e.timeStamp-last)))
    start=e.clientX;last=e.timeStamp
    if(!motion)draw(performance.now())
  }
  band.onlostpointercapture=()=>{drag=false}
  band.onpointerenter=()=>{hover=true}
  band.onpointerleave=()=>{hover=false}
  function draw(now){
    cancelAnimationFrame(raf)
    if(ended)return
    const elapsed=Math.min(45,now-clock)
    clock=now
    const width=band.clientWidth, pitch=Math.min(width/3.6,band.clientHeight*.65)
    const range=cells.length*pitch
    if(!drag&&motion){
      x+=elapsed*(speed-(hover ? .008 : .035));speed*=Math.pow(.045,elapsed/1000)
    }
    const refresh=clip.readyState>=2&&clip.currentTime!==paint
    for(let i=0;i<cells.length;i++){
      const {tile,c,k}=cells[i]
      const offset=((x+i*pitch+range/2)%range+range)%range-range/2
      const d=offset/(width/2)
      const h=Math.min(1.7,Math.abs(d))
      const a=pitch*.89
      const pos=offset*(1+.05*h*h)
      tile.style.width=a+'px'
      tile.style.transform='translate(-50%,-50%) translate3d('+pos+'px,'+(h*h*pitch*.17)+'px,0) rotate('+(d*11)+'deg) scale('+(1+h*h*.048)+')'
      if(refresh&&h<1.55){
        const w=clip.videoWidth/5,height=clip.videoHeight/2
        c.drawImage(clip,k%5*w+2,k>4?height+2:2,w-4,height-4,0,0,284,400)
      }
    }
    if(refresh)paint=clip.currentTime
    if(motion)raf=requestAnimationFrame(draw)
  }
  const size=new ResizeObserver(()=>draw(performance.now()))
  size.observe(band);draw(performance.now())
  return ()=>{ended=true;size.disconnect();cancelAnimationFrame(raf);clip.pause();clip.removeAttribute('src');clip.load()}
}
