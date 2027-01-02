import {mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync,rmSync,readdirSync} from 'node:fs'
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
const java=root+'java/codes/nexoraai/mochi/'
for(const file of readdirSync('native-phone'))copyFileSync('native-phone/'+file,java+file)
const xml=readFileSync(manifest,'utf8')
if(!xml.includes('FloatService'))writeFileSync(manifest,xml.replace('<application',`
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW"/>
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE"/>
    <queries>
      <intent><action android:name="android.intent.action.TTS_SERVICE"/></intent>
      <intent><action android:name="android.speech.action.RECOGNIZE_SPEECH"/></intent>
    </queries>
    <application`).replace('</application>',`
        <service android:name=".FloatService" android:exported="false" android:stopWithTask="false" android:foregroundServiceType="specialUse">
          <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="User started draggable companion visible over other apps with a stop button"/>
        </service>
    </application>`))
const current=readFileSync(manifest,'utf8')
if(!current.includes('.CommandActivity'))writeFileSync(manifest,current
  .replace('<queries>',`<uses-permission android:name="android.permission.RECORD_AUDIO"/>
    <queries>
      <intent><action android:name="android.speech.RecognitionService"/></intent>`)
  .replace('<service android:name=".FloatService"',`<activity android:name=".CommandActivity" android:exported="false"
            android:excludeFromRecents="true" android:taskAffinity="codes.nexoraai.mochi.commands"
            android:theme="@android:style/Theme.Material.Light.Dialog.NoActionBar"/>
        <service android:name=".FloatService"`))
const withCommands=readFileSync(manifest,'utf8')
if(!withCommands.includes('<!-- Mochi launcher discovery -->'))writeFileSync(manifest,withCommands.replace('<queries>',`<queries>
      <!-- Mochi launcher discovery -->
      <intent><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent>`))

import {rules} from '../src/companion/device.js'
writeFileSync(java+'DeviceRules.java',`package codes.nexoraai.mochi;
final class DeviceRules {
    static String kind(String normalized) {
${Object.entries(rules).map(([name,re])=>'        if(normalized.matches('+JSON.stringify(re)+'))return "'+name+'";').join('\n')}
        return "";
    }
}
`)
const permissions=readFileSync(manifest,'utf8')
if(!permissions.includes('com.android.alarm.permission.SET_ALARM'))writeFileSync(manifest,permissions.replace('<queries>',`<uses-permission android:name="com.android.alarm.permission.SET_ALARM"/>
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS"/>
    <queries>`))
writeFileSync(root+'res/xml/mochi_access.xml',`<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
 android:accessibilityEventTypes="typeWindowStateChanged" android:accessibilityFeedbackType="feedbackGeneric"
 android:accessibilityFlags="flagRetrieveInteractiveWindows|flagReportViewIds" android:canRetrieveWindowContent="true"
 android:notificationTimeout="150" android:description="@string/mochi_access_description"/>`)
writeFileSync(root+'res/values/mochi_access.xml','<resources><string name="mochi_access_description">Read visible labels and perform reviewed commands in supported apps when requested through Float. No recording. Disable here at any time.</string></resources>')
const agentManifest=readFileSync(manifest,'utf8')
if(!agentManifest.includes('.ScreenAgent'))writeFileSync(manifest,agentManifest.replace('</application>',`
    <activity android:name=".Practice" android:exported="false" android:label="Mochi practice"/>
    <service android:name=".ScreenAgent" android:exported="true" android:label="Mochi screen controls" android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
      <intent-filter><action android:name="android.accessibilityservice.AccessibilityService"/></intent-filter>
      <meta-data android:name="android.accessibilityservice" android:resource="@xml/mochi_access"/>
    </service></application>`))
const browserManifest=readFileSync(manifest,'utf8')
if(!browserManifest.includes('.BrowserActivity'))writeFileSync(manifest,browserManifest.replace('</application>','<activity android:name=".BrowserActivity" android:exported="false" android:label="Mochi Browser"/></application>'))

for(const [source,example,name] of [['test','ExampleUnitTest','MochiUnitTest'],['androidTest','ExampleInstrumentedTest','MochiUiTest']]){
  const base='android/app/src/'+source+'/java/'
  rmSync(base+'com/getcapacitor/myapp/'+example+'.java',{force:true})
  const dest=base+'codes/nexoraai/mochi/'
  mkdirSync(dest,{recursive:true})
  copyFileSync('tests/native/'+name+'.java',dest+name+'.java')
}
for(const check of ['AgentCheck','AppCheck','ClockCheck','WebCheck']){
  copyFileSync('tests/'+check+'.java','android/app/src/test/java/codes/nexoraai/mochi/'+check+'.java')
}
