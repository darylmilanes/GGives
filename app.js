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
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Manila'}).format(new Date())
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
 return (r?`<article class="hero">${line('Next GGives payment','<span class="badge">'+status(r)+'</span>')}<strong>${money(r.left)}</strong>${pretty(r.date)} · ${days===0?'Due today':Math.abs(days)+' days '+(days<0?'overdue':'left')}</article>`:card('All GGives installments paid.'))+
 (r&&days<=7?`<div class="warn">${days<0?'Overdue':days?'Due soon':'Due today'} · ${r.left>r.fund?money(r.left-r.fund)+' short. '+(r.daryl?money(r.daryl)+' expected from Daryl. ':'')+(r.me?money(r.me)+' to return.':''):'Funds ready. Record payment once sent.'}</div>`:'')+
 card(`<div class="grid">${tile('Daryl’s balance',debt,'green')}${tile('Available funds',cash,'green')}${tile('My outstanding balance',owe,'red')}${tile('GGives balance',balance,'red')}</div>`)+
 card(line('<h2>My next contribution</h2>',icon('Schedule'))+(f?`<strong class="blue">${money(f.me)}</strong> by ${pretty(f.date)}`:'No money to return.')+
 '<small>'+(through?'Funds cover payments through '+pretty(through.date)+'. ':'')+(debt?'Projection assumes Daryl pays on schedule.':'Daryl has paid in full.')+'</small>')+
 card('<h2>Progress</h2>'+bar('Daryl’s payments',received,loan.total)+bar('GGives payments',paid,loan.total)+(used?bar('Money returned',returned,used):''))
}
function render(){
 loan=loans[id];state=loan&&calculate(loan)
 $('header').innerHTML=ib('menu','menu')+'<img src="icon-192.png" alt=""><strong>GGives</strong><small style="margin-right:auto">v1.0</small>'+ib('refresh','refresh')
 $('nav').innerHTML=['Home','Schedule','History'].map((n,i)=>b('page:'+i,icon(n)+n,page===i?'active':'')).join('')
 $('aside').innerHTML=loan?ib('plus','add'):''
 if(!loan){main.innerHTML=card('<h1>Plan your first payment</h1><p>Set up a loan to see what’s covered and when to put money back.</p>'+b('new','Set up loan','primary')+b('restore','Restore backup','blue')+'<small>Records stay on this device. Export backups before clearing data or changing phones.</small>');return}
 let html=`<select aria-label="Current loan" id="loan">${loans.map((l,i)=>opt(i,l.name,id===i)).join('')}</select>`
 if(!page)html+=home()
 if(page===1){
 html+='<div class="tabs">'+['All','Upcoming','Paid','My share'].map((n,i)=>b('filter:'+i,n,i===filter?'active':'')).join('')+'</div>'
 html+=card(state.rows.map((r,i)=>[true,r.left,!r.left,r.me][filter]?row('detail:'+i,pretty(r.date),money(r.left||r.n),[r.fund?'Funded':'',r.daryl?'Daryl':'',r.me?'Me '+money(r.me):''].filter(Boolean).join(' · '),status(r)):'').join('')||'No matching installments.')
 }
 if(page===2){
 html+=`<div class="pair"><select aria-label="Type" id="kind">${['All transactions',...types,'Deleted'].map((t,i)=>opt(i,t,filter===i)).join('')}</select><select aria-label="Month" id="months">${opt('','All months',!month)}${[...new Set(loan.tx.map(t=>t.date.slice(0,7)))].sort().reverse().map(m=>opt(m,m,m===month)).join('')}</select></div>`
 html+=card(loan.tx.map((t,i)=>({...t,i})).reverse().sort((a,b)=>b.date.localeCompare(a.date)).filter(t=>(filter===5?t.deleted:!t.deleted&&(!filter||filter===t.type+1))&&t.date.startsWith(month)).map(t=>row('edit:'+t.i,types[t.type],(t.type%2?'−':'+')+money(t.n),pretty(t.date),t.own?'Includes '+money(t.own)+' personal':'')).join('')||'No transactions here yet.')
 }
 main.innerHTML=html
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
 dlg.innerHTML=`<form>${line('<h1>'+title+'</h1>',ib('close','close'))}${body}<div role="alert" class="error"></div>${fn?'<div class="actions">'+extra+b('close','Cancel')+'<button class="primary">'+label+'</button></div>':''}</form>`
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
function fail(e){let el=$('.error')||main;el.textContent=e.message;el.scrollIntoView({block:'nearest'})}
function confirmAction(title,fn){
 const d=document.createElement('dialog');document.body.append(d)
 d.innerHTML='<form method="dialog"><h2>'+title+'</h2><div class="actions"><button>Cancel</button><button value="yes" class="primary">Confirm</button></div></form>'
 d.onclose=async()=>{d.remove();if(d.returnValue==='yes')try{await fn()}catch(e){fail(e)}}
 d.showModal()
}
function closeSheet(){if(busy)return;dirty?confirmAction('Discard unsaved changes?',()=>dlg.close()):dlg.close()}
dlg.oncancel=e=>{e.preventDefault();closeSheet()}
dlg.onsubmit=async e=>{
 e.preventDefault();if(busy||!submit)return
 busy=true;try{await submit()}catch(err){fail(err)}finally{busy=false}
}
const val=k=>$('#'+k).value.trim()
const field=(name,k,v='',mode='decimal',optional=false)=>`<label>${name}<input id="${k}" value="${esc(v)}" ${optional?'':'required'} ${mode==='date'?'type=date':'inputmode='+mode} maxlength="140"></label>`
const amt=n=>(n/100).toFixed(2)
function setup(i){
 const old=loans[i]
 sheet(old?'Edit loan':'Set up loan',field('Loan name','title',old?.name||'GGives '+(loans.length+1),'text')+field('Total payable including interest (₱)','total',old?amt(old.total):'')+field('Installments','count',old?.rows.length||'','numeric')+field('Monthly payment (₱)','regular',old?amt(old.rows[0].n):'')+field('First due date','start',old?.rows[0].date||today(),'date')+b('generate','Generate schedule','blue')+'<div id="schedule"></div>',()=>{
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
 const record={type,n:cents(val('amount')),date:val('date'),note:val('note'),ref:payment?val('ref'):'',own:payment?cents(val('own')||'0'):0,index:payment?+val('index'):0}
 list[id].tx[i??loan.tx.length]=record
 return list
 }
 sheet(types[type],'<small>'+esc(loan.name)+' · Available '+money(state.cash)+' · To return '+money(state.owe)+'</small>'+
 field('Transaction date','date',t?.date||today(),'date')+
 (payment?`<label>Apply from installment<select id="index">${state.rows.map((r,j)=>opt(j,pretty(r.date)+' · '+money(r.left)+' left',j===p)).join('')}</select></label>`:'')+
 field('Amount (₱)','amount',t?amt(t.n):payment&&p>=0?amt(state.rows[p].left):'')+
 (type===2&&!t?b('all','Return all','blue'):'')+
 (payment?field('Included personal return (₱, optional)','own',t?.own?amt(t.own):'','decimal',true)+'<small>Only for money you used and are now paying directly. The remainder comes from available funds.</small>'+field('Reference (optional)','ref',t?.ref||'','text',true):'')+
 field('Remarks (optional)','note',t?.note||'','text',true)+'<div id="preview"></div>',()=>save(draft()),'Save',t?ib('delete:'+i,'trash'):'')
 $('#date').max=today()
 function preview(){
 if(!val('amount')){$('#preview').textContent='';return}
 try{
 const s=calculate(draft()),f=s.first,old=state.first
 $('#preview').innerHTML=card('Available after saving · '+money(s.cash)+'<p>My next contribution<br>'+(old?pretty(old.date)+' → ':'')+(f?money(f.me)+' by '+pretty(f.date):'None')+'</p>')
 }catch(e){$('#preview').textContent=e.message}
 }
 $('#amount').oninput=preview
 if(type===1)$('#date').oninput=preview
 if(payment){
 $('#own').oninput=preview
 $('#index').onchange=()=>{$('#amount').value=amt(state.rows[+val('index')].left);preview()}
 }
 preview()
}
function toggle(i){let list=structuredClone(loans),t=list[id].tx[i];t.deleted=!t.deleted;return save(list)}
dlg.oninput=e=>{
 dirty=true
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
 }catch{sheet('Restore failed','Choose a valid GGives v1.0 JSON backup.')}
}
const menus=items=>items.map(([a,t])=>b(a,t,'menu')).join('')
async function act(a,i){
 switch(a){
 case 'page':page=i;reset();break
 case 'filter':filter=i;render();break
 case 'menu':
 dlg.className='drawer';dirty=false;submit=null
 dlg.innerHTML='<strong>GGives</strong>'+menus([['manage','Manage loans'],['backup','Backup & restore'],['help','How it works'],['install','Install app'],['refresh','Refresh app'],['about','About GGives']])
 dlg.showModal();break
 case 'manage':sheet('Manage loans',loans.map((l,j)=>row('setup:'+j,esc(l.name),money(l.total),'Edit schedule')).join('')+b('new','Add loan','primary'));break
 case 'new':setup();break
 case 'setup':setup(i);break
 case 'generate':generate();break
 case 'backup':sheet('Backup & restore','<p>Records stay on this device. Save a private copy before clearing data or changing phones. Backups include deleted entries.</p>'+menus([['json','Export JSON backup'],['csv','Export active history as CSV'],['restore','Restore JSON backup']]));break
 case 'json':case 'csv':download(a==='csv');break
 case 'restore':$('#backup').click();break
 case 'help':sheet('How it works','<p>Enter past transactions in date order. Record receipts before spending on the same day. Each loan has separate funds.</p><p>Available cash covers the earliest unpaid months. Money used is due back in the final months. Daryl covers the rest. Check Home for shortages within seven days, even if your own contribution is due later.</p><p>Funded means cash is ready. Record Paid to GGives after sending payment. Extra payments roll forward. Tap history to correct entries or use Deleted to restore them.</p>');break
 case 'install':sheet('Install GGives','<p>iPhone · In Safari tap Share, then Add to Home Screen.</p><p>Android · In Chrome open the menu and choose Install app or Add to Home screen.</p>Install before entering records. Browser and installed storage may be separate. Export a backup to transfer data.');break
 case 'about':sheet('GGives v1.0','<p>Independent manual tracker. No connection to GCash, automatic payments, cloud sync or background reminders.</p>Amounts in PHP · Manila dates');break
 case 'plus':$('aside').innerHTML='<article>'+menus(types.map((t,j)=>['tx:'+j,t]))+'</article>'+ib('collapse','close');break
 case 'collapse':$('aside').innerHTML=ib('plus','add');break
 case 'tx':transaction(i);break
 case 'edit':transaction(loan.tx[i].type,i);break
 case 'delete':confirmAction('Move this entry to Deleted?',()=>toggle(i));break
 case 'all':$('#amount').value=amt(state.owe);$('#amount').dispatchEvent(new Event('input',{bubbles:true}));break
 case 'detail':{
 const r=state.rows[i]
 sheet(pretty(r.date),[['Installment',r.n],['Paid to GGives',r.n-r.left],['Available funds',r.fund],['Awaiting Daryl',r.daryl],['My contribution',r.me],['Remaining',r.left]].map(([t,n])=>'<p>'+line(t,money(n))+'</p>').join('')+(r.left?b('pay:'+i,'Record GGives payment','primary'):''))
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
