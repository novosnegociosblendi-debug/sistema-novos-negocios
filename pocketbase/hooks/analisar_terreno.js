routerAdd(
  'POST',
  '/backend/v1/analisar-terreno',
  (e) => {
    try {
      const userId = e.auth?.id
      if (!userId) return e.unauthorizedError('Autenticação necessária')
      const body = e.requestInfo().body || {}
      if (!body.terreno_id) return e.badRequestError('terreno_id é obrigatório')

      const result = $ai.agent('analista-terrenos').chat({
        user_id: userId,
        conversation_id: body.conversation_id || null,
        message:
          'Analise o terreno de ID ' +
          body.terreno_id +
          '. Consulte os dados do registro e comentários. Produza o resumo executivo solicitado.',
      })

      return e.json(200, {
        conversation_id: result.conversation_id,
        content: result.content,
        citations: result.citations,
        message_id: result.message_id,
      })
    } catch (err) {
      if (err instanceof SkipAiConfigError)
        return e.json(503, { error: 'Analista temporariamente indisponível' })
      if (err instanceof SkipAiAgentsError) {
        const status = err.status || 500
        return e.json(status, {
          error: status >= 500 ? 'Não foi possível concluir a análise' : err.message,
        })
      }
      if (err instanceof SkipAiError) {
        const status = err.status || 502
        return e.json(status, {
          error: status >= 500 ? 'Analista temporariamente indisponível' : err.message,
        })
      }
      throw err
    }
  },
  $apis.requireAuth(),
)
