function check(ok,msg='Invalid loan or backup'){if(!ok)throw Error(msg)}
function dateOK(d){return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d)}
function monthly(d,i){
 const [y,m,k]=d.split('-').map(Number)
 return new Date(Date.UTC(y,m-1+i,Math.min(k,new Date(Date.UTC(y,m+i,0)).getUTCDate()))).toISOString().slice(0,10)
}
const valid=n=>Number.isSafeInteger(n)&&n>0&&n<=1e12
function calculate(l){
 check(typeof l.name==='string'&&l.name.trim()&&valid(l.total)&&Array.isArray(l.rows)&&l.rows.length&&l.rows.length<=360&&Array.isArray(l.tx))
 let sum=0
 const rows=l.rows.map(({date,n},i)=>{
 check(valid(n)&&dateOK(date)&&(!i||date>l.rows[i-1].date),'Enter increasing due dates and positive amounts.')
 sum+=n
 return {date,n,left:n}
 })
 check(sum===l.total,'Installments must add up to the loan total.')
 let cash=0,used=0,returned=0,received=0,paid=0
 for(const t of [...l.tx].sort((a,b)=>a.date.localeCompare(b.date))){
 const {date,n,type,own,index}=t
 check(dateOK(date)&&valid(n)&&[0,1,2,3].includes(type)&&typeof t.note==='string'&&typeof t.ref==='string','Check the transaction date, amount and type.')
 if(t.deleted===true)continue
 if(type===0){cash+=n;received+=n;check(received<=sum,'Receipt exceeds the borrower’s remaining balance.')}
 if(type===1){cash-=n;used+=n}
 if(type===2){cash+=n;returned+=n}
 if(type===3){
 check(Number.isInteger(index)&&rows[index]&&Number.isSafeInteger(own)&&own>=0&&own<=n,'Check installment and personal amount.')
 returned+=own;cash+=own-n;paid+=n
 let rest=n
 for(const r of rows.slice(index)){let part=Math.min(r.left,rest);r.left-=part;rest-=part}
 check(!rest,'Payment exceeds unpaid installments from this date.')
 }
 check(cash>=0,'Insufficient funds on '+date+'. Check earlier entries or enter your personal share.')
 check(returned<=used,'Return exceeds money used as of '+date+'.')
 }
 // Reserve the borrower's unpaid balance from the end of the original
 // schedule. Payments to GGives and withdrawals cannot move that boundary.
 let debt=sum-received
 for(const r of [...rows].reverse()){
  r.daryl=Math.min(debt,r.n)
  debt-=r.daryl
 }
 // Cash goes first. Defer unused return obligations until a shortage
 // would otherwise require collecting a protected installment twice.
 let available=cash,mine=used-returned
 for(const r of rows){
  r.fund=Math.min(available,r.left)
  available-=r.fund
  const gap=r.left-r.fund
  r.me=Math.min(mine,Math.max(0,gap-r.daryl))
  mine-=r.me
  // A payment directed to a later installment may have used earlier cash.
  r.misapplied=Math.max(0,gap-r.me-r.daryl)
 }
 return {rows,cash,used,returned,received,paid,debt:sum-received,owe:used-returned,balance:sum-paid,next:rows.find(r=>r.left),borrowerNext:rows.find(r=>r.daryl),first:rows.find(r=>r.me)}
}
if(typeof module!=='undefined')module.exports={calculate,monthly,paymentParts}

function paymentParts(total,personal){
 function parse(value){
  if(!value)return 0
  check(/^\d+(\.\d{1,2})?$/.test(value),'Use pesos with up to two decimal places.')
  const result=Math.round(Number(value)*100)
  check(Number.isSafeInteger(result)&&result<=1e12,'Enter a smaller amount.')
  return result
 }
 const own=parse(personal),n=total?parse(total):own
 check(n>0,personal?'Enter a positive payment.':'Enter a positive amount.')
 check(own<=n,'Personal return cannot exceed the total payment.')
 return {n,own}
}
