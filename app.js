const $=s=>document.querySelector(s), dlg=$('dialog'), main=$('main')
const paths={
 menu:'M3 6h18M3 12h13M3 18h18',refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
 Home:'M3 10l9-8 9 8v11h-7v-7h-4v7H3Z',Schedule:'M3 5h18v16H3ZM7 3v5m10-5v5M3 11h18M8 16h2m4 0h2',
 History:'M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4-1v6l4 2',
 add:'M5 12h14M12 5v14',close:'M5 5l14 14M19 5L5 19',trash:'M3 6h18M6 6l1 15h10l1-15M9 3h6'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${paths[k]}"/></svg>`
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const money=n=>'₱'+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
function cents(v){check(/^\d+(\.\d{1,2})?$/.test(v),'Enter pesos with up to two decimal places.');return Math.round(Number(v)*100)}
function today(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')
}
const pretty=d=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const types=['Received from Daryl','Money used','Money returned','Paid to GGives']
const b=(a,t,c='')=>`<button type="button" class="${c}" data-a="${a}">${t}</button>`
const ib=(a,k)=>`<button type="button" aria-label="${k}" data-a="${a}">${icon(k)}</button>`
const opt=(v,t,on)=>`<option value="${v}" ${on?'selected':''}>${esc(t)}</option>`
const line=(x,y)=>`<div class="line">${x}${y}</div>`
const card=t=>`<article>${t}</article>`
const row=(a,x,y,u='',v='')=>b(a,`<span>${x}<small>${u}</small></span><span>${y}<small>${v}</small></span>`,'row')
let db,loans=[],id=0,page=0,filter=0,month='',loan,state,dirty=false,submit,editing=false,busy=false,rev=0,timer
function toast(s){$('section').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('section').textContent='',3000)}
const openDB=indexedDB.open('GGives',1)
openDB.onupgradeneeded=()=>openDB.result.createObjectStore('data')
openDB.onerror=()=>main.textContent='Storage unavailable. Allow site data and reopen.'
openDB.onsuccess=()=>{
 db=openDB.result
 const req=db.transaction('data').objectStore('data').get('ledger')
 req.onsuccess=()=>{if(req.result){loans=req.result.loans;rev=req.result.rev}render()}
 req.onerror=()=>main.textContent='Could not read saved records. Reopen the app.'
}
async function save(list,selected=id){
 check(Array.isArray(list)&&list.length,'Invalid backup')
 list.forEach(l=>{calculate(l);check(l.tx.every(t=>t.date<=today()),'Use today or an earlier transaction date.')})
 await new Promise((resolve,reject)=>{
 const tr=db.transaction('data','readwrite'),store=tr.objectStore('data'),req=store.get('ledger')
 tr.onabort=()=>reject(Error('Save failed. Check storage or reopen to load changes from another tab.'))
 tr.oncomplete=resolve
 req.onsuccess=()=>{if((req.result?.rev||0)!==rev)return tr.abort();store.put({loans:list,rev:rev+1},'ledger')}
 })
 rev++;loans=list;id=selected;dirty=false;dlg.close();render();toast('Saved')
}
const status=r=>!r.left?'Paid':r.date<today()?'Overdue':r.fund===r.left?'Fully funded':r.fund?'Partially funded':r.me&&r.daryl?'Shared':r.me?'To return':'Awaiting Daryl'
function home(){
 const {cash,debt,owe,balance,next:r,first:f,used,returned,paid,received,rows}=state
 const tile=(t,n,c)=>`<div><small>${t}</small><b class="${n?c:''}">${money(n)}</b></div>`
 const bar=(t,n,total)=>line(t,'<small>'+money(n)+' · '+Math.round(100*n/total)+'%</small>')+`<progress aria-label="${t}" max="${total}" value="${n}"></progress>`
 const through=rows.filter(x=>x.left&&x.fund===x.left).at(-1)
 const days=r?(Date.parse(r.date)-Date.parse(today()))/86400000:0
 return (r?`<article class="hero">${line('Next GGives payment',statusChip(r))}<strong>${money(r.left)}</strong>${pretty(r.date)} · ${days===0?'Due today':Math.abs(days)+' days '+(days<0?'overdue':'left')}</article>`:card('All GGives installments paid.'))+
 (r&&days<=7?`<div class="warn ${days<0?"used":r.left===r.fund?"returned":"pending"}">${days<0?'Overdue':days?'Due soon':'Due today'} · ${r.left>r.fund?money(r.left-r.fund)+' short. '+(r.daryl?money(r.daryl)+' expected from Daryl. ':'')+(r.me?money(r.me)+' to return.':''):'Funds ready. Record payment once sent.'}</div>`:'')+
 card(`<div class="grid">${tile('Daryl’s balance',debt,'received')}${tile('Available funds',cash,'green')}${tile('My outstanding balance',owe,'red')}${tile('GGives balance',balance,'red')}</div>`)+
 card(line('<h2>My next contribution</h2>',icon('Schedule'))+(f?`<strong class="pending">${money(f.me)}</strong> by ${pretty(f.date)}`:'No money to return.')+
 '<small>'+(through?'Funds cover payments through '+pretty(through.date)+'. ':'')+(debt?'Projection assumes Daryl pays on schedule.':'Daryl has paid in full.')+'</small>')+
 card('<h2>Progress</h2>'+bar('Daryl’s payments',received,loan.total)+bar('GGives payments',paid,loan.total)+(used?bar('Money returned',returned,used):''))
}
function render(){
 loan=loans[id];state=loan&&calculate(loan)
 $('header').innerHTML=ib('menu','menu')+'<img src="icon-192.png" alt=""><strong>GGives</strong><small style="margin-right:auto">v1.2</small>'+ib('refresh','refresh')
 $('nav').innerHTML=['Home','Schedule','History'].map((n,i)=>b('page:'+i,icon(n)+n,page===i?'active':'')).join('')
 $('aside').innerHTML=loan?ib('plus','add'):''
 if(!loan){main.innerHTML=card('<h1>Plan your first payment</h1><p>Set up a loan to see what’s covered and when to put money back.</p>'+b('new','Set up loan','primary')+b('restore','Restore backup','blue')+'<small>Records stay on this device. Export backups before clearing data or changing phones.</small>');return}
 let html=`<select aria-label="Current loan" id="loan">${loans.map((l,i)=>opt(i,l.name,id===i)).join('')}</select>`
 if(!page)html+=home()
 if(page===1){
 html+='<div class="tabs">'+['All','Upcoming','Paid','My share'].map((n,i)=>b('filter:'+i,n,i===filter?'active':'')).join('')+'</div>'
 html+=card(state.rows.map((r,i)=>[true,r.left,!r.left,r.me][filter]?row('detail:'+i,pretty(r.date),money(r.left||r.n),[r.fund?'Funded':'',r.daryl?'Daryl':'',r.me?'Me '+money(r.me):''].filter(Boolean).join(' · '),statusChip(r)):'').join('')||'No matching installments.')
 }
 if(page===2){
 html+=`<div class="pair"><select aria-label="Type" id="kind">${['All transactions',...types,'Deleted'].map((t,i)=>opt(i,t,filter===i)).join('')}</select><select aria-label="Month" id="months">${opt('','All months',!month)}${[...new Set(loan.tx.map(t=>t.date.slice(0,7)))].sort().reverse().map(m=>opt(m,m,m===month)).join('')}</select></div>`
 html+=card(loan.tx.map((t,i)=>({...t,i})).reverse().sort((a,b)=>b.date.localeCompare(a.date)).filter(t=>(filter===5?t.deleted:!t.deleted&&(!filter||filter===t.type+1))&&t.date.startsWith(month)).map(t=>row('edit:'+t.i,types[t.type],'<b class="'+transactionTones[t.type]+'">'+(t.type%2?'−':'+')+money(t.n)+'</b>',pretty(t.date),t.own?'Includes '+money(t.own)+' personal':'')).join('')||'No transactions here yet.')
 }
 main.innerHTML=html
 customChoices(main)
}
function reset(){filter=0;month='';render();scrollTo(0,0)}
document.onchange=e=>{
 let el=e.target
 if(el.id==='loan'){id=+el.value;reset()}
 if(el.id==='kind'){filter=+el.value;render()}
 if(el.id==='months'){month=el.value;render()}
}
function sheet(title,body,fn,label='Save',extra=''){
 dirty=false;editing=!!fn;submit=fn
 dlg.className=''
 dlg.innerHTML=`<form novalidate autocomplete="off">${line('<h1>'+title+'</h1>',ib('close','close'))}${body}<div role="alert" class="error"></div>${fn?'<div class="actions">'+extra+b('close','Cancel')+'<button class="primary">'+label+'</button></div>':''}</form>`
 customChoices(dlg)
 if(!dlg.open)openLayer(dlg)
 dlg.scrollTop=0
}
function fail(e){let el=$('.error')||main;el.textContent=e.message;el.scrollIntoView({block:'nearest'})}
function confirmAction(title,fn){
 const d=document.createElement('dialog');document.body.append(d)
 d.innerHTML='<form method="dialog"><h2>'+title+'</h2><div class="actions"><button>Cancel</button><button value="yes" class="primary">Confirm</button></div></form>'
 d.onclose=async()=>{d.remove();if(d.returnValue==='yes')try{await fn()}catch(e){fail(e)}}
 openLayer(d)
}
function closeSheet(){if(busy)return;dirty?confirmAction('Discard unsaved changes?',()=>dlg.close()):dlg.close()}
dlg.oncancel=e=>{e.preventDefault();closeSheet()}
dlg.onsubmit=async e=>{
 e.preventDefault();if(busy||!submit)return
 busy=true;try{await submit()}catch(err){fail(err)}finally{busy=false}
}
const val=k=>$('#'+k).value.trim()
const field=(name,k,v='',mode='decimal',optional=false)=>mode==='date'
 ?`<label>${name}<button class="dateField" aria-haspopup="dialog" type="button" id="${k}" value="${v}" data-date>${pretty(v)}</button></label>`
 :`<label>${name}<input id="${k}" value="${esc(v)}" ${optional?'':'required'} inputmode="${mode}" autocorrect="off" spellcheck="false" maxlength="140"></label>`
