const $=s=>document.querySelector(s), main=$('main'),modal=$('dialog')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3}), rub=n=>fmt(n)+' ₽'
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
const today=()=>new Date().toISOString().slice(0,10)
let db,auth,tab=0,sku='T101',area='20',qty='1',pending=false,category='',token=uid()
const tile=()=>db.tiles.find(x=>x.sku===sku),kind=t=>db.kinds.find(k=>k.kind===t.kind).name
const store=()=>auth.login==='stock'
const tones=['#ceb69b','#484e51','#e5dfd3','#bf805a','#c6bda9','#699995','#dedada','#ba857c','#8a6551','#526d5e','#acb0b0','#474347']
function sample(t){
 const j=Number(t.sku.slice(1))-101
 return `<div class="tile k${t.kind}" style="--stone:${tones[Math.abs(j)%tones.length]}"><span>${esc(t.sku)}</span></div>`
}
function popup(title,html){
 modal.innerHTML=`<div class="row"><h2>${esc(title)}</h2><button class="close" aria-label="Закрыть" onclick="modal.close()">×</button></div>${html}`
 if(!modal.open)modal.showModal()
}
async function send(q,a=auth){
 if(pending)return
 pending=true;document.body.classList.add('busy')
 try{
  const r=await request(a,q)
  auth=a;db=r.db
  if(!tile())sku=db.tiles[0].sku
  token=uid();modal.close();render()
  if(r.message)popup('Результат',`<p class="message">${esc(r.message)}</p><button class="primary" onclick="modal.close()">Готово</button>`)
 }catch(e){popup('Ошибка',`<p>${esc(e.message)}</p><p>Проверьте введённые данные. При сбое сети обновите журнал перед повторной отправкой.</p>`)}
 finally{pending=false;document.body.classList.remove('busy')}
}
function login(f){
 const url=f.url.value.trim()
 if(url&&!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))return popup('Ошибка','Проверьте URL Google Apps Script')
 send({op:'read'},{login:f.user.value,password:f.pass.value,url})
}
main.innerHTML=`<div class="welcome"><div class="poster"><small>СТРОИТЕЛЬНЫЙ МАГАЗИН</small><h1>Плитка и отделка</h1><div class="stack">${seed().tiles.slice(0,3).map(sample).join('')}</div></div>
<form onsubmit="event.preventDefault();login(this)"><h1>Вход в систему</h1><label>Сотрудник<select name="user"><option value="seller">Продавец</option><option value="stock">Кладовщик</option></select></label><label>Пароль<input name="pass" type="password" required autocomplete="current-password"></label>
<details ${hosted?'hidden':''}><summary>Подключение к Google Таблицам</summary><input name="url" type="url" placeholder="Адрес приложения /exec" value="${endpoint}"></details>
<button class="primary">Войти →</button><p>${hosted||endpoint?'Вход по паролю из свойств скрипта Google.':'Локальное демо · продавец 1234, кладовщик 4321'}</p></form></div>`
function openTab(i){tab=i;render();window.scrollTo(0,0)}
function render(){
 const tabs=[store()?'Поступление':'Продажа','Каталог','Журнал',...(store()?['Виды плитки']:[])]
 $('nav').innerHTML=tabs.map((t,i)=>`<button class="${i===tab?'active':''}" onclick="openTab(${i})">${t}</button>`).join('')
 $('aside').innerHTML=`<span>${store()?'Кладовщик':'Продавец'}</span><button onclick="location.reload()">Выйти</button>`
 main.innerHTML=`<div class="row top"><h1>${[''+(store()?'Приёмка товара':'Расчёт плитки'),'Каталог плитки','Журнал операций','Виды плитки'][tab]}</h1><div class="row controls"><small>● ${hosted||auth.url?'Google Таблицы':'Локально'}</small><button onclick="send({op:'read'})">Обновить</button>${!hosted&&!auth.url&&store()?'<button onclick="resetDemo()">Сброс</button>':''}</div></div><div id="body"></div>`
 ;[calculator,catalog,historyView,kindsView][tab]()
}
function resetDemo(){
 if(!hosted&&!auth.url&&store()&&confirm('Удалить локальные изменения TERRA и восстановить начальный каталог?')){localStorage.removeItem(key);location.reload()}
}
function selectTile(code){sku=code;token=uid();openTab(0)}
function calculator(){
 const t=tile()
 $('#body').innerHTML=`<div class="pair"><section><h2>Выбор материала</h2>
 <select aria-label="Модель" onchange="selectTile(this.value)">${db.tiles.map(x=>`<option value="${esc(x.sku)}" ${x===t?'selected':''}>${esc(x.sku)} · ${esc(x.name)}</option>`).join('')}</select>
 ${sample(t)}<div class="row product"><h2>${esc(t.name)}</h2><b>${rub(t.price)} / уп.</b></div><p>${esc(kind(t))} · ${fmt(t.pack)} м² в упаковке</p>
 <div class="row stock">На складе <b>${balance(db,t)} уп.</b></div></section>
 <section><h2>${store()?'Приход на склад':'Параметры заказа'}</h2>
 <label>${store()?'Количество упаковок':'Площадь укладки, м²'}<input id="amount" inputmode="decimal" value="${esc(store()?qty:area)}" oninput="if(store())qty=this.value;else area=this.value;token=uid();recalc()"></label>
 <div id="result" aria-live="polite"></div></section></div>`
 recalc()
}
function summary(){
 const t=tile(),n=balance(db,t)
 if(store())check(/^[1-9]\d*$/.test(qty)&&+qty<=1000000,'Введите целое число упаковок от 1 до 1 000 000')
 const c=store()?{qty:+qty}:quote(area,t)
 return {t,n,c,after:n+(store()?c.qty:-c.qty)}
}
const row=(a,b)=>`<div class="row line"><span>${a}</span><b>${b}</b></div>`
function recalc(){
 try{
 const {t,n,c,after}=summary()
 $('#result').innerHTML=(store()?row('Остаток до приёмки',n+' уп.')+row('Поступает',c.qty+' уп.'):row('С запасом 10%',fmt(c.target)+' м²')+row('Площадь целых упаковок',fmt(c.cover)+' м²')+row('Необходимо',c.qty+' уп.'))+
 `<div class="sum">${store()?'После приёмки':'К оплате'}<h1>${store()?fmt(after)+' уп.':rub(c.total)}</h1></div>
 <div class="notice ${after<0?'warn':''}">${after<0?'Продажа отклонена. Не хватает '+(-after)+' уп. Изменений нет.':store()?'Остаток изменится только после подтверждения.':'В наличии · после продажи останется '+after+' уп.'}</div>
 <button class="primary" ${after<0?'disabled':''} onclick="confirmOp()">${store()?'Принять на склад':'Оформить продажу'} →</button>`
 }catch(e){$('#result').innerHTML='<p class="warn">'+esc(e.message)+'</p>'}
}
function confirmOp(){
 const {t,n,c,after}=summary()
 popup('Подтверждение',row(esc(t.name),c.qty+' уп.')+row('Остаток',n+' → '+after)+(store()?'':row('Итого',rub(c.total)))+'<button class="primary" onclick="commit()">Подтвердить</button>')
}
function commit(){
 const {t,c}=summary()
 send({op:store()?'in':'sale',sku,id:token,price:t.price,pack:t.pack,area:c.area||0,qty:c.qty})
}
function catalog(){
 $('#body').innerHTML=`<div class="tools"><input placeholder="Поиск по названию или артикулу" oninput="filterTiles(this.value)"><select aria-label="Вид" onchange="category=this.value;filterTiles($('.tools input').value)"><option value="">Все виды</option>${options(category)}</select>${store()?'<button onclick="edit()">Добавить плитку</button>':''}</div><div class="grid"></div>`
 filterTiles('')
}
function options(code){return db.kinds.map(k=>`<option value="${esc(k.kind)}" ${k.kind===code?'selected':''}>${esc(k.name)}</option>`).join('')}
function filterTiles(q){
 $('.grid').innerHTML=db.tiles.map((t,i)=>{
 if(category&&category!==t.kind||!(t.name+' '+t.sku).toLowerCase().includes(q.toLowerCase().trim()))return ''
 return `<section>${sample(t)}<div class="row product"><h2>${esc(t.name)}</h2><b>${rub(t.price)}</b></div><p>${esc(kind(t))} · ${fmt(t.pack)} м²</p><div class="row"><b>${balance(db,t)} уп.</b>${store()?'<button onclick="edit('+i+')">Изменить</button>':''}<button onclick="selectTile(db.tiles[${i}].sku)">Выбрать →</button></div></section>`
 }).join('')||'Товары не найдены'
}
function edit(i){
 const t=db.tiles[i]||{}
 popup(t.sku?'Изменение карточки':'Новая плитка',`<form onsubmit="event.preventDefault();saveTile(this,'${t.sku?'edit':'add'}')">
 <label>Артикул<input name="code" required value="${esc(t.sku||'')}" placeholder="T125" ${t.sku?'readonly':''}></label>
 <label>Название<input name="titleText" required value="${esc(t.name||'')}"></label>
 <label>Вид<select name="kind">${options(t.kind)}</select></label>
 <label>Площадь упаковки, м²<input name="pack" required value="${t.pack||''}"></label>
 <label>Цена за упаковку, ₽<input type="number" min="1" name="price" required value="${t.price||''}"></label><button class="primary">Сохранить</button></form>`)
}
function saveTile(f,op){send({op,sku:f.code.value,name:f.titleText.value,kind:f.kind.value,pack:f.pack.value,price:+f.price.value})}
function kindsView(){
 $('#body').innerHTML=`<section><div class="row"><h2>Справочник</h2><label class="upload">Импорт CSV<input hidden type="file" accept=".csv" onchange="if(this.files.length)this.files[0].text().then(text=>send({op:'import',text}))"></label></div><p>Формат UTF-8 · kind;name</p>${db.kinds.map(k=>row(esc(k.kind),esc(k.name))).join('')}</section>`
}
function historyView(){
 $('#body').innerHTML=`<section><div class="tools"><label>Начало<input type="date" id="start" value="${today().slice(0,7)}-01" onchange="records()"></label><label>Конец<input type="date" id="end" value="${today()}" onchange="records()"></label><button onclick="download()">Скачать CSV</button></div><div id="records"></div></section>`
 records()
}
function records(){
 const from=$('#start').value,to=$('#end').value
 try{
 const total=report(db,from,to).split('\n').pop().split(';')
 $('#records').innerHTML='<p>Операций за период: '+total[1]+' · продано упаковок: '+total[2]+' · время UTC</p>'+[...db.log].reverse().filter(r=>r.date.slice(0,10)>=from&&r.date.slice(0,10)<=to).map(r=>`<div class="row line"><span>${esc(r.date.slice(0,16).replace('T',' '))} · ${esc(r.login)}</span><b>${esc(r.sku)} · ${r.op==='in'?'Приход +':'Продажа −'}${r.qty} уп.</b><span>${r.before} → ${r.after}</span><b>${r.op==='in'?'':rub(r.qty*r.price)}</b></div>`).join('')
 }catch(e){$('#records').innerText=e.message}
}
function download(){
 try{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF',report(db,$('#start').value,$('#end').value)],{type:'text/csv;charset=utf-8'}))
 a.download='terra.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }catch(e){popup('Ошибка',esc(e.message))}
}
