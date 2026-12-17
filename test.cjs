const {monthly,calculate}=require('./calculations.js')
const assert=require('node:assert/strict')
const l={name:'Test',total:6000000,rows:Array.from({length:12},(_,i)=>({date:monthly('2027-01-15',i),n:500000})),tx:[]}
function add(type,n,own=0){l.tx.push({date:'2026-12-17',type,n,own,index:0,ref:'',note:''})}
assert.equal(monthly('2028-01-31',1),'2028-02-29')
assert.equal(monthly('2028-01-31',2),'2028-03-31')
assert.equal(calculate(l).cash,0)
add(0,6000000);add(1,1500000);add(3,3000000)
let s=calculate(l)
assert.equal(s.first.date,'2027-10-15')
assert.equal(s.cash,1500000)
add(2,300000)
assert.equal(calculate(l).first.me,200000)
add(3,2000000,200000)
assert.equal(calculate(l).owe,1000000)
assert.equal(calculate(l).cash,0)
add(1,1);assert.throws(()=>calculate(l));l.tx.pop()
add(2,1000001);assert.throws(()=>calculate(l));l.tx.pop()
l.tx=[];add(0,4000000);add(1,1000000);add(3,2500000)
s=calculate(l)
assert.equal(s.first.date,'2027-07-15')
assert.equal(s.rows[6].me,500000)
assert.equal(s.debt,2000000)
l.tx[0].deleted=true;assert.throws(()=>calculate(l))
l.tx=[]
for(let i=0;i<500;i++){
 l.tx=[];const rand=n=>Math.floor(Math.random()*n)
 const got=rand(l.total)+1,used=rand(got),paid=rand(got-used)
 add(0,got);if(used)add(1,used);if(paid)add(3,paid)
 s=calculate(l)
 assert.equal(s.cash+s.debt+s.owe,s.balance)
 for(let r of s.rows)assert.equal(r.left,r.me+r.daryl+r.fund)
}
console.log('Allocation tests passed')

const {paymentParts}=require('./calculations.js')
function pay(total,personal){
 const {n,own}=paymentParts(total,personal)
 add(3,n,own)
 return calculate(l)
}
l.tx=[]
add(0,3000000)
assert.equal(calculate(l).cash,3000000)
add(1,500000)
s=pay('','2000.25')
assert.deepEqual([s.cash,s.owe,s.paid,s.returned,s.debt],[2500000,299975,200025,200025,3000000])
s=pay('2999.75','999.75')
assert.deepEqual([s.cash,s.owe,s.paid],[2300000,200000,500000])
s=pay('1000','')
assert.deepEqual([s.cash,s.owe,s.paid],[2200000,200000,600000])
assert.throws(()=>paymentParts('',''))
assert.throws(()=>paymentParts('','0'))
assert.throws(()=>paymentParts('100','101'))
assert.throws(()=>pay('','2000.01'))
l.tx=[]
add(0,500000);add(1,500000)
s=pay('','5000')
assert.deepEqual([s.cash,s.owe,s.paid],[0,0,500000])
l.tx[2].deleted=true
assert.equal(calculate(l).owe,500000)
console.log('Personal return tests passed')

// October loan, three installments paid and six covered by receipts.
l.tx=[]
l.rows.forEach((r,i)=>r.date=monthly('2026-10-01',i))
add(0,3000000);add(3,1500000);add(1,950000)
function expectDates(partner,amount,borrower,due){
 const x=calculate(l)
 assert.deepEqual([x.first?.date,x.first?.me,x.borrowerNext?.date,x.borrowerNext?.daryl],[partner,amount,borrower,due])
 assert.equal(x.rows.reduce((n,r)=>n+r.daryl,0),x.debt)
 assert.equal(x.rows.reduce((n,r)=>n+r.me,0),x.owe)
}
expectDates('2027-02-01',450000,'2027-04-01',500000)
assert.equal(calculate(l).rows[5].me,500000)
add(0,1000000)
expectDates('2027-04-01',450000,'2027-06-01',500000)
add(1,1550000)
expectDates('2027-01-01',500000,'2027-06-01',500000)
add(2,1550000);add(0,120000)
expectDates('2027-04-01',330000,'2027-06-01',380000)
add(0,1880000)
expectDates('2027-08-01',450000,undefined,undefined)
l.tx=[];add(0,500000);add(3,500000);l.tx[1].index=3
assert.equal(calculate(l).rows[0].misapplied,500000)
assert.equal(calculate(l).borrowerNext.date,'2026-11-01')
console.log('Protected advances passed')
