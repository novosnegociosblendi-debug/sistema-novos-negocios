migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')

    if (!col.fields.getByName('data_cadastro')) {
      col.fields.add(new DateField({ name: 'data_cadastro' }))
    }
    if (!col.fields.getByName('data_cadastro_original')) {
      col.fields.add(new DateField({ name: 'data_cadastro_original' }))
    }
    app.save(col)

    // Backfill idempotente: preenche data_cadastro e data_cadastro_original com created nos registros que estiverem nulos/vazios
    app
      .db()
      .newQuery(`
    UPDATE terrenos
    SET data_cadastro = created
    WHERE data_cadastro IS NULL OR data_cadastro = ''
  `)
      .execute()

    app
      .db()
      .newQuery(`
    UPDATE terrenos
    SET data_cadastro_original = created
    WHERE data_cadastro_original IS NULL OR data_cadastro_original = ''
  `)
      .execute()
  },
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos')
    const f1 = col.fields.getByName('data_cadastro')
    if (f1) col.fields.remove(f1)
    const f2 = col.fields.getByName('data_cadastro_original')
    if (f2) col.fields.remove(f2)
    app.save(col)
  },
)
