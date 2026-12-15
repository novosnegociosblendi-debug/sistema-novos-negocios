migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
    if (!col.fields.getByName('etiquetas')) {
      col.fields.add(
        new SelectField({
          name: 'etiquetas',
          values: [
            'PROSPECÇÃO ATIVA',
            'ZEIS',
            'Prioridade Alta',
            'Média Prioridade',
            'NOVO PARCEIRO',
            'Terreno Vendido',
          ],
          maxSelect: 6,
        }),
      )
    }
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      col.fields.removeByName('etiquetas')
      app.save(col)
    } catch (_) {}
  },
)
