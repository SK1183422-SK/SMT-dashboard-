import {crc32,deflateSync} from 'node:zlib'

// A deterministic wallpaper for the review UI. Render once at build time so
// a phone never needs to shade a full-screen animation while reading a table.
const {exp,cos,sin,abs}=Math
function blend(t){
 t=Math.max(0,Math.min(1,t))
 return t*t*(3-2*t)
}
function chunk(name,bytes){
 const out=Buffer.alloc(12+bytes.length)
 out.writeUInt32BE(bytes.length)
 out.write(name,4)
 bytes.copy(out,8)
 out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4)
 return out
}
export function sea(width=1856,height=1024){
 const header=Buffer.alloc(13)
 header.writeUInt32BE(width);header.writeUInt32BE(height,4)
 header[8]=8;header[9]=2
 const stride=width*3+1
 const pixels=Buffer.alloc(stride*height),previous=new Uint8Array(height*3)
 const channel=x=>Math.min(255,Math.max(0,Math.round(x)))
 for(let i=0;i<width;i++){
  const x=i/width
  const east=blend((x-.18)*1.6)
  const glint=.45+.55*sin(x*6.1-1.6)
  const a=.14+.38*cos((x-.12)*3.2)+.052*sin(11*x)
  const b=.438+.18*cos(5.65*x-1.66)+.049*sin(9*x)
  const c=.525-.29*sin(3.35*x-1.45)+.048*cos(x*11.9)
  const d=.64+.12*cos(6*x-1.31)+.047*cos(13*x-1)
  const haze=.42*sin(5*x+3)+.54
  let r,g,l
  const light=(v,R,G,B)=>{r+=v*R;g+=v*G;l+=v*B}
  const tint=(v,R,G,B)=>{r+=(R-r)*v;g+=(G-g)*v;l+=(B-l)*v}
  for(let j=0;j<height;j++){
   const y=j/height
   const glow=(v,w)=>exp(-abs(v/w))
   r=8;g=22;l=59
   light(east,7,13,26)
   light(glow(y-a,.15)*(.52+.65*east),24,41,128)
   light(glow(y-a,.022)*east,22,76,92)
   light(glow(y-a,.0028)*east,79,85,78)
   light(glow(y-b,.21)*(.7+.4*glint),22,74,134)
   light(glow(y-b,.038),13,41,45)
   light(glow(y-b,.0015),86,105,118)
   const upper=blend((y-b+.001)/.01)
   tint(upper*.93,22+65*x,55+17*x,154+38*x)
   light(glow(y-b-.05,.095)*upper,32,41,71)
   const shelf=blend((y-c+.001)/.008)
   tint(shelf*.94,10+9*x,24+20*x,86+22*x)
   light(glow(y-c,.12)*(.35+.55*east),3,92,80)
   light(glow(y-c,.013)*(.33+.67*east),63,62,65)
   light(glow(y-c,.0017),132,96,57)
   light(glow(y-c-.016,.0013)*east,21,52,50)
   light(glow(y-c-.036,.003)*east,26,32,17)
   const sheen=glow(y-d,.19)
   light(sheen,41+44*haze,68,101)
   light(glow(y-d+.08,.061)*haze,38,5,44)
   light(glow(y-d,.03),65,66,42)
   light(glow(y-d,.0027),85,74,38)
   tint(blend((y-d)/.011)*.86,55+47*haze,105,214)
   light(glow(y-d-.1,.09),32,45,60)
   // Leave a quiet ink-blue portion behind the page title.
   tint((1-blend((x-.23)/.32))*(1-blend((y-.36)/.27))*.74,7+13*y,20+34*y,61+55*y)
   tint(blend((y-.51)/.46),221+17*haze,241,255)
   tint(blend((y-.82)/.18),234,244,254)
   const z=j*stride+1+i*3
   // PNG Sub filter
   pixels[j*stride]=1
   for(let k=0;k<3;k++){
    const n=channel(k===0?r:k===1?g:l)
    pixels[z+k]=n-previous[j*3+k]
    previous[j*3+k]=n
   }
  }
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels,{level:8})),chunk('IEND',Buffer.alloc(0))])
}
