// Площади задаются с точностью до сотой м².
function seed(){
 const roles=[{role:'sale',title:'Продавец'},{role:'store',title:'Кладовщик'}]
 const users=[{login:'seller',role:'sale'},{login:'stock',role:'store'}]
 const kinds=['Керамогранит','Керамика','Мозаика','Клинкер'].map((name,i)=>({kind:'K'+(i+1),name}))
 const tiles=['Травертин','Графит','Кальцит','Охра','Лён','Лагуна','Фарфор','Камелия','Яшма','Малахит','Галька','Оникс','Терракота','Базальт','Дюна','Медный','Арктика','Верона','Каштан','Сланец','Песчаник','Опал','Дымка','Риф'].map((name,i)=>({
  sku:'T'+(101+i),name,kind:'K'+(1+Math.floor(i/4)%4),pack:[1.5,1.44,1.2,0.96,1.08,1.62][i%6],price:1290+110*(i*3%13),base:i===0?14:i*9%45
 }))
 return {roles,users,kinds,tiles,log:[]}
}
const schema={roles:['Роли','role','title'],users:['Сотрудники','login','role'],kinds:['Виды','kind','name'],tiles:['Плитка','sku','name','kind','pack','price','base'],log:['Журнал','id','date','login','sku','op','area','pack','qty','price','before','after']}
function check(ok,msg){if(!ok)throw Error(msg)}
function units(value){
 const s=String(value).trim().replace(',','.')
 check(/^\d{1,6}(\.\d{1,2})?$/.test(s)&&Number(s)>0,'Введите положительную площадь с точностью до 0,01 м²')
 return Math.round(Number(s)*100)
}
function quote(area,t){
 const a=units(area), p=units(t.pack)
 const qty=Math.ceil(a*11/(p*10))
 return {area:a/100,target:a*11/1000,qty,cover:qty*p/100,total:qty*t.price}
}
function balance(db,t){
 const n=db.log.filter(r=>r.sku===t.sku).reduce((v,r)=>v+(r.op==='in'?r.qty:-r.qty),t.base)
 check(Number.isSafeInteger(n)&&n>=0,'Проверьте журнал склада')
 return n
}
function roleOf(db,login){
 const role=db.users.find(x=>x.login===login)?.role
 check(db.roles.some(x=>x.role===role),'Нет доступа')
 return role
}
function processAction(db,q,login,date=new Date().toISOString()){
 const role=roleOf(db,login)
 if(q.op==='read')return ''
 check(q.op==='sale'?role==='sale':role==='store','Недостаточно прав')
 if(q.op==='import')return importKinds(db,q.text)
 if(q.op==='edit'||q.op==='add'){
  check(/^T[0-9]{3,6}$/.test(q.sku),'Пример артикула T125')
  const old=db.tiles.find(t=>t.sku===q.sku)
  check(q.op==='edit'?!!old:!old,'Проверьте артикул')
  check(db.kinds.some(k=>k.kind===q.kind)&&validName(q.name),'Проверьте название и вид')
  check(Number.isInteger(q.price)&&q.price>0&&q.price<=1000000,'Цена от 1 до 1 000 000 ₽')
  const row={sku:q.sku,name:q.name.trim(),kind:q.kind,pack:units(q.pack)/100,price:q.price,base:old?old.base:0}
  if(old)Object.assign(old,row)
  else db.tiles.push(row)
  return 'Карточка сохранена'
 }
 check(['in','sale'].includes(q.op)&&/^[a-f0-9]{24}$/.test(q.id),'Неверный запрос')
 if(db.log.some(r=>r.id===q.id))return 'Операция уже записана'
 const t=db.tiles.find(x=>x.sku===q.sku)
 check(t,'Товар не найден')
 const before=balance(db,t),sale=q.op==='sale'
 const calc=sale?quote(q.area,t):null
 const qty=sale?calc.qty:q.qty
 check(Number.isSafeInteger(qty)&&qty>0&&qty<=1000000,'Количество от 1 до 1 000 000 целых упаковок')
 check(q.price===t.price&&q.pack===t.pack,'Карточка изменилась. Обновите данные')
 check(!sale||before>=qty,'Недостаточно плитки. Нужно '+qty+', на складе '+before+'. Не хватает '+(qty-before)+' уп.')
 const after=before+(sale?-qty:qty)
 db.log.push({id:q.id,date,login,sku:t.sku,op:q.op,area:sale?calc.area:0,pack:t.pack,qty,price:t.price,before,after})
 return (sale?'Продажа оформлена':'Поступление принято')+' · '+before+' → '+after+' уп.'
}
function validName(s){return /^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z0-9 .-]{0,49}$/.test(s.trim())}
function importKinds(db,text){
 const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
 check(lines.shift()==='kind;name','Строка 1. Нужен заголовок kind;name')
 let count=0,errors=[]
 lines.forEach((line,i)=>{
  const [kind,name,...rest]=line.split(';').map(x=>x.trim())
  const msg='Строка '+(i+2)+'. '
  if(rest.length||!/^K[1-9]\d{0,4}$/.test(kind)||!name||!validName(name))errors.push(msg+'Ошибка формата')
  else if(db.kinds.some(x=>x.kind===kind||x.name.toLowerCase()===name.toLowerCase()))errors.push(msg+'Повтор')
  else {db.kinds.push({kind,name});count++}
 })
 return ['Добавлено видов: '+count,...errors].join('\n')
}
function report(db,start,end){
 check(start&&end&&start<=end,'Проверьте период')
 const days={}
 for(const r of db.log){
  const day=r.date.slice(0,10)
  if(day<start||day>end)continue
  const v=days[day]||(days[day]=[0,0])
  v[0]++
  if(r.op==='sale')v[1]+=r.qty
 }
 const sum=Object.values(days).reduce((a,b)=>[a[0]+b[0],a[1]+b[1]],[0,0])
 return ['Дата;Операции;Продано упаковок',...Object.keys(days).sort().map(k=>k+';'+days[k].join(';')),'Итого;'+sum.join(';')].join('\r\n')
}
