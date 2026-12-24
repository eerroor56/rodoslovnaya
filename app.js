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
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
let db,people,root,focus,tab=0,mode='fan',depth=4,scale=1,tx=0,ty=0,base=1,pic=0,imgScale=1
const stage=el('stage'),paper=el('paper'),side=el('side'),finder=el('finder'),viewer=el('viewer')
el('login').onsubmit=async e=>{
 e.preventDefault()
 const msg=el('error'),pwd=el('pass')
 el('enter').disabled=true;msg.className='';msg.textContent='Открываем архив…'
 try{
  if(!globalThis.crypto?.subtle||typeof archive==='undefined')throw Error('load')
  const [iterations,salt,iv,data]=archive
  const master=await crypto.subtle.importKey('raw',new TextEncoder().encode(pwd.value.trim()),'PBKDF2',false,['deriveKey'])
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un64(salt),iterations},master,{name:'AES-GCM',length:256},false,['decrypt'])
  const buffer=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(iv)},key,un64(data))
  db=JSON.parse(new TextDecoder().decode(buffer))
 }catch(err){
  msg.className='bad';msg.textContent=err.message==='load'?'Проверьте загрузку файлов и защищённое соединение.':'Архив не открылся. Проверьте пароль.';pwd.select();el('enter').disabled=false;return
 }
 pwd.value='';el('gate').remove();el('app').hidden=false
 people=[null,...db.people];root=focus=37;go(0)
}
el('brand').innerHTML=icon('tree',24)+' Родословная'
el('search').innerHTML=icon('search')+'<span>Поиск</span><kbd>Ctrl K</kbd>'
el('lock').innerHTML=icon('lock')
el('lock').onclick=()=>location.reload()
el('brand').onclick=()=>{mode='fan';root=focus=37;depth=4;go(0)}
const names=['Древо','Документы','Хроника','Места','История']
function go(i){
 tab=i;side.hidden=true;stage.hidden=i!==0;paper.hidden=i===0;el('near').hidden=true
 el('nav').innerHTML=names.map((n,j)=>`<button data-tab="${j}" class="${i===j?'selected':''}">${n}</button>`).join('')
 el('tools').innerHTML=''
 if(!i){draw();return}
 paper.innerHTML='<div class="page">'+[null,docs,historyPage,places,story][i]()+'</div>';paper.scrollTop=0
}
const all=()=>db.people, get=i=>people[i], fullname=a=>a.patronymic?a.name.replace(' ',' '+a.patronymic+' '):a.name
const initials=a=>[6,7].includes(a.id)?'?':a.id===23?'АБ':a.name.split(' ').map(v=>v[0]).join('')
const num=n=>String(n).padStart(2,'0')
function avatar(a){return `<span class="avatar ${a.id===37?'center':a.sex==='Ж'?'fem':''}">${initials(a)}</span>`}
function label(a){return [6,7].includes(a.id)?'Без имени · '+num(a.id):a.name}
function row(i){
 const a=get(i)
 return `<button data-id="${i}" class="item">${avatar(a)}<div>${fullname(a)}<div class="sub">Поколение ${a.level} · № ${num(i)}${a.hidden?' · ещё '+a.hidden:''}</div></div><span>›</span></button>`
}
function profile(i){
 finder.close();focus=i
 const a=get(i),sib=a.parents.length?get(a.parents[0]).children.filter(k=>k!==i):[]
 const group=(t,v)=>v.length?`<section><small>${t}</small>${v.map(row).join('')}</section>`:''
 side.innerHTML=`<div class="bar"><small>Поколение ${a.level} · № ${num(i)} · ${a.sex}</small><div class="grow"></div><button class="dismiss" data-do="hide" title="Закрыть">×</button></div>
 <div class="portrait">${avatar(a)}<h2>${fullname(a)}</h2></div>
 <button class="dark" data-do="focus">Показать в центре древа</button>
 ${a.note?'<p>'+a.note+'</p>':''}
 ${a.hidden?'<div class="note">На схеме ещё <b>'+a.hidden+'</b>. Имена скрыты. Родство и состав ветви нужно уточнить.</div>':''}
 ${[22,23].includes(i)?'<div class="note">'+source(db.research['Архивные находки'][0][2],'Проверить донесение ↗')+'</div>':''}
 ${group('Родители',a.parents)}${group('Пара',a.partner)}${group('Дети',a.children)}${group('Братья и сёстры',sib)}
 <section><small>На снимках</small><p class="muted">${a.ribbon?'На карточке есть чёрная лента. ':''}${a.level===1?'Над карточкой видны пустые поля «Отец» и «Мать».':''}</p>${a.src.split(' и ').map(s=>`<button class="linkbtn" data-pic="${s-1}">Снимок ${s} ↗</button>`).join('')}</section>`
 side.hidden=false;side.scrollTop=0
 if(!tab&&mode==='tree')centerOn(i)
}
function find(){
 if(!db||viewer.open)return
 side.hidden=true;finder.showModal();el('query').value='';filter();el('query').focus()
}
const norm=v=>v.toLowerCase().replaceAll('ё','е').replaceAll('ь','')
function filter(){
 const q=norm(el('query').value.trim()).split(/\s+/)
 const rows=all().filter(a=>q.every(t=>norm(fullname(a)+' '+num(a.id)).includes(t)))
 el('results').innerHTML=rows.map(a=>row(a.id)).join('')||'<p class="note">Совпадений нет. Попробуйте часть фамилии.</p>'
}
el('query').oninput=filter;el('search').onclick=find
finder.onclick=e=>{if(e.target===finder)finder.close()}
document.addEventListener('keydown',e=>{
 if(!db)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}
 if(e.key==='Escape'&&!finder.open&&!viewer.open)side.hidden=true
 if(e.key==='Enter'&&e.target===el('query'))el('results').querySelector('button')?.click()
 if(['Enter',' '].includes(e.key)&&e.target.matches('g[data-id]')){e.preventDefault();profile(+e.target.dataset.id)}
})
const groupStart=i=>`<g class="person" role="button" tabindex="0" aria-label="${label(get(i))}" data-id="${i}"><title>${fullname(get(i))} · поколение ${get(i).level}</title>`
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
  const [first,last]=i?a.name.split(' '):['Нет','данных']
  const sz=lev===4?14:lev===3?17:18
  if(i)out+=groupStart(i)
  out+=`<path class="sector" d="${arc(r,r+138,start,end)}" fill="${i?c:'#edece5'}" fill-opacity="${i?op:.8}" stroke="#fffdf7" stroke-width="2.5"/>`
  if(i||lev<3){
   const unknown=i===6||i===7, lines=unknown?['Без имени']:last?[first,last]:[first]
   const detail=lev===1?(a?.sex==='М'?'ОТЕЦ':'МАТЬ'):''
   out+=`<g transform="translate(${x} ${y}) rotate(${angle})" opacity="${i?1:.6}">`
   if(detail)out+=svgText(0,-24,detail,10,'sans','style="letter-spacing:2px"')
   lines.forEach((s,j)=>out+=svgText(0,(j-(lines.length-1)/2)*sz*1.22+sz*.32+(detail?10:0),s,sz))
   out+='</g>'
  }
  if(i)out+='</g>'
  const [dad,mom]=a?.parents||[]
  ring(dad,lev+1,start,t,branch)
  ring(mom,lev+1,t,end,lev===1?branch+1:branch)
 }
 const a=get(root)
 ring(a.parents[0],1,-A,0,0);ring(a.parents[1],1,0,A,2)
 for(let j=-A;j<=A;j+=1)out+=`<path d="M${pt(R+5,j)}L${pt(R+(j%10?9:15),j)}" stroke="#99947e" opacity=".45"/>`
 out+=groupStart(root)+`<circle class="sector" r="44" stroke="#e1c49b" stroke-width="1.3" fill="#f3e4c9"/><circle r="38" fill="none" stroke="#c3a47a" opacity=".65"/>`+svgText(0,10,initials(a),29,'','font-style="italic"')+svgText(0,78,label(a),24)+svgText(0,104,'Поколение '+a.level,14,'sans','style="fill:#76786b"')+'</g></g>'
 return out
}
const X=i=>130+get(i).x*206,Y=i=>114+205*(get(i).level-1)
function tree(){
 W=3250;H=1050
 let out=''
 for(const [a,b,...kids] of db.families){
  const y=Y(a),x=(X(a)+X(b))/2,z=y+126
  out+=`<path d="M${X(a)} ${y}H${X(b)}M${x} ${y}V${z}M${Math.min(x,...kids.map(X))} ${z}H${Math.max(x,...kids.map(X))}${kids.map(k=>'M'+X(k)+' '+z+'V'+Y(k)).join('')}" stroke="#9faeaf" stroke-width="1.75" fill="none"/><circle cx="${x}" cy="${y}" r="3.5" fill="#829a96"/>`
 }
 for(const a of all()){
  const i=a.id
  out+=`<g transform="translate(${X(i)} ${Y(i)})">`
  if(a.level===1)out+='<path d="M-34 -73H34 M0 -73V-32" stroke="#b3bfbc"/>'+[-34,34].map(v=>`<rect x="${v-27}" y="-86" width="54" height="26" rx="8" fill="#fffdf6" stroke="#b2bbb5" stroke-dasharray="3 2"/>`+svgText(v,-69,v<0?'Отец':'Мать',12,'sans')).join('')
  out+=groupStart(i)+`<rect x="-96" y="-34" width="192" height="134" fill="transparent"/><rect class="node" x="-29" y="-33" width="58" height="66" rx="14" fill="${i===37?'#eda018':a.sex==='М'?'#65bfe3':'#ec8e9d'}" stroke="${i===37?'#4c91c5':'none'}" stroke-width="4"/>`
  if(a.ribbon)out+='<path d="M4 -33h10l15 15v10Z" fill="#263134"/>'
  out+=svgText(0,8,initials(a),23,'sans','style="fill:white"')+svgText(0,57,a.name,16,'sans')
  if(a.hidden)out+='<rect x="-52" y="67" width="104" height="25" rx="12" fill="#f7e7d0"/>'+svgText(0,84,'ещё '+a.hidden,14,'sans')
  out+='</g></g>'
 }
 return out
}
function draw(){
 const isFan=mode==='fan'
 const a=get(root)
 const sib=a.parents.length?get(a.parents[0]).children.filter(k=>k!==root):[]
 el('near').innerHTML='<button data-id="'+root+'" class="nearTitle">'+avatar(a)+'<h3>'+label(a)+'</h3> ›</button>'+
   [['Родители',a.parents],['Пара',a.partner],['Дети',a.children],['Братья и сёстры',sib]].map(([title,ids])=>ids.length?'<div><small>'+title+'</small>'+relatives(ids)+'</div>':'').join('')
 el('near').scrollTop=0
 el('tools').innerHTML=`<div class="pill"><button class="${isFan?'selected':''}" data-mode="fan">Веер</button><button class="${!isFan?'selected':''}" data-mode="tree">Все · ${all().length}</button></div>
 ${isFan?'<div class="pill"><select aria-label="Глубина веера" id="depth">'+[2,3,4,5].filter(n=>n<=Math.max(2,get(root).level)).map(n=>'<option value="'+n+'" '+(n===depth?'selected':'')+'>'+n+' покол.'+'</option>').join('')+'</select></div>':''}
 <div class="pill zoom"><button title="Уменьшить" data-do="minus">−</button><button class="pct" title="Вписать" data-do="fit"></button><button title="Увеличить" data-do="plus">+</button></div>
 <button class="pill square" title="Вписать целиком" data-do="fit">${icon('fit')}</button>`
 const graph=isFan?fan():tree()
 stage.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${graph}</svg>`
 if(isFan)el('depth').onchange=e=>{depth=+e.target.value;draw()}
 fit()
}
const phone=()=>innerWidth<=600&&innerHeight>=625
function place(){
 stage.firstChild.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`
 el('near').hidden=!phone()||Math.abs(scale-base)>.001||Math.abs(tx-(innerWidth-W*scale)/2)>4||Math.abs(ty-initialY)>4
 $('.pct').textContent=Math.round(100*scale/base)+'%'
}
let initialY=0
function fit(){
 let h=innerHeight-(innerWidth<=1050?185:150)
 base=Math.max(.06,Math.min((innerWidth-24)/W,h/H))
 scale=base;tx=(innerWidth-W*scale)/2;ty=phone()?83:73+(h-H*scale)/2;initialY=ty
 el('near').style.top=ty+H*scale+14+'px';place()
}
function centerOn(i){
 scale=Math.max(.95,base);tx=(innerWidth-(innerWidth>650&&!side.hidden?432:0))/2-X(i)*scale
 ty=(innerWidth>650?innerHeight*.45:innerHeight*.14)-Y(i)*scale;place()
}
function zoom(f,x=innerWidth/2,y=innerHeight/2){
 const n=Math.max(base*.48,Math.min(Math.max(3,base*4),scale*f))
 tx=x-(x-tx)*n/scale;ty=y-(y-ty)*n/scale;scale=n;place()
}
let moved=false,points=new Map()
stage.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)}
stage.onpointerdown=e=>{
 if(!points.size)moved=false
 points.set(e.pointerId,[e.clientX,e.clientY])
 if(points.size>1)moved=true
}
const dist=()=>{const [a,b]=points.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
stage.onpointermove=e=>{
 const a=points.get(e.pointerId);if(!a)return
 const dx=e.clientX-a[0],dy=e.clientY-a[1]
 if(!moved&&Math.hypot(dx,dy)<4)return
 moved=true;stage.setPointerCapture(e.pointerId)
 const before=points.size===2?dist():0
 points.set(e.pointerId,[e.clientX,e.clientY])
 if(before){const [p,q]=points.values();zoom(dist()/before,(p[0]+q[0])/2,(p[1]+q[1])/2)}
 else{tx+=dx;ty+=dy;place()}
}
stage.onpointerup=stage.onpointercancel=e=>points.delete(e.pointerId)
stage.ondblclick=e=>{if(!e.target.closest('[data-id]'))zoom(1.55,e.clientX,e.clientY)}
window.onresize=()=>{if(db&&!tab)fit()}
function source(url,t='Открыть источник ↗'){
 return `<a href="${url}" rel="noreferrer noopener" target="_blank">${t}</a>`
}
const records=items=>items.map(([t,d,u])=>`<section><h3>${t}</h3><p>${d.replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>')}</p>${u?source(u):''}</section>`).join('')
const sections=()=>Object.values(db.research)
function docs(){
 return `<small>Семейный архив</small><h1>Документы</h1><p>Два фрагмента одного древа. Откройте снимок, чтобы проверить подписи, линии и свёрнутые ветви.</p>
 <div class="gallery">${db.images.map((v,i)=>`<button data-pic="${i}"><img src="${v}" alt="Фрагмент древа ${i+1}"><small>Снимок 0${i+1}</small><h3>${db.info.gallery[i]}</h3></button>`).join('')}</div>
 <small>Найдено в открытых источниках</small>${records(sections()[1])}`
}
function showImg(i){
 pic=i;imgScale=1
 el('imagepane').innerHTML='<img alt="Снимок '+(pic+1)+'" src="'+db.images[pic]+'">'
 if(!viewer.open)viewer.showModal()
 setImg(1)
}
function setImg(n){
 const d=el('imagepane'),im=d.firstChild
 imgScale=Math.max(.5,Math.min(n,10))
 im.style.width=imgScale*Math.min(d.clientWidth-34,(d.clientHeight-34)*(pic?1287/951:1940/1007))+'px'
}
function relatives(ids){return ids.map(i=>`<button class="linkbtn" data-id="${i}">${label(get(i))} ›</button>`).join('')}
function historyPage(){
 const events=db.info.events
 return '<small>По материалам поиска</small><h1>Хроника</h1><p>Даты относятся к человеку из донесения. Его связь с семьёй вероятна и требует проверки. На исходных снимках дат нет.</p>'+events.map(([y,t,d],j)=>`<div class="timeline"><h2>${y}</h2><div><h3>${t}</h3><p>${d}</p>${relatives(j===2?[22,23]:[22])} ${source(sections()[1][+(j===3)][2],'Источник ↗')}</div></div>`).join('')
}
function places(){
 const [shape,rivers,coord]=db.geo
 return `<small>${db.info.region}</small><h1>Места семьи</h1><div class="map"><svg viewBox="-22 -10 750 630" aria-label="Родная деревня на карте"><defs><clipPath id="border"><path d="${shape}"/></clipPath></defs>
 <path d="${shape}" fill="#e1e7db" stroke="#bbc5b5" stroke-width="2"/><path d="${rivers}" fill="none" stroke="#aec9d2" stroke-width="3" clip-path="url(#border)"/>
 ${svgText(309,300,db.info.country,22,'sans','opacity=".6"')}
 <g transform="translate(${coord})" class="person" data-id="32" role="button" tabindex="0" aria-label="${db.info.location}"><circle r="30" fill="#bb7f50" opacity=".23"/><circle r="13" fill="#935b38" stroke="white" stroke-width="3"/><rect x="-94" y="-75" width="188" height="46" rx="23" fill="#fffdf7"/>${svgText(0,-44,db.info.location,25)}</g></svg>
 <div><h2>${db.info.location}</h2><p>${db.info.description}</p>${row(32)}<p class="muted">${db.info.point}</p>${source(db.info.url,'Открыть в OpenStreetMap ↗')}</div></div>
 <p class="muted">Контуры и реки · ${source('https://www.naturalearthdata.com/','Natural Earth')}. Отметка соответствует центру деревни.</p>${records(sections()[2])}`
}
function story(){
 const group=(title,rows,open=false)=>`<details ${open?'open':''}><summary>${title}</summary>${records(rows)}</details>`
 const links=ids=>ids.map(i=>`<button data-id="${i}">${label(get(i))} · ${num(i)}</button>`).join('')||'—'
 const hidden=all().filter(a=>a.hidden)
 return `<small>Пять поколений · ${all().length} карточек</small><h1>История семьи</h1>
 <p>${sections()[0][0][1]}</p>
 <div class="bar" style="flex-wrap:wrap"><button data-do="report" class="linkbtn">Скачать отчёт ↓</button><button data-do="json" class="linkbtn">Данные JSON ↓</button></div>
 <p class="muted" style="font-size:13px">Скачанные файлы содержат имена и связи в открытом виде. Храните их отдельно от публичного сайта.</p>
 <details><summary>Все ${all().length} карточек и связи</summary><div class="tablewrap"><table><thead><tr><th>№</th><th>Человек</th><th>Пол</th><th>Уровень</th><th>Родители</th><th>Пара</th><th>Дети</th><th>Ещё</th></tr></thead><tbody>${all().map(a=>`<tr><td>${num(a.id)}</td><td><button data-id="${a.id}">${fullname(a)}</button></td><td>${a.sex}</td><td>${a.level}</td><td>${links(a.parents)}</td><td>${links(a.partner)}</td><td>${links(a.children)}</td><td>${a.hidden||'—'}</td></tr>`).join('')}</tbody></table></div></details>
 <details><summary>Свёрнутые ветви · ${hidden.length}</summary>${hidden.sort((a,b)=>b.hidden-a.hidden).map(a=>row(a.id)).join('')}</details>
 ${group('Как прочитана схема',sections()[0].slice(1))}${group('Архивные находки',sections()[1])}${group('География и время',sections()[2])}${group('Как найти старшие поколения',sections()[3],true)}${group('Запросы для поиска',sections()[4])}`
}
function save(type){
 const a=document.createElement('a'),raw=type==='json'
 const body=raw?JSON.stringify({people:db.people,families:db.families,format:'В каждой семье первые два номера — родители, далее дети.'},null,2):db.report
 a.download='Родословная.'+(raw?'json':'md')
 a.href=URL.createObjectURL(new Blob([body],{type:raw?'application/json':'text/markdown;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
document.addEventListener('click',e=>{
 if(!db||stage.contains(e.target)&&moved&&e.detail)return
 const b=e.target.closest('[data-do],[data-tab],[data-id],[data-mode],[data-pic]')
 if(!b){if(stage.contains(e.target))side.hidden=true;return}
 const d=b.dataset
 if(d.tab!==undefined)return go(+d.tab)
 if(d.pic!==undefined)return showImg(+d.pic)
 if(d.id)return profile(+d.id)
 if(d.mode){mode=d.mode;side.hidden=true;go(0);return}
 switch(d.do){
  case 'focus':
   root=focus;depth=Math.max(2,get(root).level)
   mode=get(root).parents.length?'fan':'tree';go(0)
   if(mode==='tree')centerOn(root)
   break
  case 'hide':side.hidden=true;break
  case 'close':b.closest('dialog').close();break
  case 'fit':fit();break
  case 'minus':zoom(.8);break
  case 'plus':zoom(1.25);break
  case 'less':setImg(imgScale/1.35);break
  case 'more':setImg(imgScale*1.35);break
  case 'reset':setImg(1);break
  case 'next':showImg(1-pic);break
  case 'report':case 'json':save(d.do);break
 }
})