const amt=n=>(n/100).toFixed(2)
function setup(i){
 const old=loans[i]
 sheet(old?'Edit loan':'Set up loan',field('Loan name','title',old?.name||'GGives '+(loans.length+1),'text')+field('Total payable including interest (₱)','total',old?amt(old.total):'')+field('Installments','count',old?.rows.length||'','numeric')+field('Monthly payment (₱)','regular',old?amt(old.rows[0].n):'')+field('First due date','start',old?.rows[0].date||today(),'date')+b('generate','Generate schedule','blue')+'<div id="schedule"></div>',()=>{
 check(val('title'),'Enter a loan name.')
 const rows=[...document.querySelectorAll('#schedule .pair')].map((el,j)=>({date:val('d'+j),n:cents(val('n'+j))}))
 check(rows.length&&rows.length===+val('count'),'Generate and review your schedule first.')
 const list=structuredClone(loans),key=old?i:list.length
 list[key]={name:val('title'),total:cents(val('total')),rows,tx:old?.tx||[]}
 return save(list,key)
 })
 if(old){showRows(old.rows);if(old.tx.length)for(let k of ['total','regular','count','start'])$('#'+k).disabled=true}
}
function showRows(rows){
 $('#schedule').innerHTML='<h2>Review installments</h2><small>Due date and amount in pesos. Payments stay tied to installment numbers.</small>'+rows.map((r,i)=>'<div class="pair">'+field('Due '+(i+1),'d'+i,r.date,'date')+field('Amount','n'+i,amt(r.n))+'</div>').join('')
}
function generate(){
 let count=Number(val('count')),n=cents(val('regular')),total=cents(val('total')),date=val('start')
 check(dateOK(date)&&valid(n)&&Number.isInteger(count)&&count>0&&count<=360&&total>n*(count-1),'Check the first date, monthly amount, total and count (1–360).')
 showRows(Array.from({length:count},(_,j)=>({date:monthly(date,j),n:j===count-1?total-j*n:n})))
 dirty=true;$('.error').textContent='';$('#schedule').scrollIntoView()
}
function transaction(type,i,index){
 const t=loan.tx[i],p=t?.index??index??state.rows.indexOf(state.next)
 if(t?.deleted)return confirmAction('Restore this transaction?',()=>toggle(i))
 const payment=type===3
 function draft(){
 const list=structuredClone(loans)
 if(payment)check(val('amount')||val('own'),'Enter a total payment or a personal return.')
 const {n,own}=paymentParts(val('amount'),payment?val('own'):'')
 const record={type,n,date:val('date'),note:val('note'),ref:payment?val('ref'):'',own,index:payment?+val('index'):0}
 list[id].tx[i??loan.tx.length]=record
 return list
 }
 sheet('<span class="'+transactionTones[type]+'">'+types[type]+'</span>','<small>'+esc(loan.name)+' · Available '+money(state.cash)+' · To return '+money(state.owe)+'</small>'+
 field('Transaction date','date',t?.date||today(),'date')+
 (payment?`<label>Apply from installment<select id="index">${state.rows.map((r,j)=>opt(j,pretty(r.date)+' · '+money(r.left)+' left',j===p)).join('')}</select></label>`:'')+
 field(payment?'Total payment (₱, optional with personal return)':'Amount (₱)','amount',t?amt(t.n):'','decimal',payment)+
 (type===2&&!t?b('all','Return all','blue'):'')+
 (payment?field('Personal return (₱, optional)','own',t?.own?amt(t.own):'','decimal',true)+'<small>Paying directly? Enter just your personal return. For a mixed payment, include the return in the total.</small>'+field('Reference (optional)','ref',t?.ref||'','text',true):'')+
 field('Remarks (optional)','note',t?.note||'','text',true)+'<div id="preview"></div>',()=>save(draft()),'Save',t?ib('delete:'+i,'trash'):'')
 $('#date').max=today()
 function preview(){
 if(!val('amount')&&!(payment&&val('own'))){$('#preview').textContent='';return}
 try{
 const list=draft(),s=calculate(list[id]),f=s.first,old=state.first,rec=list[id].tx[i??loan.tx.length]
 $('#preview').innerHTML=card((payment?'<b class="sent">GGives payment · '+money(rec.n)+'</b><p><span class="returned">Personal return '+money(rec.own)+'</span> · From funds '+money(rec.n-rec.own)+'</p>':'')+'Available after saving · '+money(s.cash)+'<p>My next contribution<br>'+(old?pretty(old.date)+' → ':'')+(f?money(f.me)+' by '+pretty(f.date):'None')+'</p>')
 }catch(e){$('#preview').textContent=e.message}
 }
 $('#amount').oninput=preview
 $('#date').oninput=preview
 if(payment){
 $('#own').oninput=preview
 $('#index').onchange=preview
 }
 preview()
}
function toggle(i){let list=structuredClone(loans),t=list[id].tx[i];t.deleted=!t.deleted;return save(list)}
dlg.oninput=e=>{
 dirty=true
 $('.error').textContent=''
 if(['count','total','regular','start'].includes(e.target.id))$('#schedule').innerHTML=''
}
function download(csv){
 const quote=x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"'
 const data=csv?'\ufeff'+[['Loan','Date','Type','Amount PHP','Personal PHP','Reference','Remarks','From installment'],...loans.flatMap(l=>l.tx.filter(t=>!t.deleted).map(t=>[l.name,t.date,types[t.type],amt(t.n),amt(t.own||0),t.ref,t.note,t.type===3?t.index+1:'']))].map(r=>r.map(quote).join(',')).join('\r\n'):JSON.stringify({version:1,loans})
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:csv?'text/csv':'application/json'}));a.download='GGives-'+today()+(csv?'.csv':'.json');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
$('#backup').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value=''
 try{
 const data=JSON.parse(await file.text())
 check(data.version===1&&Array.isArray(data.loans)&&data.loans.length)
 data.loans.forEach(l=>{calculate(l);check(l.tx.every(t=>typeof t.own==='number'&&typeof t.index==='number'&&[true,false,undefined].includes(t.deleted)))})
 confirmAction('Replace all local loans with '+data.loans.length+' from backup?',async()=>{await save(data.loans,0);page=0;reset()})
 }catch{sheet('Restore failed','Choose a valid GGives JSON backup.')}
}
const menus=items=>items.map(([a,t])=>b(a,t,a.startsWith('tx:')?'menu '+transactionTones[Number(a.slice(3))]:'menu')).join('')
async function act(a,i){
 switch(a){
 case 'page':page=i;reset();break
 case 'filter':filter=i;render();break
 case 'menu':
 dlg.className='drawer';dirty=false;submit=null
 dlg.innerHTML='<strong tabindex="-1" autofocus>GGives</strong>'+menus([['manage','Manage loans'],['backup','Backup & restore'],['help','How it works'],['install','Install app'],['refresh','Refresh app'],['about','About GGives']])
 openLayer(dlg);break
 case 'manage':sheet('Manage loans',loans.map((l,j)=>row('setup:'+j,esc(l.name),money(l.total),'Edit schedule')).join('')+b('new','Add loan','primary'));break
 case 'new':setup();break
 case 'setup':setup(i);break
 case 'generate':generate();break
 case 'backup':sheet('Backup & restore','<p>Records stay on this device. Save a private copy before clearing data or changing phones. Backups include deleted entries.</p>'+menus([['json','Export JSON backup'],['csv','Export active history as CSV'],['restore','Restore JSON backup']]));break
 case 'json':case 'csv':download(a==='csv');break
 case 'restore':$('#backup').click();break
 case 'help':sheet('How it works','<p>Enter past transactions in date order. Record receipts before spending on the same day. Each loan has separate funds.</p><p>Available cash covers the earliest unpaid months. Money used is due back in the final months. Daryl covers the rest. Check Home for shortages within seven days, even if your own contribution is due later.</p><p>Funded means cash is ready. Record Paid to GGives after sending payment. Extra payments roll forward. Tap history to correct entries or use Deleted to restore them.</p>');break
 case 'install':sheet('Install GGives','<p>iPhone · In Safari tap Share, then Add to Home Screen.</p><p>Android · In Chrome open the menu and choose Install app or Add to Home screen.</p>Install before entering records. Browser and installed storage may be separate. Export a backup to transfer data.');break
 case 'about':sheet('GGives v1.2','<p>Independent manual tracker. No connection to GCash, automatic payments, cloud sync or background reminders.</p>Amounts in PHP · Manila dates');break
 case 'plus':$('aside').innerHTML='<article>'+menus(types.map((t,j)=>['tx:'+j,t]))+'</article>'+ib('collapse','close');break
 case 'collapse':$('aside').innerHTML=ib('plus','add');break
 case 'tx':transaction(i);break
 case 'edit':transaction(loan.tx[i].type,i);break
 case 'delete':confirmAction('Move this entry to Deleted?',()=>toggle(i));break
 case 'all':$('#amount').value=amt(state.owe);$('#amount').dispatchEvent(new Event('input',{bubbles:true}));break
 case 'detail':{
 const r=state.rows[i]
 sheet(pretty(r.date),[['Installment',r.n],['Paid to GGives',r.n-r.left],['Available funds',r.fund],['Awaiting Daryl',r.daryl],['My contribution',r.me],['Remaining',r.left]].map(([t,n],j)=>'<p>'+line(t,'<b class="'+(['','sent','returned','received','pending','used'][j]||'')+'">'+money(n)+'</b>')+'</p>').join('')+(r.left?b('pay:'+i,'Record GGives payment','primary'):''))
 break}
 case 'pay':transaction(3,undefined,i);break
 case 'close':closeSheet();break
 case 'refresh':await refresh()
 }
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-a]')
 if(dlg.className==='drawer'&&dlg.open)dlg.close()
 if($('aside article')&&!e.target.closest('aside>button'))$('aside').innerHTML=ib('plus','add')
 if(!btn||busy)return
 const [a,i]=btn.dataset.a.split(':')
 act(a,i===undefined?undefined:Number(i)).catch(fail)
})
const registration='serviceWorker' in navigator?navigator.serviceWorker.register('./sw.js').catch(()=>null):null
async function refresh(){
 try{
 const reg=await registration
 if(!reg||!navigator.onLine)throw Error()
 await reg.update()
 if(reg.installing)await new Promise((ok,no)=>{
 const worker=reg.installing
 worker.onstatechange=()=>{if(worker.state==='installed'||worker.state==='activated')ok();if(worker.state==='redundant')no()}
 setTimeout(no,9000)
 })
 if(reg.waiting)await new Promise((ok,no)=>{
 navigator.serviceWorker.addEventListener('controllerchange',ok,{once:true});reg.waiting.postMessage('activate');setTimeout(no,6000)
 })
 if(dlg.open)return toast('Close the form to refresh.')
 location.reload()
 }catch{toast('Could not update. Check your connection and retry.')}
}
// Refresh due-date labels when returning from the background.
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&db&&!dlg.open&&!busy&&loan)render()
})

