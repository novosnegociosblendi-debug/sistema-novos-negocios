migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')

    // parceiro_que_retornou: 'parceiro_1' | 'parceiro_2'
    if (!col.fields.getByName('parceiro_que_retornou')) {
      col.fields.add(
        new SelectField({
          name: 'parceiro_que_retornou',
          values: ['parceiro_1', 'parceiro_2'],
          maxSelect: 1,
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      const campo = col.fields.getByName('parceiro_que_retornou')
      if (campo) {
        col.fields.removeByName('parceiro_que_retornou')
        app.save(col)
      }
    } catch (_) {}
  },
)
