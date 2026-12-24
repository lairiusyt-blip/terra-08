const hosted=typeof google!=='undefined'&&!!google.script?.run
const endpoint='https://script.google.com/macros/s/AKfycbzZgzuB9_FUK2_nRfptSYRhOF3Hijst9x_ngLMunO-FVfRUcPhoEldUJufkdqKFQmBD/exec'
const key='terra08-v1'
async function request(auth,q){
 if(hosted||auth.url){
  const payload={...q,login:auth.login,password:auth.password}
  const result=hosted?await new Promise((ok,fail)=>google.script.run.withSuccessHandler(ok).withFailureHandler(fail).api(payload)):
   await (await fetch(auth.url,{method:'POST',body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)})).json()
  check(!result.error,result.error)
  return result
 }
 check(auth.password===({seller:'1234',stock:'4321'})[auth.login],'Неверный пароль')
 function execute(){
  const db=JSON.parse(localStorage.getItem(key)||'null')||seed()
  const message=processAction(db,q,auth.login)
  if(q.op!=='read')localStorage.setItem(key,JSON.stringify(db))
  return {db,message}
 }
 return navigator.locks?navigator.locks.request(key,execute):execute()
}

