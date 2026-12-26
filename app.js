'use strict'
const $=s=>document.querySelector(s), el=id=>document.getElementById(id)
const paths={search:'M20 20L15 15 M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',eye:'M2 12Q12 -2 22 12Q12 26 2 12 M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',fit:'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',tree:'M12 22V10 M12 16Q2 16 2 6Q12 6 12 16 M12 16Q22 16 22 6Q12 6 12 16 M12 10Q6 6 12 1Q18 6 12 10'}
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
const pt=(r,t)=>[r*Math.sin(t*Math.PI/180),-r*Math.cos(t*Math.PI/180)]
function arc(r,R,s,e){
 const a=pt(r,s),b=pt(R,s),c=pt(R,e),d=pt(r,e),f=+(e-s>180)
 return `M${a}L${b}A${R} ${R} 0 ${f} 1 ${c}L${d}A${r} ${r} 0 ${f} 0 ${a}Z`
}
const colors=['#d8be97','#95b59d','#94b6c8','#cf9a91']
function front(){
 let out='<svg viewBox="-268 -270 536 312" aria-hidden="true">'
 for(let k=0;k<5;k++)for(let j=0;j<4*2**k;j++){
  const w=192/(4*2**k),s=-96+w*j,R=91+k*37
  out+=`<path d="${arc(R-37,R,s,s+w)}" fill="${colors[Math.floor(j/2**k)]}" fill-opacity="${.93-.12*k-.045*(j%3)}" stroke="#fbf9f1" stroke-width="1.6"/>`
 }
 for(let j=-96;j<=96;j+=1.5)out+=`<path d="M${pt(244,j)}L${pt(j%12?249:258,j)}" stroke="#867860" stroke-width="1" opacity=".65"/>`
 el('art').innerHTML=out+'<g transform="translate(-22,-29) scale(1.84)" fill="none" stroke="#485e4e" stroke-width="1.1" stroke-linecap="round"><path d="'+paths.tree+'"/></g></svg>'
}
front()
el('eye').innerHTML=icon('eye')
el('eye').onclick=()=>{const p=el('pass');p.type=p.type==='password'?'text':'password';el('eye').title=p.type==='text'?'Скрыть пароль':'Показать пароль'}
function un64(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
 const bytes=atob(s),buf=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)buf[i]=bytes.charCodeAt(i)
 return buf
}
let db,people,root,focus,tab=0,mode='fan',depth=4
const stage=el('stage'),paper=el('paper'),side=el('side'),finder=el('finder'),viewer=el('viewer')
// Store a non-extractable CryptoKey only after an explicit opt-in and successful authentication.
const keySlot=location.pathname.replace(/index[.]html$/,'')
function deviceKey(action,key){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('family-archive-access',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('access')
  req.onerror=()=>reject(req.error)
  req.onblocked=()=>reject(Error('blocked'))
  req.onsuccess=()=>{
   const conn=req.result
   try{
    const tx=conn.transaction('access',action==='get'?'readonly':'readwrite')
    const store=tx.objectStore('access')
    const op=action==='put'?store.put(key,keySlot):action==='delete'?store.delete(keySlot):store.get(keySlot)
    tx.oncomplete=()=>resolve(op.result)
    tx.onabort=()=>reject(tx.error)
   }catch(err){reject(err)}finally{conn.close()}
  }
 })
}
const remember=el('remember')
remember.onchange=()=>{el('rememberInfo').hidden=!remember.checked}
function notice(text){
 const n=el('notice')
 n.textContent=text;n.hidden=false
 setTimeout(()=>n.hidden=true,7000)
}
let opening=false
async function unlock(saved){
 if(opening||db)return
 opening=true
 const msg=el('error'),pwd=el('pass'),optIn=remember.checked
 el('enter').disabled=remember.disabled=pwd.disabled=true
 msg.className='';msg.textContent='Открываем архив…'
 try{
  if(!globalThis.crypto?.subtle||typeof archive==='undefined')throw Error('load')
  const [iterations,salt,iv,data]=archive
  const master=saved||await crypto.subtle.importKey('raw',encode(pwd.value.trim()),'PBKDF2',false,['deriveKey'])
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un64(salt),iterations},master,{name:'AES-GCM',length:256},false,['decrypt'])
  const buffer=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(iv)},key,un64(data))
  const parsed=JSON.parse(new TextDecoder().decode(buffer))
  if(!saved&&optIn){
   try{await deviceKey('put',master)}catch{notice('Браузер не смог запомнить вход. Архив открыт до закрытия страницы.')}
  }
  db=parsed
  notesKey=localKey(master).catch(()=>null)
 }catch(err){
  if(saved&&err.name==='OperationError')await deviceKey('delete').catch(()=>{})
  msg.className='bad'
  msg.textContent=err.message==='load'?'Проверьте загрузку файлов и защищённое соединение.':saved?'Сохранённый вход недоступен. Введите пароль ещё раз.':'Архив не открылся. Проверьте пароль.'
  el('enter').disabled=remember.disabled=pwd.disabled=false
  pwd.select();opening=false;return
 }
 pwd.value='';el('gate').remove();el('app').hidden=false
 people=[null,...db.people];root=focus=37;lastSize=[innerWidth,innerHeight]
 const group=el('branches')
 for(const item of db.branches||[]){
  const button=document.createElement('button')
  button.textContent=item.label;button.dataset.branch=item.root
  button.title='Предки · '+fullname(get(item.root))
  group.append(button)
 }
 group.hidden=!group.childElementCount
 go(0)
}
el('login').onsubmit=e=>{e.preventDefault();unlock()}
el('brand').innerHTML=icon('tree',24)+'<span>Родословная</span>'
el('search').innerHTML=icon('search')+'<span>Поиск</span><kbd>Ctrl K</kbd>'
el('lock').innerHTML=icon('lock')
el('lock').onclick=async()=>{
 el('lock').disabled=true
 const forgotten=deviceKey('delete').then(()=>true,()=>false)
 await writing
 if(!await forgotten){
  location.replace(location.pathname+'?locked=1')
  return
 }
 location.replace(location.pathname)
}
function showBranch(id){
 closing?.cancel();closing=null
 root=focus=id;depth=Math.max(2,ancestry(id))
 panelOpen=false;side.hidden=true;mode='fan';go(0,true)
}
el('brand').onclick=()=>showBranch(37)
const names=['Древо','Документы','Хроника','Места','История']
const tabs=['История','Семья','Источники','Заметки']
const appear=node=>{if(!reduced.matches)node.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})}
const pageScroll=[]
let panelTab=0,panelOpen=false,closing
function hideProfile(){
 panelOpen=false
 if(side.hidden||closing)return
 if(reduced.matches){side.hidden=true;return}
 closing=side.animate([{opacity:1},{opacity:0,transform:innerWidth<=650?'translateY(65px)':'translateX(85px)'}],{duration:190,easing:'ease-in'})
 closing.onfinish=()=>{side.hidden=true;closing=null}
}
function go(i,redraw=false){
 if(tab)pageScroll[tab]=paper.scrollTop
 el('branches').hidden=i===1||!el('branches').childElementCount
 tab=i;stage.hidden=i!==0;el('tools').hidden=!!i;paper.hidden=!i;el('near').hidden=true
 el('nav').innerHTML=names.map((n,j)=>`<button data-tab="${j}" class="${i===j?'selected':''}">${n}</button>`).join('')
 if(!i){
  if(redraw||!stage.firstChild)draw()
  else camera.paint(camera.state)
  if(!reduced.matches)stage.animate([{opacity:0},{opacity:1}],{duration:270})
  if(panelOpen)profile(focus,panelTab,false)
  return
 }
 side.hidden=true
 let page=el('page'+i)
 for(const node of paper.children)node.hidden=true
 if(!page){
  page=document.createElement('div')
  page.id='page'+i;page.className='page'
  page.innerHTML=[null,docs,historyPage,places,story][i]()
  paper.append(page)
  if(i===3)initAtlas()
 }
 page.hidden=false
 if(i===1&&docRoot!==root){
  docRoot=root
  selectCollection(library.branches.find(b=>b.root===root)?.root||0)
  pageScroll[1]=0
 }
 if(i===3&&atlas.width!==atlas.el.clientWidth)flyPlace(placeId,0)
 paper.scrollTop=pageScroll[i]||0;appear(page)
}
const all=()=>db.people, get=i=>people[i], fullname=a=>a.full||a.name
const initials=a=>[a.first?.[0],a.surname?.[0]].join('')||'?'
const num=n=>String(n).padStart(2,'0')
function avatar(a){return `<span class="avatar ${a.id===37?'center':a.sex==='Ж'?'fem':''}">${initials(a)}</span>`}
function label(a){return !a.first?a.name+' · '+num(a.id):a.name}
function row(i){
 const a=get(i)
 return `<button data-id="${i}" class="item">${avatar(a)}<div>${fullname(a)}<div class="sub">${[a.maiden?'до брака '+a.maiden:'',a.familyAlias?'по воспоминаниям · '+a.familyAlias+'?':'',a.years,'Уровень '+a.level,'№ '+num(i)].filter(Boolean).join(' · ')}</div></div><span>›</span></button>`
}
function siblings(a){
 return [...new Set(a.parents.flatMap(k=>get(k).children))].filter(k=>k!==a.id)
}
function siblingGroups(a){
 const groups=new Map()
 for(const id of siblings(a)){
  const b=get(id),common=a.parents.filter(i=>b.parents.includes(i))
  let title='Братья и сёстры'
  if(a.parents.length===2&&b.parents.length===2&&common.length===1){
   const sex=get(common[0]).sex
   const which=sex==='Ж'?'по матери':sex==='М'?'по отцу':'по одному родителю'
   title='Братья и сёстры '+which
  }
  if(!groups.has(title))groups.set(title,[])
  groups.get(title).push(id)
 }
 return [...groups]
}
function ancestry(i){
 const parents=get(i).parents
 return parents.length?1+Math.max(...parents.map(ancestry)):1
}
function vital(a,field){
 const values=[...new Set(a.versions.map(v=>v[field]).filter(Boolean))]
 return values.length?`<div class="fact"><small>${field==='birth'?'Рождение':a.id===9?'Пропажа без вести':'Смерть'}</small>${values.join('<br>')}</div>`:''
}
function familyRecord(a){
 const notes=[...new Set(a.versions.flatMap(v=>v.notes))]
 const archiveFacts=a.archiveNote?`<section><small>По метрической книге</small><p>${a.archiveNote}</p></section>`:''
 if(!a.versions.length)return archiveFacts
 return `<section><small>Семейный GED</small>
 ${a.maiden&&!a.archivalMaiden?`<div class="fact"><small>До брака</small>${a.maiden}</div>`:''}
 ${vital(a,'birth')}${vital(a,'death')}
 ${a.unions.filter(u=>u.date&&!u.archival).map(u=>`<div class="fact"><small>Брак · ${u.date}</small>${fullname(get(u.partner))}</div>`).join('')}
 ${notes.length?`<div class="note">${notes.join('<br>')}</div>`:''}
 ${a.versions.length>1?'<p class="muted">Две записи сведены в одну карточку. Исходные варианты доступны на вкладке «Источники».</p>':''}</section>${archiveFacts}`
}
function evidence(a){
 return a.versions.map(v=>`<section><small>Genotek · запись ${v.record}</small><p>${v.names.map(n=>n.replaceAll('/','')).join('<br>')||'Без имени'}</p>
 ${v.birth?`<p>Рождение · ${v.birth}</p>`:''}
 ${v.death?`<p>${a.id===9?'Пропажа без вести':'Смерть'} · ${v.death}</p>`:''}
 ${v.notes.join('<br>')}
 ${v.media.length?`<p class="muted">В выгрузке есть только внешние ссылки. Срок их действия мог истечь.</p>${v.media.map((u,j)=>source(u,'Фото '+(j+1)+' ↗')).join(' · ')}`:''}</section>`).join('')
}
function mark(){
 stage.querySelectorAll('.chosen,.related').forEach(n=>n.classList.remove('chosen','related'))
 stage.querySelectorAll(`[data-id="${focus}"]`).forEach(n=>n.classList.add('chosen'))
 stage.querySelectorAll('[data-line~="'+focus+'"]').forEach(n=>n.classList.add('related'))
}
function profile(i,which=0,fly=true){
 finder.close()
 if(tab){panelOpen=false;go(0)}
 closing?.cancel();closing=null
 const changed=focus!==i||side.hidden||fly
 focus=i;panelTab=which;panelOpen=true
 const a=get(i),sib=siblingGroups(a)
 const group=(t,v)=>v.length?`<section><small>${t}</small>${v.map(row).join('')}</section>`:''
 const files=db.docs.filter(d=>d.who.includes(i))
 const facts=db.findings.filter(d=>d.who.includes(i))
 const about=`${familyRecord(a)}<section>
 <p>${a.parents.length?'Родители · '+a.parents.map(k=>label(get(k))).join(' и '):'Родители в файле не указаны.'}</p>
 ${a.partner.length?'<p>Пара · '+a.partner.map(k=>label(get(k))).join(', ')+'</p>':''}
 <button class="linkbtn" data-panel="1">Все связи ›</button></section>
 ${facts.map(finding).join('')}
 ${files.filter(d=>d.index>1).slice(0,2).map(docRow).join('')}`
 const proof=`${evidence(a)}${a.src?`<p class="muted">На снимке · ${a.originalName}${a.originalHidden?' · ещё '+a.originalHidden:''}${a.ribbon?' · с лентой':''}</p>`:''}
 ${files.map(docRow).join('')}${facts.map(finding).join('')}`
 const family=group('Родители',a.parents)+a.unions.map(u=>group(u.date?'Брак · '+u.date:'Пара',[u.partner])+group('Дети этой пары',u.children)).join('')+sib.map(([title,ids])=>group(title,ids)).join('')||'<p class="note">В семейном файле нет связанных записей.</p>'
 const journal=`<p class="muted">Записи шифруются и хранятся только в этом браузере. При очистке данных сайта они исчезнут.</p><textarea id="memo" rows="7" maxlength="12000" autocomplete="off" spellcheck="false" aria-label="Личная заметка" disabled></textarea><p class="muted" id="status" role="status">Открываем запись…</p>`
 side.innerHTML=`<div class="bar"><small>Уровень ${a.level} · № ${num(i)} · ${a.sex}</small><div class="grow"></div><button class="dismiss" data-do="hide" aria-label="Закрыть карточку">×</button></div>
 <div class="portrait">${avatar(a)}<h2>${fullname(a)}</h2></div>
 <button class="dark" data-do="focus">Показать в центре древа</button>
 <div class="subnav">${tabs.map((t,j)=>`<button data-panel="${j}" aria-pressed="${which===j}">${t}</button>`).join('')}</div>
 <div id="bio">${[about,family,proof,journal][which]}</div>`
 side.hidden=false;side.scrollTop=0;appear(el('bio'))
 if(which===3)openNote(i)
 if(fly&&changed)centerOn(i)
 mark()
}
function finding(f){
 return `<section><small>${f.trust}</small><h3>${f.title}</h3><p>${f.body}</p>${f.url?source(f.url):''} ${f.doc!=null?`<button class="linkbtn" data-pic="${f.doc}">К документу ↗</button>`:''}</section>`
}
// The notes key has a browser-specific salt, independent of vault repacks.
let notesKey,writing=Promise.resolve()
const encode=s=>new TextEncoder().encode(s)
const b64=b=>btoa(Array.from(new Uint8Array(b),n=>String.fromCharCode(n)).join(''))
async function localKey(master){
 const id=location.pathname+'#notes-v1'
 let salt=localStorage.getItem(id)
 if(!salt){salt=b64(crypto.getRandomValues(new Uint8Array(16)));localStorage.setItem(id,salt)}
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un64(salt),iterations:650000},master,{name:'AES-GCM',length:256},false,['decrypt','encrypt'])
}
async function decodeNote(saved,id,key){
 const [iv,data]=JSON.parse(saved)
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(iv),additionalData:encode(id)},key,un64(data)))
}
async function encodeNote(value,id,key){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encode(id)},key,encode(value))
 return JSON.stringify([b64(iv),b64(data)])
}
function restoreNote(i,id,saved,key,field,status){
 status.textContent='Если заметка создана до смены пароля, введите прежний пароль для её переноса на этом устройстве.'
 const form=document.createElement('form')
 form.innerHTML='<input type="password" placeholder="Прежний пароль" aria-label="Прежний пароль заметки" autocomplete="off" required><button class="linkbtn" type="submit">Перенести заметку</button>'
 const input=form.querySelector('input'),submit=form.querySelector('button')
 form.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  submit.disabled=true
  status.textContent='Открываем запись…'
  try{
   const master=crypto.subtle.importKey('raw',encode(input.value.trim()),'PBKDF2',false,['deriveKey'])
   input.value=''
   const value=await decodeNote(saved,id,await localKey(await master))
   const updated=await encodeNote(value,id,key)
   if(!field.isConnected)return
   if(localStorage.getItem(id)!==saved){status.textContent='Запись изменилась. Откройте вкладку заново.';return}
   localStorage.setItem(id,updated)
   form.remove()
   await openNote(i)
  }catch{
   status.textContent='Перенести не удалось. Проверьте прежний пароль. Исходная запись сохранена.'
   submit.disabled=false
  }
 }
 status.after(form)
}
async function openNote(i){
 const field=el('memo'),status=el('status'),id=location.pathname+'#memo-'+i
 try{
  const key=await notesKey
  if(!key)throw Error()
  await writing
  const saved=localStorage.getItem(id)
  if(saved){
   try{field.value=await decodeNote(saved,id,key)}
   catch(err){
    if(err.name!=='OperationError')throw err
    return restoreNote(i,id,saved,key,field,status)
   }
  }
  field.disabled=false;status.textContent='Автосохранение включено'
  field.oninput=()=>{
   const value=field.value
   status.textContent='Сохранение…'
   writing=writing.then(async()=>{
    localStorage.setItem(id,await encodeNote(value,id,key))
    if(field.value===value)status.textContent='Сохранено на устройстве'
   }).catch(()=>{status.textContent='Не удалось сохранить запись'})
  }
 }catch{status.textContent='Нет доступа к локальной записи. Проверьте пароль и настройки хранения.'}
}
function find(){
 if(!db||viewer.open)return
 finder.showModal();el('query').value='';filter();el('query').focus()
}
const norm=v=>v.toLowerCase().replaceAll('ё','е').replaceAll('ь','')
function filter(){
 const q=norm(el('query').value.trim()).split(/\s+/)
 const rows=all().filter(a=>q.every(t=>norm([fullname(a),a.originalName,a.maiden,a.familyAlias,a.birth,a.death,a.years,num(a.id)].join(' ')).includes(t)))
 el('results').innerHTML=rows.map(a=>row(a.id)).join('')||'<p class="note">Совпадений нет. Попробуйте часть фамилии.</p>'
}
el('query').oninput=filter;el('search').onclick=find
finder.onclick=e=>{if(e.target===finder)finder.close()}
document.addEventListener('keydown',e=>{
 if(!db)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}
 if(e.key==='Escape'&&!finder.open&&!viewer.open)hideProfile()
 if(e.key==='Enter'&&e.target===el('query'))el('results').querySelector('button')?.click()
 if(['Enter',' '].includes(e.key)&&e.target.matches('g[data-id]')){e.preventDefault();profile(+e.target.dataset.id)}
})
const groupStart=i=>`<g class="person" role="button" tabindex="0" aria-label="${label(get(i))}" data-id="${i}"><title>${fullname(get(i))} · уровень ${get(i).level}</title>`
const svgText=(x,y,n,s,cl='',attrs='')=>`<text x="${x}" y="${y}" font-size="${s}" class="${cl}" ${attrs}>${n}</text>`
let W,H
function fan(){
 const A=103, R=88+138*(depth-1),cx=R+25,cy=R+22
 W=cx*2;H=cy+Math.max(148,R*.24+20)
 let out=`<g transform="translate(${cx} ${cy})">`
 const ring=(i,lev,start,end,branch)=>{
  if(lev>=depth)return
  const a=get(i),r=88+138*(lev-1),t=(start+end)/2,[x,y]=pt(r+69,t)
  const c=lev===1?(start<0?'#d8cbb1':'#aac2c5'):colors[branch]
  const angle=t>0?t-90:t+90,op=lev===1?.93:1.04-lev*.15
  const [first,last]=i?[a.first||a.surname,a.first?a.surname:'']:['Нет','данных']
  const sz=Math.min(lev>=4?14:lev===3?17:18,210/Math.max(first.length,last.length,1))
  if(i){positions.set(i,[cx+x,cy+y]);out+=groupStart(i)}
  out+=`<path class="sector" d="${arc(r,r+138,start,end)}" fill="${i?c:'#edece5'}" fill-opacity="${i?op:.8}" stroke="#fffdf7" stroke-width="2.5"/>`
  if(i||lev<3){
   const unknown=i===6||i===7, lines=unknown?['Без имени']:last?[first,last]:[first]
   const detail=lev===1?(a?.sex==='М'?'ОТЕЦ':'МАТЬ'):''
   out+=`<g transform="translate(${x} ${y}) rotate(${angle})" class="names">`
   if(detail)out+=svgText(0,-24,detail,10,'sans details','style="letter-spacing:2px"')
   if(i&&!detail)out+=svgText(0,39,a.years||'№ '+num(i),10,'sans details')
   lines.forEach((s,j)=>out+=svgText(0,(j-(lines.length-1)/2)*sz*1.22+sz*.32+(detail?10:0),s,sz))
   out+='</g>'
  }
  if(i)out+='</g>'
  const [dad,mom]=a?.parents||[]
  ring(dad,lev+1,start,t,branch)
  ring(mom,lev+1,t,end,lev===1?branch+1:branch)
 }
 const a=get(root)
 positions.set(root,[cx,cy])
 ring(a.parents[0],1,-A,0,0);ring(a.parents[1],1,0,A,2)
 for(let j=-A;j<=A;j+=1)out+=`<path d="M${pt(R+5,j)}L${pt(R+(j%10?9:15),j)}" stroke="#99947e" opacity=".45"/>`
 out+=groupStart(root)+`<circle class="sector" r="44" stroke="#e1c49b" stroke-width="1.3" fill="#f3e4c9"/><circle r="38" fill="none" stroke="#c3a47a" opacity=".65"/>`+svgText(0,10,initials(a),29,'','font-style="italic"')+svgText(0,78,label(a),24)+svgText(0,104,'Уровень '+a.level,14,'sans','style="fill:#76786b"')+'</g></g>'
 return out
}
const X=i=>130+get(i).x*206,Y=i=>114+205*(get(i).level-1)
function tree(){
 W=260+Math.max(...all().map(a=>a.x))*206;H=db.genealogy.levels*205+38
 let out=''
 // Route overlapping sibling bars on separate tracks between the rows.
 const tracks=new Map()
 for(const family of db.families){
  const [a,b,...kids]=family,y=Y(a)
  const split=Y(a)!==Y(b)
  const end=split?X(a)+206:X(b),x=(X(a)+end)/2
  const path=split?`M${X(b)} ${Y(b)+94}V${Y(b)+107}H${end}V${y}H${X(a)}`:`M${X(a)} ${y}H${end}`
  let edges=''
  if(kids.length){
   const lo=Math.min(x,...kids.map(X)),hi=Math.max(x,...kids.map(X))
   let lane=0
   while(tracks.get(y+lane)?.some(([l,r])=>lo<=r&&hi>=l))lane++
   if(!tracks.has(y+lane))tracks.set(y+lane,[])
   tracks.get(y+lane).push([lo,hi])
   const z=y+124+lane*15
   edges=`M${x} ${y}V${z}M${lo} ${z}H${hi}${kids.map(k=>'M'+X(k)+' '+z+'V'+Y(k)).join('')}`
  }
  out+=`<g data-line="${family.join(' ')}" stroke="#9faeaf" stroke-width="1.75" fill="none"><path d="${path}${edges}"/><circle cx="${x}" cy="${y}" r="3.5" fill="#829a96"/></g>`
 }
 for(const a of all()){
  const i=a.id
  positions.set(i,[X(i),Y(i)])
  out+=`<g transform="translate(${X(i)} ${Y(i)})">`
  if(!a.parents.length&&a.level<=2)out+='<path d="M-34 -73H34 M0 -73V-32" stroke="#b3bfbc"/>'+[-34,34].map(v=>`<rect x="${v-27}" y="-86" width="54" height="26" rx="8" fill="#fffdf6" stroke="#b2bbb5" stroke-dasharray="3 2"/>`+svgText(v,-69,v<0?'Отец':'Мать',12,'sans')).join('')
  out+=groupStart(i)+`<rect x="-96" y="-34" width="192" height="130" fill="transparent"/><rect class="node" x="-29" y="-33" width="58" height="66" rx="14" fill="${i===37?'#eda018':a.sex==='М'?'#65bfe3':'#ec8e9d'}" stroke="${i===37?'#4c91c5':'none'}" stroke-width="4"/>`
  if(a.ribbon)out+='<path d="M4 -33h10l15 15v10Z" fill="#263134"/>'
  out+=svgText(0,8,initials(a),23,'sans','style="fill:white"')+svgText(0,57,a.name,Math.min(16,330/a.name.length),'sans names')
  out+=svgText(0,82,[a.years,a.maiden?'ур. '+a.maiden:''].filter(Boolean).join(' · ')||'№ '+num(i),12,'sans details')
  out+='</g></g>'
 }
 return out
}
function draw(){
 for(const button of el('branches').children){
  const current=Number(button.dataset.branch)===root
  button.classList.toggle('selected',current)
  button.setAttribute('aria-pressed',String(current))
 }
 const isFan=mode==='fan'
 const a=get(root)
 const sib=siblingGroups(a)
 el('near').innerHTML='<button data-id="'+root+'" class="nearTitle">'+avatar(a)+'<h3>'+label(a)+'</h3> ›</button>'+
   [['Родители',a.parents],['Пара',a.partner],['Дети',a.children],...sib].map(([title,ids])=>ids.length?'<div><small>'+title+'</small>'+relatives(ids)+'</div>':'').join('')
 el('near').scrollTop=0
 el('tools').innerHTML=`<div class="pill"><button class="${isFan?'selected':''}" data-mode="fan">Веер</button><button class="${!isFan?'selected':''}" data-mode="tree">Все · ${all().length}</button></div>
 ${isFan?'<div class="pill"><select aria-label="Глубина веера" id="depth">'+[2,3,4,5,6,7].filter(n=>n<=Math.max(2,ancestry(root))).map(n=>'<option value="'+n+'" '+(n===depth?'selected':'')+'>'+n+' покол.'+'</option>').join('')+'</select></div>':''}
 <div class="pill zoom"><button title="Уменьшить" data-do="minus">−</button><button class="pct" title="Вписать" data-do="fit"></button><button title="Увеличить" data-do="plus">+</button></div>
 <button class="pill square" title="Вписать целиком" data-do="fit">${icon('fit')}</button>`
 positions.clear()
 const graph=isFan?fan():tree()
 stage.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${graph}</svg>`
 if(isFan)el('depth').onchange=e=>{depth=+e.target.value;draw()}
 percent=$('.pct');fit(0);mark()
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const mix=(a,b,t)=>a+(b-a)*t
// All coordinates are CSS pixels relative to the gesture surface.
class Camera{
 constructor(surface,paint){
  this.el=surface;this.paint=paint
  this.state={x:0,y:0,s:1};this.min=.01;this.max=10
  const touches=new Map()
  let rect,moved=false,prev,velocity=[0,0],time
  const point=e=>[e.clientX-rect.left,e.clientY-rect.top]
  function gesture(){
   const [a,b]=touches.values()
   return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))]:[...a,1]
  }
  surface.onwheel=e=>{
   e.preventDefault()
   if(touches.size)return
   rect=surface.getBoundingClientRect()
   const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?rect.height:1)
   this.zoom(Math.exp(clamp(-delta*(e.ctrlKey?.009:.0018),-.65,.65)),...point(e))
  }
  surface.onpointerdown=e=>{
   if(e.button!==0||touches.size===2)return
   this.stop()
   rect=surface.getBoundingClientRect()
   touches.set(e.pointerId,point(e));prev=gesture();moved=touches.size>1
   velocity=[0,0];time=e.timeStamp
  }
  surface.onpointermove=e=>{
   if(!touches.has(e.pointerId))return
   touches.set(e.pointerId,point(e))
   const next=gesture(),dx=next[0]-prev[0],dy=next[1]-prev[1]
   if(!moved&&Math.hypot(dx,dy)<4)return
   moved=true
   if(!surface.hasPointerCapture(e.pointerId)&&e.isTrusted)surface.setPointerCapture(e.pointerId)
   const {x,y,s}=this.state,z=clamp(s*next[2]/prev[2],this.min,this.max)
   this.state={x:next[0]+(x-prev[0])*z/s,y:next[1]+(y-prev[1])*z/s,s:z}
   const dt=Math.max(5,e.timeStamp-time)
   velocity=[dx,dy].map((d,j)=>touches.size>1?0:mix(velocity[j],clamp(d/dt,-3,3),1-Math.exp(-dt/32)))
   time=e.timeStamp;prev=next;this.queue()
  }
  surface.onpointercancel=surface.onpointerup=surface.onlostpointercapture=e=>{
   if(!touches.delete(e.pointerId))return
   if(touches.size){prev=gesture();time=e.timeStamp;velocity=[0,0];return}
   if(!moved||reduced.matches||e.type!=='pointerup'||e.timeStamp-time>80)return
   const [vx,vy]=velocity
   if(Math.hypot(vx,vy)>.06){
    const {x,y,s}=this.state
    this.fly({x:x+vx*158,y:y+vy*158,s},650,t=>(1-Math.exp(-4*t))/(1-Math.exp(-4)))
   }
  }
  surface.addEventListener('click',e=>{if(moved&&e.detail)e.stopImmediatePropagation()},true)
  surface.ondblclick=e=>{
   if(e.target.closest('[data-id],button'))return
   rect=surface.getBoundingClientRect();this.zoom(1.7,...point(e))
  }
 }
 stop(){this.animation=null}
 queue(){
  if(this.frame)return
  this.frame=requestAnimationFrame(now=>{
   this.frame=0
   const a=this.animation
   if(a){
    const t=clamp((now-a.start)/a.ms,0,1),k=a.ease(t)
    const {from,to}=a
    this.state={x:mix(from.x,to.x,k),y:mix(from.y,to.y,k),s:mix(from.s,to.s,k)}
    if(t<1)this.queue()
    else{this.stop();this.state=to}
   }
   this.paint(this.state)
  })
 }
 fly(to,ms=525,ease=t=>t*t*(3-2*t)){
  if(!ms||reduced.matches){this.stop();this.state=to;this.paint(to);return}
  this.animation={from:this.state,to,ms,start:performance.now(),ease}
  this.queue()
 }
 zoom(f,cx=this.el.clientWidth/2,cy=this.el.clientHeight/2){
  const {x,y,s}=this.animation?.wheel?this.animation.to:this.state
  const z=clamp(s*f,this.min,this.max)
  this.fly({x:cx+(x-cx)*z/s,y:cy+(y-cy)*z/s,s:z},205,t=>1-(1-t)**3)
  if(this.animation)this.animation.wheel=true
 }
 aim(x,y,s,cx=this.el.clientWidth/2,cy=this.el.clientHeight/2,ms){
  s=clamp(s,this.min,this.max)
  this.fly({x:cx-x*s,y:cy-y*s,s},ms)
 }
}
const transform=({x,y,s})=>`translate3d(${x}px,${y}px,0) scale(${s})`
const phone=()=>innerWidth<=600&&innerHeight>=625
let home,percent,base
const positions=new Map()
const camera=new Camera(stage,p=>{
 const svg=stage.firstChild
 svg.style.transform=transform(p)
 const fan=mode==='fan'
 const fade=(a,b)=>clamp((p.s-a)/(b-a),0,1).toFixed(2)
 const names=fan?fade(.16,.51):fade(.09,.43),details=fade(.52,1.05)
 if(svg.style.getPropertyValue('--names')!==names)svg.style.setProperty('--names',names)
 if(svg.style.getPropertyValue('--details')!==details)svg.style.setProperty('--details',details)
 const pct=Math.round(100*p.s/base)+'%'
 if(percent.textContent!==pct)percent.textContent=pct
 el('near').hidden=!!tab||!phone()||Math.abs(p.s-base)>.001||Math.hypot(p.x-home.x,p.y-home.y)>4
})
function bounds(){
 const h=innerHeight-(innerWidth<=1050?185:150)
 base=Math.max(.06,Math.min((innerWidth-24)/W,h/H))
 camera.min=base*.48;camera.max=Math.max(3,base*4)
 home={s:base,x:(innerWidth-W*base)/2,y:phone()?83:73+(h-H*base)/2}
 el('near').style.top=home.y+H*base+14+'px'
}
function fit(ms=455){
 bounds();camera.fly(home,ms)
}
function centerOn(i){
 if(!positions.has(i)){mode='tree';draw()}
 const [x,y]=positions.get(i)
 const wide=innerWidth>650
 camera.aim(x,y,Math.max(mode==='fan'?1.3:1.04,camera.state.s,base), (innerWidth-(wide&&!side.hidden?435:0))/2,wide?innerHeight*.47:innerHeight*.14)
}
let lastSize
window.onresize=()=>{
 if(!db||!home)return
 if(viewer.open){fitImage(0);return}
 const [w,h]=lastSize,p=camera.state
 lastSize=[innerWidth,innerHeight]
 if(Math.hypot(p.x-home.x,p.y-home.y)<2)fit(0)
 else{bounds();camera.fly({...p,x:p.x+(innerWidth-w)/2,y:p.y+(innerHeight-h)/2},0)}
 if(!el('atlas')?.offsetWidth)return
 flyPlace(placeId,0)
}
function source(url,t='Открыть источник ↗'){
 return `<a href="${url}" rel="noreferrer noopener" target="_blank">${t}</a>`
}
const records=items=>items.map(([t,d,u])=>`<section><h3>${t}</h3><p>${d.replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>')}</p>${u?source(u):''}</section>`).join('')
const sections=()=>Object.values(db.research)
function thumb(d){return `<img loading="lazy" decoding="async" src="${d.thumb||db.images[d.index]}" alt="">`}
function docRow(d){return `<button class="item document" data-pic="${d.index}">${thumb(d)}<div>${d.title}<div class="sub">${d.trust}</div></div><span>↗</span></button>`}
// The two trees meet at their roots and their children. Do not follow
// those links when assigning collateral relatives to a document collection.
function documentLibrary(){
 const roots=new Set(db.branches.map(b=>b.root))
 const bridge=new Set([...roots].flatMap(id=>[id,...get(id).children]))
 const branches=db.branches.map(b=>{
  const members=new Set(get(b.root).parents)
  for(const id of members){
   const a=get(id)
   for(const next of [...a.parents,...a.partner,...a.children]){
    if(!bridge.has(next))members.add(next)
   }
  }
  return {...b,members}
 })
 function collection(entry){
  // A spouse at the edge of a diagram does not change its subject.
  const sides=branches.filter(b=>entry.who.some(id=>b.members.has(id)))
  if(sides.length)return sides.map(b=>b.root)
  return entry.who.filter(id=>roots.has(id))
 }
 const items=[
  ...db.docs.map(d=>({d,kind:d.kind,image:true,sides:collection(d)})),
  ...db.findings.filter(d=>d.url).map(d=>({
   d,kind:/^https:\/\/ya\.ru\/archive\/catalog\//.test(d.url)?'Архивные листы':'Другие источники',
   image:false,sides:collection(d)
  }))
 ]
 return {items,branches}
}
let library,docRoot,docSide=0
function docs(){
 library=documentLibrary()
 const options=[{label:'Все ветви',root:0},...library.branches]
 return `<small>Семейный архив</small><h1>Документы</h1>
 <div class="docSides" role="group" aria-label="Документы по ветвям">${options.map(b=>{
  const count=library.items.filter(item=>!b.root||item.sides.includes(b.root)).length
  return `<button data-collection="${b.root}">${b.label}<span>${count}</span></button>`
 }).join('')}</div>
 <div class="chips" id="docKinds" role="group" aria-label="Тип материала"></div>
 <div id="docResults"></div>`
}
function selectCollection(id){
 docSide=id
 const items=library.items.filter(item=>!id||item.sides.includes(id))
 for(const b of paper.querySelectorAll('[data-collection]'))b.setAttribute('aria-pressed',String(+b.dataset.collection===id))
 const kinds=['',...new Set(items.map(item=>item.kind))]
 el('docKinds').innerHTML=kinds.map(k=>`<button data-kind="${k}">${k||'Все типы'}</button>`).join('')
 filterDocuments('')
}
function filterDocuments(kind){
 for(const b of el('docKinds').children)b.setAttribute('aria-pressed',String(b.dataset.kind===kind))
 const matches=library.items.filter(item=>(!docSide||item.sides.includes(docSide))&&(!kind||item.kind===kind))
 const images=matches.filter(item=>item.image)
 const links=matches.filter(item=>!item.image)
 const caption=item=>docSide?'':library.branches.filter(b=>item.sides.includes(b.root)).map(b=>b.label).join(' · ')
 const gallery=images.length?`<div class="gallery">${images.map(item=>{
  const d=item.d
  return `<button data-pic="${d.index}">${thumb(d)}<small>${[caption(item),d.kind,num(d.index+1)].filter(Boolean).join(' · ')}</small><h3>${d.title}</h3><span class="muted">${d.trust}</span></button>`
 }).join('')}</div>`:''
 const groups=['Архивные листы','Другие источники'].map(k=>{
  const rows=links.filter(item=>item.kind===k)
  if(!rows.length)return ''
  return `<div class="docLinks"><h2>${k}</h2>${rows.map(item=>{
   const d=item.d
   return `<section><small>${[caption(item),d.trust].filter(Boolean).join(' · ')}</small><h3>${d.title}</h3><p>${d.body}</p>${source(d.url,k==='Архивные листы'?'Открыть в архиве ↗':'Открыть источник ↗')}</section>`
  }).join('')}</div>`
 }).join('')
 const result=el('docResults')
 result.innerHTML=`<div class="muted" role="status">${[images.length?'Изображений · '+images.length:'',links.length?'Материалов по ссылкам · '+links.length:''].filter(Boolean).join('　')||'Материалов пока нет'}</div>${gallery}${groups}`
 appear(result)
}
const pane=el('imagepane')
const scan=new Camera(pane,p=>{
 if(pane.firstChild)pane.firstChild.style.transform=transform(p)
})
let pic=0,album=[],imageBase
function showImg(i,step=false){
 if(!step){
  const cards=tab===1?[...paper.querySelectorAll('.gallery button:not([hidden])')].map(b=>+b.dataset.pic):[]
  album=cards.includes(i)?cards:db.docs.map(d=>d.index)
 }
 pic=i
 const d=db.docs[i],img=new Image()
 el('counter').textContent=(album.indexOf(i)+1)+' / '+album.length
 el('transcript').innerHTML=`<small>${d.kind} · ${d.trust}</small><h2>${d.title}</h2><p>${d.source}</p>
 ${d.zone?'<button data-do="detail">Увеличить запись ↗</button>':''}
 <h3>${d.kind==='Портрет'?'Описание':'Расшифровка фрагмента'}</h3><p>${d.body}</p>
 ${d.url?source(d.url):''}<div>${relatives(d.who.length<8?d.who:[])}</div>`
 el('transcript').scrollTop=0
 if(!viewer.open)viewer.showModal()
 scan.stop();img.draggable=false;img.alt=d.title;img.hidden=true
 img.onload=()=>{
  if(pane.firstChild!==img)return
  img.hidden=false;fitImage(0);appear(pane)
 }
 pane.replaceChildren(img);img.src=db.images[pic]
}
function fitImage(ms=370,detail=false){
 const img=pane.firstChild
 if(!img?.naturalWidth)return
 const w=img.naturalWidth,h=img.naturalHeight
 imageBase=Math.min((pane.clientWidth-24)/w,(pane.clientHeight-24)/h)
 scan.min=imageBase*.6;scan.max=Math.max(3,12*imageBase)
 const [x,y,z]=detail?db.docs[pic].zone:[.5,.5,1]
 scan.aim(x*w,y*h,z*imageBase,undefined,undefined,ms)
}
function stepImage(n){showImg(album[(album.indexOf(pic)+n+album.length)%album.length],true)}
viewer.onclose=()=>{scan.stop();pane.replaceChildren()}
viewer.onkeydown=e=>{
 if(e.key==='ArrowRight')stepImage(1)
 if(e.key==='ArrowLeft')stepImage(-1)
 if(e.key==='+')scan.zoom(1.4)
 if(e.key==='-')scan.zoom(1/1.4)
}
function relatives(ids){return ids.map(i=>`<button class="linkbtn" data-id="${i}">${label(get(i))} ›</button>`).join('')}
function historyPage(){
 const years=[...new Set(db.chronicle.map(e=>e.year))]
 return `<small>По материалам поиска</small><h1>Хроника</h1><p>События из семейного GED и архивных документов. Выберите год и откройте карточку или скан.</p>
 <div class="chips years">${years.map(y=>`<button data-year="${y}">${y}</button>`).join('')}</div>
 ${db.chronicle.map(({year,title,body,doc,url,who,trust},j)=>`<div class="timeline" data-date="${year}"><h2>${year===db.chronicle[j-1]?.year?'':year}</h2><div>
 ${doc!=null?`<button class="sheet" data-pic="${doc}" aria-label="Открыть документ">${thumb(db.docs[doc])}</button>`:''}
 <small>${trust}</small><h3>${title}</h3><p>${body}</p>${relatives(who)} ${url||doc!=null?source(url||db.docs[doc].url,'Источник ↗'):''}</div></div>`).join('')}`
}
let atlas,placeId=-1
function places(){
 const [borders,water]=db.land
 return `<small>География поиска</small><h1>Места семьи</h1>
 <div class="chips" id="stops"><button data-place="-1">Обзор</button>${db.places.map((a,i)=>`<button data-place="${i}">${a.title}</button>`).join('')}</div>
 <div class="atlasBox"><div id="atlas"><svg width="1400" height="630" aria-label="Карта исследования">
 <path d="${borders}" fill="none" stroke="#899980" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
 <path d="${water}" fill="none" stroke="#a0c6d8" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
 ${db.regions.map(([x,y,name])=>svgText(x,y,name,24,'sans','opacity=".57"')).join('')}</svg>
 ${db.places.map((a,i)=>`<button class="pin" title="${a.title}" aria-label="${a.title}" data-place="${i}">${a.title}</button>`).join('')}</div>
 <div class="pill mapzoom"><button data-do="out">−</button><button data-place="-1" aria-label="Обзор карты">${icon('fit')}</button><button data-do="in">+</button></div></div>
 <div id="location"></div><p class="muted">Условные точки населённых пунктов · границы и реки ${source('https://www.naturalearthdata.com/','Natural Earth')}. Внешние карты открываются отдельно.</p>${records(sections()[2])}`
}
function initAtlas(){
 const box=el('atlas'),pins=[...box.querySelectorAll('.pin')]
 atlas=new Camera(box,p=>{
  box.firstChild.style.transform=transform(p)
  box.classList.toggle('distant',p.s<.32)
  pins.forEach((b,j)=>{
   const a=db.places[j]
   b.style.transform=`translate3d(${p.x+a.x*p.s}px,${p.y+a.y*p.s}px,0) translate(-50%,-100%)`
  })
 })
 flyPlace(-1,0)
}
function flyPlace(i,ms=730){
 const a=db.places[i],w=atlas.el.clientWidth,h=atlas.el.clientHeight
 placeId=i;atlas.width=w
 const xs=db.places.map(p=>p.x),ys=db.places.map(p=>p.y)
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
 const s=Math.max(.02,Math.min((w-100)/Math.max(1,right-left),(h-104)/Math.max(1,bottom-top)))
 atlas.min=s*.78;atlas.max=4
 atlas.aim(a?.x??(left+right)/2,a?.y??(top+bottom)/2,a?Math.max(1.08,w/410):s,w/2,h*.54,ms)
 paper.querySelectorAll('[data-place]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.place===i))
 const loc=el('location')
 loc.innerHTML=a?`<small>${a.trust}</small><h2>${a.title}</h2><p>${a.body}</p>${relatives(a.who)} ${source(a.url)}<p class="muted">${a.point||''}</p>`:'<h3>От семейного рассказа к документам</h3><p>Выберите точку на карте. Место рождения, место призыва и район поиска отмечены отдельно.</p>'
 appear(loc)
}
function story(){
 const group=(title,rows,open=false)=>`<details ${open?'open':''}><summary>${title}</summary>${records(rows)}</details>`
 const links=ids=>ids.map(i=>`<button data-id="${i}">${label(get(i))} · ${num(i)}</button>`).join('')||'—'
 return `<small>Семейный архив · Карточек в древе — ${all().length}</small><h1>История семьи</h1>
 <p>${sections()[0][0][1]}</p>
 <div class="bar" style="flex-wrap:wrap"><button data-do="report" class="linkbtn">Скачать отчёт ↓</button><button data-do="json" class="linkbtn">Данные JSON ↓</button></div>
 <p class="muted" style="font-size:13px">Скачанные файлы содержат имена и связи в открытом виде. Храните их отдельно от публичного сайта.</p>
 <details open><summary>Архивные находки и направления поиска</summary>${db.findings.map(f=>finding(f)+relatives(f.who)).join('')}</details>
 <details><summary>Все карточки и связи · ${all().length}</summary><div class="tablewrap"><table><thead><tr><th>№</th><th>Человек</th><th>Пол</th><th>Уровень</th><th>Родители</th><th>Пара</th><th>Дети</th><th>До брака</th><th>Годы</th></tr></thead><tbody>${all().map(a=>`<tr><td>${num(a.id)}</td><td><button data-id="${a.id}">${fullname(a)}</button></td><td>${a.sex}</td><td>${a.level}</td><td>${links(a.parents)}</td><td>${links(a.partner)}</td><td>${links(a.children)}</td><td>${a.maiden||'—'}</td><td>${a.years||'—'}</td></tr>`).join('')}</tbody></table></div></details>
 ${group('О семейном файле',sections()[0].slice(1))}${group('Архивные указатели',sections()[1])}${group('География',sections()[2])}${group('Как найти старшие поколения',sections()[3])}${group('Запросы для поиска',sections()[4])}
 <details><summary>Прежнее исследование</summary><p>До добавления GED. Ранние версии имён, дат и родства частично устарели.</p><button class="linkbtn" data-do="earlier">Скачать первый отчёт ↓</button></details>`
}
function save(type){
 const a=document.createElement('a'),raw=type==='json'
 const body=raw?JSON.stringify({people:db.people,families:db.families,source:db.genealogy,findings:db.findings,format:'В каждой семье первые два номера — родители, далее дети.'},null,2):type==='earlier'?db.earlier.report:db.report
 a.download='Родословная.'+(raw?'json':'md')
 a.href=URL.createObjectURL(new Blob([body],{type:raw?'application/json':'text/markdown;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
document.addEventListener('click',e=>{
 if(!db)return
 const b=e.target.closest('button,g[data-id]')
 if(!b){if(stage.contains(e.target))hideProfile();return}
 const d=b.dataset
 if(d.branch)return showBranch(+d.branch)
 if(d.tab!=null)return go(+d.tab)
 if(d.pic!=null)return showImg(+d.pic)
 if(d.id){viewer.close();return profile(+d.id)}
 if(d.panel!=null)return profile(focus,+d.panel,false)
 if(d.mode){mode=d.mode;side.hidden=true;panelOpen=false;go(0,true);return}
 if(d.place!=null)return flyPlace(+d.place)
 if(d.collection!=null)return selectCollection(+d.collection)
 if(d.kind!=null)return filterDocuments(d.kind)
 if(d.year){
  paper.querySelectorAll('[data-year]').forEach(v=>v.setAttribute('aria-pressed',v===b))
  const y=$(`[data-date="${d.year}"]`).getBoundingClientRect().top
  const bar=$('.years')
  bar.scrollTo({left:b.offsetLeft-bar.clientWidth/2+b.offsetWidth/2,behavior:reduced.matches?'instant':'smooth'})
  paper.scrollBy({top:y-bar.offsetHeight-81,behavior:reduced.matches?'instant':'smooth'})
  return
 }
 switch(d.do){
  case 'focus':
   root=focus;depth=Math.max(2,ancestry(root))
   mode=get(root).parents.length?'fan':'tree';panelOpen=false;side.hidden=true;go(0,true)
   if(mode==='tree')centerOn(root)
   break
  case 'hide':hideProfile();break
  case 'close':b.closest('dialog').close();break
  case 'fit':fit();break
  case 'minus':camera.zoom(.8);break
  case 'plus':camera.zoom(1.25);break
  case 'in':atlas.zoom(1.35);break
  case 'out':atlas.zoom(1/1.35);break
  case 'less':scan.zoom(1/1.35);break
  case 'more':scan.zoom(1.35);break
  case 'reset':fitImage();break
  case 'detail':fitImage(480,true);break
  case 'next':stepImage(1);break
  case 'prev':stepImage(-1);break
  case 'transcript':{
   const {clientWidth:w,clientHeight:h}=pane,{x,y,s}=scan.state
   viewer.classList.toggle('expanded')
   fitImage(0)
   if(s>imageBase*1.04)scan.aim((w/2-x)/s,(h/2-y)/s,s,undefined,undefined,0)
   break
  }
  case 'earlier':case 'report':case 'json':save(d.do);break
 }
})


if(new URLSearchParams(location.search).has('locked')){
 el('error').textContent='Автовход остановлен. Удалить ключ не удалось. На общем устройстве очистите данные этого сайта.'
}else{
 deviceKey('get').then(key=>{if(key&&!db&&!opening&&!el('pass').value)unlock(key)}).catch(()=>{
  remember.disabled=true
  el('error').textContent='Запоминание входа в этом браузере недоступно. Можно войти по паролю.'
 })
}
