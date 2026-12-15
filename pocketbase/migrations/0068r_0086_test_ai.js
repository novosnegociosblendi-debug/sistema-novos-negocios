migrate((app) => {
  // Teste de $ai.chat
  try {
    const res = $ai.chat({
      model: 'fast',
      messages: [{ role: 'user', content: 'ping' }],
    })
    console.log('[0086] $ai.chat funcionou!', res)
  } catch (e) {
    console.log('[0086] $ai.chat erro:', e)
  }
})
