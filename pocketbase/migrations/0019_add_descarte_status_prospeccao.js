migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (col) {
      const statusField = col.fields.getByName('status')
      if (statusField) {
        statusField.values = ['disponivel', 'promovido', 'descartado', 'ignorado']
      }
      if (!col.fields.getByName('motivo_descarte')) {
        col.fields.add(new TextField({ name: 'motivo_descarte' }))
      }
      if (!col.fields.getByName('descartado_em')) {
        col.fields.add(new DateField({ name: 'descartado_em' }))
      }
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (col) {
        const statusField = col.fields.getByName('status')
        if (statusField) {
          statusField.values = ['disponivel', 'promovido', 'ignorado']
        }
        app.save(col)
      }
    } catch (_) {}
  },
)
