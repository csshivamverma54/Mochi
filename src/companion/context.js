export function suggest(text) {
  const line = text.trim().split(/[.!?\n]/)[0].trim()
  if (line.length > 160 || /password|secret|token|key|pin\b|@|\d{5}/i.test(line)) return ''
  return /^(my (name|goal|project|preferred language) is|i (prefer|like|study|work on)|i(?: am|['’]m) (learning|building|studying)) .+/i.test(line) ? line : ''
}
export function reaction(text) {
  if (/\b(stuck|frustrated|failed|confused|struggling|sad)\b/i.test(text)) return ['curious','Let’s take it one step at a time.']
  if (/\b(i passed|i finished|it works|i solved|i won)\b/i.test(text)) return ['excited','That’s worth celebrating!']
  if (/\b(thanks|thank you)\b/i.test(text)) return ['shy','Glad I could help.']
  return ['happy','Your answer is in the conversation.']
}
function unit(v) {
  if (!Array.isArray(v) || !v.length || !v.every(Number.isFinite)) throw Error()
  const size = Math.sqrt(v.reduce((n,x)=>n+x*x,0))
  if (!size || !Number.isFinite(size)) throw Error()
  return v.map(x=>x/size)
}
export async function retrieve(text, facts, signal, request=fetch) {
  if (!facts.length) return []
  const response = await request((globalThis.mochiOrigin||'http://127.0.0.1:11434')+'/api/embed',{
    method:'POST',credentials:'omit',redirect:'error',
    signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model:'all-minilm',input:[text,...facts]})
  })
  if (!response.ok) throw Error()
  const vectors = (await response.json()).embeddings.map(unit)
  const query = vectors.shift()
  if (vectors.length !== facts.length || vectors.some(v=>v.length!==query.length)) throw Error()
  const ranked = facts.map((fact,i)=>({fact,score:vectors[i].reduce((n,x,j)=>n+x*query[j],0)}))
  return ranked.filter(x=>x.score>=0.25 || /^(my name is|i prefer) /i.test(x.fact))
    .sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.fact)
}
