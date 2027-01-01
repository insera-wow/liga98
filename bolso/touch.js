'use strict'
// Input bridge for the 640 × 480 Windows desktop. Serialize key and pointer
// edges so a slow guest never receives a whole press in one emulated tick.
function controls(ci,stage,canvas,signal) {
 const wait=t=>new Promise(ok=>setTimeout(ok,t))
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
 let jobs=Promise.resolve(),position=null,previous=null,when=0,clicks=0,epoch=0
 function queue(fn){
  const request=epoch
  jobs=jobs.then(async()=>{if(request===epoch)await fn(request)}).catch(()=>{position=null})
 }
 function key(k){
  queue(async()=>{ci.sendKeyEvent(k,true);await wait(48);ci.sendKeyEvent(k,false);await wait(35)})
 }
 function saveAndQuit(){
  queue(async()=>{
   ci.sendKeyEvent(342,true);await wait(70)
   ci.sendKeyEvent(293,true);await wait(65)
   ci.sendKeyEvent(293,false);await wait(45)
   ci.sendKeyEvent(342,false)
  })
 }
 function button(pt,right=false){
  const now=performance.now()
  if(previous&&now-previous.time<365&&Math.hypot(previous.x-pt.x,previous.y-pt.y)<18)pt={x:previous.x,y:previous.y}
  previous={...pt,time:now}
  signal(pt)
  queue(async id=>{
   const step=async(x,y)=>{if(id===epoch)ci.sendMouseRelativeMotion(x,y);await wait(27)}
   if(!position||performance.now()-when>2400||clicks>=7){
    for(let i=0;i<4&&id===epoch;i++)await step(-200,-200)
    position={x:0,y:0};clicks=0
   }
   // At low speeds the guest moves a pixel per unit. Above two it moves two.
   const units=d=>clamp(Math.abs(d)<=2?d:Math.abs(d)<6?Math.sign(d)*2:Math.trunc(d/2),-90,90)
   const pixels=u=>Math.abs(u)>2?u*2:u
   for(let n=0;n<10&&id===epoch;n++){
    const dx=units(pt.x-position.x),dy=units(pt.y-position.y)
    if(!dx&&!dy)break
    await step(dx,dy)
    if(id!==epoch)return
    position.x+=pixels(dx);position.y+=pixels(dy)
   }
   if(id!==epoch){position=null;return}
   ci.sendMouseButton(right?1:0,true);await wait(60)
   ci.sendMouseButton(right?1:0,false);clicks++
   when=performance.now();await wait(45)
  })
 }
 const lens=document.getElementById('lens'),pen=lens.getContext('2d')
 const fingers=new Map()
 let zoom=1,x=0,y=0,w=640,h=480,start=null,pinch=null,hold,aim=false,pan=false
 function bounds(){
  const r=stage.getBoundingClientRect()
  w=Math.min(r.width,r.height*4/3);h=w*.75
  const dx=Math.max(0,(w*zoom-r.width)/2),dy=Math.max(0,(h*zoom-r.height)/2)
  x=clamp(x,-dx,dx);y=clamp(y,-dy,dy)
  Object.assign(canvas.style,{width:w*zoom+'px',height:h*zoom+'px',left:((r.width-w*zoom)/2+x)+'px',top:((r.height-h*zoom)/2+y)+'px'})
  document.getElementById('zoom').textContent=zoom===1?'1×':zoom.toFixed(1).replace('.0','')+'×'
 }
 function scale(z){zoom=z;x=y=0;bounds()}
 new ResizeObserver(bounds).observe(stage);bounds()
 const point=(p,limit=false)=>{
  const r=canvas.getBoundingClientRect()
  let u=(p.x-r.left)/r.width,v=(p.y-r.top)/r.height
  if(!limit&&(u<0||u>1||v<0||v>1))return null
  return {x:clamp(Math.floor(u*canvas.width),0,canvas.width-1),y:clamp(Math.floor(v*canvas.height),0,canvas.height-1)}
 }
 const pair=()=>{
  const [a,b]=[...fingers.values()]
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 function magnify(p){
  const pt=point(p,true)
  lens.hidden=false
  const r=stage.getBoundingClientRect()
  lens.style.left=clamp(p.x-76,r.left+4,r.right-156)+'px'
  lens.style.top=(p.y>126?p.y-122:p.y+55)+'px'
  pen.fillStyle='#182528';pen.fillRect(0,0,300,170)
  pen.imageSmoothingEnabled=false
  pen.drawImage(canvas,pt.x-30,pt.y-17,60,34,0,0,300,170)
  pen.fillStyle='#ff523c';pen.fillRect(148,68,4,34);pen.fillRect(133,83,34,4)
 }
 const xy=e=>({x:e.clientX,y:e.clientY})
 stage.addEventListener('contextmenu',e=>e.preventDefault())
 stage.onpointerdown=e=>{
  e.preventDefault()
  if(fingers.size>=2)return
  stage.setPointerCapture(e.pointerId)
  const p=xy(e)
  fingers.set(e.pointerId,p)
  clearTimeout(hold)
  if(fingers.size===2){
   pinch={...pair(),x0:x,y0:y,z:zoom}
   start=null;aim=false;lens.hidden=true;return
  }
  start={...p,x0:x,y0:y};pan=false
  hold=setTimeout(()=>{if(start&&!pan){aim=true;magnify(fingers.get(e.pointerId)||p)}},360)
 }
 stage.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return
  const p=xy(e)
  fingers.set(e.pointerId,p)
  if(fingers.size===2&&pinch){
   const m=pair(),r=stage.getBoundingClientRect()
   zoom=clamp(pinch.z*m.d/pinch.d,1,3.5)
   x=m.x-r.left-r.width/2-(pinch.x-r.left-r.width/2-pinch.x0)*zoom/pinch.z
   y=m.y-r.top-r.height/2-(pinch.y-r.top-r.height/2-pinch.y0)*zoom/pinch.z
   bounds();return
  }
  if(!start)return
  if(aim)return magnify(p)
  if(Math.hypot(p.x-start.x,p.y-start.y)>9)pan=true
  if(pan){clearTimeout(hold);x=start.x0+p.x-start.x;y=start.y0+p.y-start.y;bounds()}
 }
 function finish(e){
  if(!fingers.delete(e.pointerId))return
  clearTimeout(hold)
  if(start&&!pan&&e.type==='pointerup'){
   const pt=point(xy(e),aim)
   if(pt)button(pt,e.button===2)
  }
  lens.hidden=true;start=pinch=null;aim=false
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,finish)
 return {key,saveAndQuit,scale,change:()=>scale(zoom<1.4?1.6:zoom<2?2.3:1),reset:()=>{epoch++;position=null;previous=null;clearTimeout(hold);fingers.clear();start=pinch=null;aim=false;lens.hidden=true}}
}
