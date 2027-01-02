// Android preparation compiles these same rules into DeviceRules.java.
// More specific commands precede the generic launcher.
export const rules={
  battery:'battery (level|status)|what is my battery level',
  storage:'storage space|free storage|storage status',
  audio:'(media )?volume( up| down| level| status)?|undo( volume)?|(set )?(media )?volume( to)? [0-9]{1,3}( ?%| percent)?',
  media:'(pause|play|resume) (music|media)|(next|previous) track',
  settings:'open (wi-?fi|bluetooth|display|sound|battery|accessibility|notification|system|app) settings|open settings',
  home:'go home|home screen',
  alarm:'(set )?(an )?alarm( for| at)? .{1,40}',
  timer:'(set )?(a )?timer( for)? .{1,40}',
  youtube:'search youtube for .{1,200}',
  maps:'search maps for .{1,200}',
  launch:'(open|launch) .{1,80}'
}
const compiled=Object.entries(rules).map(([name,pattern])=>[name,new RegExp('^(?:'+pattern+')$')])
export function deviceKind(input){
  const text=String(input??'').trim().replace(/[.?!]+$/,'').trim().toLowerCase()
  return compiled.find(([,re])=>re.test(text))?.[0]||''
}
export const isDeviceCommand=input=>!!deviceKind(input)
