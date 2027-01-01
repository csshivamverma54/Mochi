import {readFileSync,writeFileSync,copyFileSync,existsSync,rmSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
function cap(command){execFileSync(process.execPath,['node_modules/@capacitor/cli/bin/capacitor',command,'android'],{stdio:'inherit'})}
copyFileSync('dist/companion.html','dist/index.html')
if(!existsSync('android'))cap('add')
const root='android/app/src/main/'
const manifest=root+'AndroidManifest.xml'
writeFileSync(manifest,readFileSync(manifest,'utf8').replace('android:allowBackup="true"','android:allowBackup="false"'))
for(const dir of readdirSync(root+'res')){
  const path=root+'res/'+dir+'/'
  if(dir.startsWith('mipmap-')){
    for(const icon of ['ic_launcher','ic_launcher_round']){
      rmSync(path+icon+'.xml',{force:true})
      if(existsSync(path+icon+'.png'))copyFileSync('src-tauri/icons/icon.png',path+icon+'.png')
    }
  }
  if(dir.startsWith('drawable')&&existsSync(path+'splash.png'))copyFileSync('src-tauri/icons/icon.png',path+'splash.png')
}
cap('sync')