// Keep the field and its draft mounted while the picker is open.
function picker(title){
 const d=document.createElement('dialog')
 d.className='picker'
 d.setAttribute('aria-label',title)
 d.innerHTML=line('<h2>'+esc(title)+'</h2>','<button aria-label="Close">'+icon('close')+'</button>')+'<div class="options"></div>'
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 d.onclick=e=>{if(e.target===d&&e.clientY<d.getBoundingClientRect().top)d.close()}
 document.body.append(d)
 return d
}
function choose(d,field,value,label){
 d.close()
 field.value=value
 field.textContent=label
 field.dispatchEvent(new Event('input',{bubbles:true}))
 field.dispatchEvent(new Event('change',{bubbles:true}))
}
function customChoices(root){
 for(const select of root.querySelectorAll('select')){
 const field=document.createElement('button')
 field.type='button'
 field.className='choice'
 field.id=select.id
 field.value=select.value
 const title=select.getAttribute('aria-label')||'Apply from installment'
 field.setAttribute('aria-haspopup','dialog')
 const options=Array.from(select.options)
 function update(){
  field.textContent=options.find(o=>o.value===field.value)?.textContent||'Choose'
  field.setAttribute('aria-label',title+', '+field.textContent)
 }
 field.addEventListener('input',update)
 update()
 select.replaceWith(field)
 field.onclick=()=>{
  const d=picker(title)
  for(const o of options){
   const el=document.createElement('button')
   el.className='menu'
   el.textContent=o.textContent
   if(o.value===field.value){
    el.classList.add('active');el.textContent+=' ✓';el.autofocus=true
   }
   el.onclick=()=>choose(d,field,o.value,o.textContent)
   d.querySelector('.options').append(el)
  }
  openLayer(d)
 }
 }
}
dlg.addEventListener('click',e=>{
 const field=e.target.closest('[data-date]')
 if(!field||field.disabled)return
 const d=picker('Choose date'),body=d.querySelector('.options')
 let cursor=field.value.slice(0,7)+'-01'
 function paint(){
  const base=new Date(cursor),year=base.getUTCFullYear(),monthIndex=base.getUTCMonth()
  const title=base.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})
  body.innerHTML='<div class="line"><button aria-label="Previous month">‹</button><b aria-live="polite">'+title+'</b><button aria-label="Next month">›</button></div><div class="days"></div>'
  const [prev,next]=body.querySelectorAll('button')
  prev.onclick=()=>{cursor=monthly(cursor,-1);paint();body.querySelector('button').focus()}
  next.onclick=()=>{cursor=monthly(cursor,1);paint();body.querySelectorAll('button')[1].focus()}
  next.disabled=!!field.max&&cursor.slice(0,7)>=field.max.slice(0,7)
  const grid=body.querySelector('.days'),now=today()
  for(const name of ['Su','Mo','Tu','We','Th','Fr','Sa'])grid.innerHTML+='<small>'+name+'</small>'
  for(let i=0;i<base.getUTCDay();i++)grid.append(document.createElement('span'))
  const count=new Date(Date.UTC(year,monthIndex+1,0)).getUTCDate()
  for(let i=1;i<=count;i++){
   const date=cursor.slice(0,8)+String(i).padStart(2,'0'),day=document.createElement('button')
   day.textContent=i;day.disabled=!!field.max&&date>field.max
   day.setAttribute('aria-label',pretty(date))
   if(date===now)day.className='active'
   day.setAttribute('aria-pressed',String(date===field.value))
   day.onclick=()=>choose(d,field,date,pretty(date))
   grid.append(day)
  }
  const jump=document.createElement('button')
  jump.className='blue';jump.textContent='Today · '+pretty(now)
  jump.onclick=()=>choose(d,field,now,pretty(now))
  body.append(jump)
 }
 paint();openLayer(d)
})

