function setup(){
 const b=SpreadsheetApp.getActiveSpreadsheet()
 check(b,'Откройте проект через таблицу')
 const props=PropertiesService.getScriptProperties()
 const db=seed()
 for(const [key,[name,...fields]] of Object.entries(schema)){
  const sheet=b.getSheetByName(name)
  if(sheet)check(sheet.getRange(1,1,1,fields.length).getDisplayValues()[0].join()===fields.join(),'Неверная структура '+name)
  else{
   const s=b.insertSheet(name)
   write_(s,1,[fields,...db[key].map(row=>fields.map(f=>row[f]))])
   s.setFrozenRows(1)
  }
 }
 for(const u of db.users)if(!props.getProperty(u.login))props.setProperty(u.login,Utilities.getUuid().slice(0,18))
 props.setProperty('BOOK',b.getId())
}
function write_(sheet,start,rows){
 sheet.getRange(start,1,rows.length,rows[0].length).setNumberFormat('@').setValues(rows.map(r=>r.map(String)))
}
function read_(b){
 const db={}
 for(const [key,[name,...fields]] of Object.entries(schema)){
  const rows=b.getSheetByName(name).getDataRange().getValues()
  check(rows.shift().join()===fields.join(),'Проверьте заголовки '+name)
  db[key]=rows.map(r=>Object.fromEntries(fields.map((f,i)=>[f,['pack','price','base','area','qty','before','after'].includes(f)?Number(r[i]):String(r[i])])))
 }
 return db
}
function api(q){
 const lock=LockService.getScriptLock()
 try{
  const props=PropertiesService.getScriptProperties()
  check(['seller','stock'].includes(q.login)&&q.password&&q.password===props.getProperty(q.login),'Неверный пароль')
  lock.waitLock(10000)
  const b=SpreadsheetApp.openById(props.getProperty('BOOK')),db=read_(b)
  const n=db.log.length
  const message=processAction(db,q,q.login)
  if(n!==db.log.length){
   const [name,...fields]=schema.log
   write_(b.getSheetByName(name),n+2,[fields.map(f=>db.log[n][f])])
  }
  if(['add','edit','import'].includes(q.op)){
   const key=q.op==='import'?'kinds':'tiles'
   const [name,...fields]=schema[key]
   write_(b.getSheetByName(name),2,db[key].map(row=>fields.map(f=>row[f])))
  }
  SpreadsheetApp.flush()
  return {db,message}
 }catch(e){return {error:e.message}}
 finally{if(lock.hasLock())lock.releaseLock()}
}
function doPost(e){
 return ContentService.createTextOutput(JSON.stringify(api(JSON.parse(e.postData.contents)))).setMimeType(ContentService.MimeType.JSON)
}
