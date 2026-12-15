/**
 * Cadastro manual de anúncios na Prospecção Web.
 *
 * Adiciona o campo `origem_cadastro` (select: automático | manual) em
 * terrenos_prospeccao, com backfill dos registros existentes como 'automatico'
 * e preenchimento default em runtime (hooks de create).
 * Torna o campo link_anuncio não-único-por-valor livre (já é text/url sem unique),
 * pois a dedupe por link é feita na aplicação (aviso de duplicidade).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (!col) return

    if (!col.fields.getByName('origem_cadastro')) {
      col.fields.add(
        new SelectField({
          name: 'origem_cadastro',
          values: ['automatico', 'manual'],
          maxSelect: 1,
        }),
      )
    }
    app.save(col)

    // Backfill: registros criados até agora vieram da varredura automática.
    app
      .db()
      .newQuery(
        "UPDATE terrenos_prospeccao SET origem_cadastro = 'automatico' WHERE origem_cadastro IS NULL OR origem_cadastro = ''",
      )
      .execute()
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (col && col.fields.getByName('origem_cadastro')) {
        col.fields.removeByName('origem_cadastro')
        app.save(col)
      }
    } catch (_) {}
  },
)