// Hold the original offset across nested pickers and confirmations.
let frozenY=null
function openLayer(layer){
 const root=document.documentElement
 if(frozenY===null){
  frozenY=window.scrollY
  root.style.setProperty('--page-top',-frozenY+'px')
  root.classList.add('modal-open')
  window.visualViewport?.addEventListener('resize',fitLayer)
  window.visualViewport?.addEventListener('scroll',fitLayer)
  fitLayer()
 }
 layer.addEventListener('close',releasePage,{once:true})
 try{layer.showModal()}catch(error){releasePage();throw error}
}
function fitLayer(){
 const view=window.visualViewport
 if(!view)return
 const style=document.documentElement.style
 style.setProperty('--visible-height',view.height+'px')
 style.setProperty('--keyboard-gap',Math.max(0,window.innerHeight-view.height-view.offsetTop)+'px')
}
function releasePage(){
 if(frozenY===null||document.querySelector('dialog[open]'))return
 const root=document.documentElement,y=frozenY
 frozenY=null
 window.visualViewport?.removeEventListener('resize',fitLayer)
 window.visualViewport?.removeEventListener('scroll',fitLayer)
 root.classList.remove('modal-open')
 for(const key of ['--page-top','--visible-height','--keyboard-gap'])root.style.removeProperty(key)
 window.scrollTo(0,y)
}

const transactionTones=['received','used','returned','sent']
function statusChip(r){
 const tone=!r.left?'returned':r.date<today()?'used':r.fund===r.left?'sent':r.me||r.fund?'pending':'received'
 return '<span class="tag '+tone+'">'+status(r)+'</span>'
}
