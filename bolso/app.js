'use strict'
const $=id=>document.getElementById(id)
const source='https://media.githubusercontent.com/media/elifoot98web/elifoot98web/d75db9b97d266a5a7a0886f33050b3ca58ba35ff/src/assets/elifoot/elifoot98.jsdos'
const expected='e66dc48c71d8103456435d56cd95e2d9bd69423f537484305cddaf761dc811a2'
const total=6759047
let database,local=false,ci,input,working=false,storageReady=false,gameOn=false,noticeTimer,saveTimer,tapTimer,ongoing,suspended=false,lastSave,exited=false
let inClub=false,hasPlayed=false,desktop=false,endTimer,finishing=false
let audio,audioOn=false,audioTime=0
const stage=$('stage'),canvas=$('display'),screen2d=canvas.getContext('2d',{alpha:false})
const note=(text,ms=3250)=>{
 clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').hidden=false
 noticeTimer=setTimeout(()=>$('notice').hidden=true,ms)
}
function status(text,ok=false){
 $('status').textContent=text;$('status').parentElement.classList.toggle('ok',ok)
}
function progress(n){
 $('progress').hidden=n==null
 if(n!=null)$('progress').value=n
}
function openStore(){
 return new Promise((ok,fail)=>{
  const req=indexedDB.open('de-bolso-98',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('game')
  req.onsuccess=()=>ok(req.result)
  req.onerror=()=>fail(req.error)
 })
}
function store(key,value){
 const write=value!==undefined
 return new Promise((ok,fail)=>{
  const tx=database.transaction('game',write?'readwrite':'readonly'),table=tx.objectStore('game')
  const req=write?table.put(value,key):table.get(key)
  tx.oncomplete=()=>ok(req.result)
  tx.onabort=()=>fail(tx.error)
 })
}
async function verify(raw){
 const hash=await crypto.subtle.digest('SHA-256',raw)
 const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
 if(hex!==expected)throw Error('Este pacote difere da cópia recebida. Selecione o elifoot98.jsdos de 6,76 MB.')
}
async function offline(){
 const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
 if(reg.active)return
 await Promise.race([navigator.serviceWorker.ready,new Promise((_,fail)=>setTimeout(()=>fail(Error('Não foi possível preparar o modo offline. Tente de novo com internet.')),35000))])
}
async function init(){
 try{
  database=await openStore()
  const [flag,save]=await Promise.all([store('installed'),store('current')])
  lastSave=save
  local=flag===expected
  await offline()
  storageReady=true
  if(local){
   status('Pronto para jogar offline',true)
   $('how').textContent=save?.names?.length?'Carreiras no aparelho: '+save.names.join(', ')+'. Abra pelo menu do Elifoot.':'Na tela do clube, toque em Salvar e aguarde a confirmação.'
   $('local').hidden=true
  }else status('Primeiro acesso · cerca de 9 MB')
  $('boot').textContent=local?'▶  Jogar':'↓  Preparar e jogar'
  $('boot').disabled=false
 }catch(e){
  status('Reabra com internet no Safari fora do modo privado.');$('boot').textContent='Tentar de novo';$('boot').disabled=false
  $('local').hidden=true
 }
}
async function loadBundle(file){
 const original=!file&&local?await store('package'):null
 if(original){
  try{await verify(original);return original}catch{local=false}
 }
 let raw
 if(file){
  if(file.size!==total)throw Error('Escolha o arquivo elifoot98.jsdos original, de 6,76 MB.')
  raw=new Uint8Array(await file.arrayBuffer())
 }else{
  status('Baixando a sua versão…');progress(0)
  try{
   const response=await fetch(source,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(90000)})
   if(!response.ok)throw Error('download')
   const reader=response.body.getReader()
   raw=new Uint8Array(total)
   let pos=0
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    raw.set(value,pos);pos+=value.length;progress(.75*pos/total)
    status('Baixando · '+Math.round(100*pos/total)+'%')
   }
  }catch{throw Error('Não consegui baixar o pacote. Tente com internet ou use o arquivo .jsdos em Arquivos.')}
 }
 status('Conferindo a versão 98.003…')
 await verify(raw)
 await store('package',raw);await store('installed',expected)
 local=true
 return raw
}
function showTap(pt){
 const r=canvas.getBoundingClientRect(),s=stage.getBoundingClientRect(),dot=$('tap')
 dot.style.left=(r.left-s.left+pt.x*r.width/canvas.width)+'px';dot.style.top=(r.top-s.top+pt.y*r.height/canvas.height)+'px'
 dot.hidden=false;clearTimeout(tapTimer);tapTimer=setTimeout(()=>dot.hidden=true,290)
}
// Windows remains open after the game quits. Confirm the plain desktop only
// after seeing the game itself, never during boot.
function inspectFrame(data,w,h){
 if(w!==640||h!==480)return
 const rgb=(x,y)=>{const k=4*(w*y+x);return data[k]*65536+data[k+1]*256+data[k+2]}
 const white=0xf8fcf8
 inClub=rgb(4,32)===white&&rgb(500,24)===white&&rgb(6,40)===white&&rgb(38,20)===0x80
 if(inClub||rgb(0,120)===0x8000&&rgb(0,450)===0x8000)hasPlayed=true
 if(!hasPlayed||finishing)return
 let blue=0
 for(let y=25;y<465;y+=60)for(let x=80;x<630;x+=70)if(rgb(x,y)===0x4080)blue++
 const next=blue>=63
 if(next!==desktop){
  desktop=next;clearTimeout(endTimer)
  if(desktop)endTimer=setTimeout(onDesktop,1050)
 }
}
async function onDesktop(){
 if(!desktop||finishing||document.hidden)return
 finishing=true
 if($('sheet').open)$('sheet').close()
 resume()
 const d=$('saved')
 d.showModal()
 let success=false
 try{
  if(ongoing)await ongoing
  const games=readGames(await ci.persist())
  await commit({...readGames(lastSave?.bytes),...games})
  success=true
  $('savedTitle').textContent=lastSave?'Jogos no aparelho':'Sessão encerrada'
  $('savedText').textContent=lastSave?'Gravação conferida · '+lastSave.names.join(', ')+'. Na próxima abertura, escolha “Quero continuar um jogo”.':'Nenhum arquivo de carreira foi gravado nesta sessão.'
  $('copy').hidden=!lastSave
 }catch{
  $('savedTitle').textContent='Falha ao gravar'
  $('savedText').textContent='Mantenha o app aberto. Libere espaço no aparelho e tente de novo.'
 }finally{
  pause()
  $('reopen').disabled=false
  $('reopen').textContent=success?'Voltar ao início':'Tentar de novo'
  $('reopen').onclick=()=>{
   if(success){location.reload();return}
   d.close();finishing=false;$('reopen').disabled=true;onDesktop()
  }
 }
}
function output(){
 let img,width,height,dirty=false,latest
 const resize=(w,h)=>{
  width=canvas.width=w;height=canvas.height=h;img=screen2d.createImageData(w,h)
 }
 resize(ci.width(),ci.height())
 const events=ci.events()
 events.onFrameSize(resize)
 events.onFrame((rgb,rgba)=>{
  latest=rgb||rgba
  if(!latest||dirty)return
  dirty=true
  requestAnimationFrame(()=>{
   dirty=false
   if(!latest||latest.length<width*height*3)return
   const d=img.data,step=latest.length===d.length?4:3
   for(let j=0,i=0;j<d.length;i+=step,j+=4){
    d[j]=latest[i];d[j+1]=latest[i+1];d[j+2]=latest[i+2];d[j+3]=255
   }
   screen2d.putImageData(img,0,0);inspectFrame(d,width,height)
  })
 })
 events.onSoundPush(samples=>{
  if(!audioOn||!audio||audio.state!=='running'||audioTime>audio.currentTime+.35)return
  const b=audio.createBuffer(1,samples.length,ci.soundFrequency())
  b.getChannelData(0).set(samples)
  const src=audio.createBufferSource();src.buffer=b;src.connect(audio.destination)
  audioTime=Math.max(audio.currentTime+.01,audioTime);src.start(audioTime);audioTime+=b.duration
 })
 events.onMessage((type,...args)=>{
  if(args.some(a=>typeof a==='string'&&/\.e98\b/i.test(a))){
   clearTimeout(saveTimer);saveTimer=setTimeout(()=>record(false),3600)
  }
 })
 events.onExit(()=>{exited=true;note('Sessão encerrada. Use Menu para reiniciar.',8000)})
}
async function boot(file){
 if(working)return
 if(!storageReady){location.reload();return}
 working=true;$('boot').disabled=$('local').disabled=true
 try{
  const request=navigator.storage?.persist?.();request?.catch(()=>{})
  const raw=await loadBundle(file)
  const parts=[raw]
  if(lastSave?.bytes)parts.push(lastSave.bytes.slice())
  emulators.pathPrefix=new URL('./',location.href).href
  status('Iniciando Windows e Elifoot…');progress(.76)
  ci=await emulators.dosboxWorker(parts,{onExtractProgress:(_,n,i,len)=>{if(len)progress(.76+.23*i/len)}})
  output()
  $('home').hidden=true;$('game').hidden=false;gameOn=true
  input=controls(ci,stage,canvas,showTap)
  ci.mute()
  note('Pronto para jogar offline. Aguarde a tela do Elifoot.',3800)

 }catch(e){
  console.error(e.message)
  if(ci){try{await ci.exit()}catch{}ci=null}
  status(e.name==='QuotaExceededError'?'Falta espaço para salvar neste iPhone.':e.message||'Não consegui abrir o jogo.')
  $('local').hidden=false;$('boot').textContent='Tentar de novo'
 }finally{working=false;progress(null);$('boot').disabled=$('local').disabled=false}
}

