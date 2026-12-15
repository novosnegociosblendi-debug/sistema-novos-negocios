migrate(
  (app) => {
    // 1. Atualizar a definição do campo 'link_anuncio' na collection para não ser obrigatório (required: false)
    // e remover o índice UNIQUE antigo caso exista, para permitir URLs vazias ou nulas
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (col) {
      const linkField = col.fields.getByName('link_anuncio')
      if (linkField) {
        linkField.required = false
      }
      try {
        col.removeIndex('idx_prospeccao_link')
      } catch (_) {}
      app.save(col)
    }

    // 2. Limpar o campo link_anuncio de TODOS os registros com status 'disponivel'
    // e marcar link_suspeito = true com link_motivo_suspeito = 'Link removido para nova coleta'
    // Executa via SQL direto de forma atômica e segura, preservando todos os demais campos
    app
      .db()
      .newQuery(`
      UPDATE terrenos_prospeccao
      SET link_anuncio = '',
          link_suspeito = 1,
          link_motivo_suspeito = 'Link removido para nova coleta',
          updated = DATETIME('now')
      WHERE status = 'disponivel'
    `)
      .execute()

    // 3. Recria o índice não-único em link_anuncio para buscas eficientes
    try {
      col.addIndex('idx_prospeccao_link', false, 'link_anuncio', '')
      app.save(col)
    } catch (_) {}
  },
  (app) => {
    // Reverter índice se necessário
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (col) {
        app.save(col)
      }
    } catch (_) {}
  },
)
