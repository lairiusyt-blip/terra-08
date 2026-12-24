const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
let saved
const ctx={navigator:{},localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v}}
vm.runInNewContext(['core.js','data.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n'),ctx)
const {quote,seed,processAction:act,request,report}=ctx
const db=seed(),t=db.tiles[0]
for(const [area,pack,n] of [[20,1.5,15],[63,1.1,63],['0,01',1,1],[10,1.1,10],[10.01,1.1,11]]){
 assert.equal(quote(area,{...t,pack}).qty,n)
}
for(const x of [0,-1,'','a','1.005'])assert.throws(()=>quote(x,t),/площадь/)
const sale={op:'sale',sku:t.sku,id:'a'.repeat(24),area:20,price:t.price,pack:t.pack}
const add={...sale,op:'in',qty:1,id:'b'.repeat(24)}
assert.throws(()=>act(db,sale,'seller'),/Не хватает 1/)
assert.throws(()=>act(db,add,'seller'),/прав/)
assert.throws(()=>act(db,sale,'stock'),/прав/)
assert.throws(()=>act(db,{...add,qty:1.5},'stock'),/целых/)
assert.throws(()=>act(db,{...add,price:1},'stock'),/изменилась/)
assert.equal(db.log.length,0)
assert.match(act(db,{op:'import',text:fs.readFileSync(__dirname+'/types.csv','utf8')},'stock'),/Строка/)
async function test(){
 const s={login:'seller',password:'1234'},w={login:'stock',password:'4321'}
 await assert.rejects(request({...s,password:'x'},sale),/пароль/)
 await assert.rejects(request(s,sale),/Не хватает/)
 assert.equal(saved,undefined)
 assert.equal((await request(w,add)).db.log[0].after,15)
 assert.equal((await request(s,sale)).db.log[1].after,0)
 const res=await request(s,sale)
 assert.equal(res.db.log.length,2)
 assert.match(report(res.db,'2000','2099'),/Итого;2;15/)
 console.log('PASS',res.message,report(res.db,'2000','2099'))
}
test()
