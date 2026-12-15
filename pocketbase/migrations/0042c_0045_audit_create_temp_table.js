migrate(
  (app) => {
    // Schema update: add fields to terrenos if needed, e.g. ano_fechamento
    const col = app.findCollectionByNameOrId('terrenos')
    if (!col.fields.getByName('ano_fechamento')) {
      col.fields.add(new NumberField({ name: 'ano_fechamento', onlyInt: true }))
      app.save(col)
    }

    // Backfill ano_fechamento for all existing Negócio Fechado records based on created
    const fechados = app.findRecordsByFilter(
      'terrenos',
      "fase = 'Negócio Fechado'",
      'created',
      200,
      0,
    )
    for (const rec of fechados) {
      const cr = rec.getString('created')
      if (cr) {
        const y = parseInt(cr.substring(0, 4), 10)
        if (!isNaN(y) && y >= 2000) {
          rec.set('ano_fechamento', y)
          app.save(rec)
        }
      }
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos')
      const field = col.fields.getByName('ano_fechamento')
      if (field) {
        col.fields.removeByName('ano_fechamento')
        app.save(col)
      }
    } catch (_) {}
  },
)
