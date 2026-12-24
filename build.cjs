// Сборка автономного HTML и единого файла для Google Apps Script
const fs=require('node:fs')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
.replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+read(src)+'</script>')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/index.html',html)
fs.writeFileSync('dist/offline.html',html.replace(/const endpoint='[^']*'/,"const endpoint=''"))
const server=['core.js','Code.gs'].map(read).join('\n')
const web='function doGet(){return HtmlService.createHtmlOutput('+JSON.stringify(html)+').addMetaTag("viewport","width=device-width, initial-scale=1").setTitle("TERRA")}\n'
fs.writeFileSync('dist/Google.txt',server+'\n'+web)
