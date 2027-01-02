export async function extract(file) {
  if(file.size>5*1024*1024) throw Error('Choose a file under 5 MB.')
  const data=new Uint8Array(await file.arrayBuffer())
  if(/\.pdf$/i.test(file.name)){
    const pdf=await import('pdfjs-dist')
    pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    const job=pdf.getDocument({data,isEvalSupported:false,useWasm:false,disableFontFace:true})
    job.onPassword=()=>job.destroy()
    try {
      const doc=await job.promise
      let result=''
      for(let i=1;i<=Math.min(20,doc.numPages)&&result.length<12000;i++){
        const page=await doc.getPage(i)
        const text=(await page.getTextContent()).items.map(x=>x.str).join(' ')
        if(text.trim())result+='Page '+i+'\n'+text+'\n'
      }
      if(!result)throw Error('No text in first 20 pages. Attach a screenshot instead.')
      return result
    } finally {await job.destroy()}
  }
  if(/\.docx$/i.test(file.name)){
    const {unzipSync}=await import('fflate')
    const body=unzipSync(data,{filter:f=>f.name==='word/document.xml'&&f.originalSize<4000000})['word/document.xml']
    if(!body)throw Error('Missing or oversized Word document body.')
    const xml=new DOMParser().parseFromString(new TextDecoder().decode(body),'application/xml')
    return [...xml.getElementsByTagNameNS('*','p')].map(p=>p.textContent).join('\n')
  }
  if(data.includes(0))throw Error('Choose UTF-8 text, PDF, DOCX or a screenshot.')
  return new TextDecoder('utf-8',{fatal:true}).decode(data)
}

export function snapshot(source,width,height){
  const scale=Math.min(1,1600/Math.max(width,height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(width*scale))
  canvas.height=Math.max(1,Math.round(height*scale))
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',0.9)
}
export async function capture(signal){
  const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
  const stop=()=>stream.getTracks().forEach(track=>track.stop())
  const video=document.createElement('video')
  try {
    signal.throwIfAborted()
    signal.addEventListener('abort',stop)
    video.muted=true
    video.srcObject=stream
    await Promise.race([video.play(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Capture timed out')),5000))])
    signal.throwIfAborted()
    return snapshot(video,video.videoWidth,video.videoHeight)
  } finally {stop();video.srcObject=null;signal.removeEventListener('abort',stop)}
}
