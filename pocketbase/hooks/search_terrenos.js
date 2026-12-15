routerAdd(
  'POST',
  '/backend/v1/search/terrenos',
  (e) => {
    try {
      const body = e.requestInfo().body || {}
      const query = String(body.query || '').trim()
      if (!query) return e.badRequestError('Busca obrigatória')
      const embedded = $ai.embed({ input: query })
      const results = $vectors.search(e, 'terrenos', {
        field: 'vector',
        query: embedded.data[0].embedding,
        k: body.k || 20,
      })
      // Nunca devolve o embedding para o navegador (peso inútil)
      if (Array.isArray(results?.items)) {
        for (const item of results.items) {
          try {
            item.hide('vector')
          } catch (_) {}
        }
      }
      return e.json(200, results)
    } catch (err) {
      if (err instanceof SkipAiConfigError)
        return e.json(503, { error: 'Busca inteligente indisponível' })
      if (err instanceof SkipAiError)
        return e.json(err.status || 502, { error: 'Não foi possível concluir a busca' })
      throw err
    }
  },
  $apis.requireAuth(),
)
