'use strict'
const $=s=>document.querySelector(s)
let link, timeout
function lock(){
  clearTimeout(timeout)
  $('iframe').src='about:blank'
  if(link)URL.revokeObjectURL(link)
  link=null
  $('section').hidden=true
  $('main').hidden=false
  $('#code').value=''
}
$('#lock').onclick=lock
addEventListener('pagehide',lock)
document.addEventListener('visibilitychange',()=>{clearTimeout(timeout);if(document.hidden&&link)timeout=setTimeout(lock,300000)})
async function bytes(name){
 const r=await fetch(name,{cache:'no-store',credentials:'omit'})
 if(!r.ok)throw Error('download')
 return new Uint8Array(await r.arrayBuffer())
}
async function unpack(b,key){
 const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(16,28)},key,b.slice(28))
 return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}
$('form').onsubmit=async e=>{
 e.preventDefault()
 const button=$('form button')
 button.disabled=true;button.textContent='正在解锁…';$('#hint').textContent=''
 try{
  if(!globalThis.crypto?.subtle||!globalThis.DecompressionStream)throw Error('browser')
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode($('#code').value),'PBKDF2',false,['deriveKey'])
  $('#code').value=''
  const payload=await bytes('board.bin')
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:1000000,salt:payload.slice(0,16)},k,{name:'AES-GCM',length:256},false,['decrypt'])
  const batch=JSON.parse(new TextDecoder().decode(await unpack(payload,key)))
  if(!/^ui-[a-f0-9]{20}\.bin$/.test(batch.ui))throw Error('download')
  const ui=await unpack(await bytes(batch.ui),key)
  const content=new Blob([batch.start,ui],{type:'text/html;charset=utf-8'})
  link=URL.createObjectURL(content)
  $('iframe').src=link
  $('section').hidden=false;$('main').hidden=true
 }catch(err){
  $('#hint').textContent=err.message==='browser'?'请用新版浏览器打开。':err.name==='OperationError'?'访问码有误，或文件校验失败。':'暂时无法加载，请刷新重试。'
 }finally{button.disabled=false;button.textContent='解锁看板'}
}
