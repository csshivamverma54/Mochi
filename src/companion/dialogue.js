export function conversation(request = fetch, timeout = 45000) {
  let history = [], pending, activeModel
  function reset() {
    pending?.abort()
    pending = null
    history = []
  }
  async function ask(text, model) {
    if (pending || !text.trim() || !model.trim()) throw Error('Check prompt and model.')
    if (model !== activeModel) reset()
    activeModel = model
    const controller = pending = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeout)
    const prompt = { role: 'user', content: text }
    try {
      const response = await request('http://127.0.0.1:11434/api/chat', {
        method: 'POST', redirect: 'error', credentials: 'omit', signal: controller.signal,
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({model, stream:false, options:{num_predict:384},
          messages:[{role:'system',content:'You are Mochi, a warm desktop companion. Be concise. Explain learning questions with simple examples. You cannot execute actions or access private data.'},...history,prompt]})
      })
      if (!response.ok) throw Error('Model unavailable')
      const reply = (await response.json()).message?.content
      if (controller.signal.aborted || typeof reply !== 'string' || !reply.trim()) throw Error('No reply')
      history = [...history,prompt,{role:'assistant',content:reply.slice(0,3000)}].slice(-8)
      return reply.slice(0,3000)
    } finally {
      clearTimeout(timer)
      if (pending === controller) pending = null
    }
  }
  return {ask,reset}
}