// Keep the small DOS save files. The installed Windows system image is immutable.
const saveDir='d/eli98/jogos/'
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i])
function readGames(bytes,imported=false){
 const map={}
 if(!bytes?.length)return map
 let expanded=0
 const files=fflate.unzipSync(bytes,{filter:f=>{
  const name=f.name.replaceAll('\\','/')
  if(!(imported||name.toLowerCase().startsWith(saveDir))||!name.toLowerCase().endsWith('.e98'))return false
  if(!f.originalSize)return false
  if(f.originalSize>4e6||(expanded+=f.originalSize)>16e6)throw Error('Tamanho inválido.')
  return true
 }})
 for(const [path,v] of Object.entries(files)){
  const name=path.replaceAll('\\','/').split('/').pop()
  if(/^[^./\\:<>|?*"]{1,8}\.e98$/i.test(name)&&v.length)map[saveDir+name.toUpperCase()]=v
 }
 return map
}
async function commit(files){
 const names=Object.keys(files)
 if(!names.length)return
 const previous=readGames(lastSave?.bytes)
 if(Object.keys(previous).length===names.length&&names.every(k=>same(files[k],previous[k])))return
 const record={bytes:fflate.zipSync(files,{level:4}),names:names.map(n=>n.slice(saveDir.length)),time:Date.now()}
 if(lastSave)await store('previous',lastSave)
 await store('current',record);lastSave=record
}
async function record(manual=true){
 if(finishing)return
 if(!ci||exited){if(manual)note('Reabra o jogo pelo Menu.');return}
 if(ongoing)await ongoing
 if(suspended||ongoing||document.hidden)return
 if(manual){note('Conferindo jogos no disco…');$('save').disabled=true}
 const task=(async()=>{
  const recent=readGames(await ci.persist())
  const old=lastSave
  const files={...readGames(lastSave?.bytes),...recent}
  const prev=readGames(lastSave?.bytes)
  if(Object.keys(recent).some(k=>!same(prev[k],recent[k]))){
   // Never replace a save while the guest is still writing it.
   await new Promise(done=>setTimeout(done,650))
   const stable=readGames(await ci.persist())
   if(Object.keys(recent).some(k=>!same(recent[k],stable[k]))){
    clearTimeout(saveTimer);saveTimer=setTimeout(()=>record(false),3400)
    return
   }
   await commit(files)
  }
  if(lastSave&&old!==lastSave)note('Gravado neste aparelho · '+lastSave.names.join(', '),4500)
  else if(manual)note(lastSave?'Cópia em dia · '+lastSave.names.join(', '):'Na tela do clube, escolha Elifoot → Sair e aguarde.',5200)
 })().catch(e=>{console.error(e.message);note('Falha ao copiar o disco. Confira o espaço disponível no aparelho.',5600)})
 ongoing=task
 try{await task}finally{ongoing=null;$('save').disabled=false;if(document.hidden)pause()}
}
function pause(){
 input?.reset()
 if(ci&&!suspended&&!exited&&!ongoing){ci.pause();suspended=true}
}
function resume(){
 if(ci&&suspended&&!document.hidden&&!exited){ci.resume();suspended=false}
}
function describe(){
 $('state').textContent=lastSave?'No aparelho · '+lastSave.names.join(', ')+' · '+new Date(lastSave.time).toLocaleString('pt-BR'):'Nenhuma carreira gravada neste aparelho.'
 $('backup').disabled=!lastSave
}
async function exportGames(){
 if(!lastSave)return
 const name='Carreiras-98.zip',file=new File([lastSave.bytes],name,{type:'application/zip'})
 if(navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file],title:'Jogos salvos'});return}catch(e){if(e.name==='AbortError')return}
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function importGames(file){
 if(!file)return
 try{
  if(file.size>16e6)throw Error()
  const raw=new Uint8Array(await file.arrayBuffer())
  const games=/\.e98$/i.test(file.name)?readGames(fflate.zipSync({[file.name]:raw}),true):readGames(raw,true)
  const names=Object.keys(games)
  if(!names.length)throw Error()
  if(!confirm('Importar '+names.length+' arquivo(s) e reiniciar? Jogos com o mesmo nome serão substituídos. Salve antes de continuar.'))return
  if(ongoing)await ongoing
  await commit({...readGames(lastSave?.bytes),...games})
  location.reload()
 }catch{$('state').textContent='Escolha um arquivo .E98 ou um ZIP com jogos salvos.'}
}
function toggleKeyboard(){
 $('keys').hidden=!$('keys').hidden
 $('typing').setAttribute('aria-pressed',String(!$('keys').hidden))
 $('hint').hidden=!$('keys').hidden
}
function addKeys(tactics=false){
 $('keys').replaceChildren()
 if(tactics){
  const formations=['3-3-4','3-4-3','4-2-4','4-3-3','4-4-2','4-5-1','5-2-3','5-3-2','5-4-1','5-5-0','6-3-1','6-4-0']
  for(let i=0;i<3;i++){
   const row=document.createElement('div')
   for(let j=i*4;j<(i+1)*4;j++){
    const b=document.createElement('button');b.dataset.key=290+j;b.className='formation';b.textContent=formations[j]
    row.append(b)
   }
   $('keys').append(row)
  }
  const back=document.createElement('button');back.textContent='ABC · Voltar ao teclado'
  back.onclick=()=>addKeys();$('keys').append(back);return
 }
 for(const keys of ['1234567890','QWERTYUIOP','ASDFGHJKL','ZXCVBNM',['←','↑','↓','→','Espaço']]){
  const row=document.createElement('div')
  for(const key of keys){
   const b=document.createElement('button')
   b.textContent=key
   b.dataset.key=({'←':263,'↑':265,'↓':264,'→':262,'Espaço':32})[key]||key.charCodeAt(0)
   if(key.length>1)b.className='long'
   row.append(b)
  }
  $('keys').append(row)
 }
 const toggle=document.createElement('button')
 toggle.textContent='Táticas';toggle.className='tactics';toggle.onclick=()=>addKeys(true)
 $('keys').lastElementChild.append(toggle)
}
addKeys()
$('game').onclick=e=>{const k=e.target.closest('[data-key]');if(k)input.key(+k.dataset.key)}
addEventListener('keydown',e=>{
 if(!gameOn||$('sheet').open||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
 const map={Enter:257,Escape:256,Backspace:259,Tab:258,ArrowUp:265,ArrowDown:264,ArrowLeft:263,ArrowRight:262}
 const k=map[e.key]||(/^[a-zA-Z0-9 ]$/.test(e.key)?e.key.toUpperCase().charCodeAt(0):0)
 if(k){e.preventDefault();input.key(k)}
})
$('boot').onclick=()=>boot()
$('local').onclick=()=>$('file').click()
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)boot(f)}
$('typing').onclick=toggleKeyboard
$('zoom').onclick=()=>input.change()
$('save').onclick=()=>{
 if(!inClub){note('Na tela do clube, use Elifoot → Sair. Aguarde a confirmação da gravação.',5600);return}
 if(confirm('Salvar e sair do Elifoot? Aguarde a confirmação antes de fechar o app.')){
  input.saveAndQuit()
  note('Aguarde a gravação. Se o jogo continuar aberto, use Elifoot → Sair.',3900)
 }
}
$('copy').onclick=exportGames
$('saved').oncancel=e=>e.preventDefault()
$('menu').onclick=async()=>{
 if(!exited)await record(false)
 if(finishing)return
 describe();pause();$('sheet').showModal()
}
$('sheet').onclose=resume
$('close').onclick=$('back').onclick=()=>$('sheet').close()
$('fit').onclick=()=>{input.scale(1);$('sheet').close()}
$('backup').onclick=exportGames
$('restore').onclick=()=>$('import').click()
$('import').onchange=e=>{const f=e.target.files[0];e.target.value='';importGames(f)}
$('restart').onclick=()=>{if(confirm('Reiniciar? Tudo que não foi salvo dentro do jogo será perdido.'))location.reload()}
$('sound').onclick=async()=>{
 try{
  if(!audioOn){audio=audio||new AudioContext();await audio.resume();ci.unmute()}
  else ci.mute()
  audioOn=!audioOn;$('sound').textContent=audioOn?'Som ligado':'Som desligado'
 }catch{$('sound').textContent='Sem áudio'}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(desktop&&!finishing)onDesktop();else if(!$('sheet').open&&!finishing)resume()})
window.addEventListener('pagehide',pause)
window.addEventListener('pageshow',()=>{if(!$('sheet').open&&!finishing)resume()})
init()
