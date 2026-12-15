migrate(
  (app) => {
    // 1. Apagar registros de historico_fases vinculados aos terrenos criados em 31/08
    app
      .db()
      .newQuery(`
      DELETE FROM historico_fases 
      WHERE terreno IN (
        SELECT id FROM terrenos 
        WHERE created >= '2026-08-31 00:00:00'
      )
    `)
      .execute()

    // 2. Apagar comentários ou documentos se houver vinculados
    app
      .db()
      .newQuery(`
      DELETE FROM comentarios 
      WHERE terreno IN (
        SELECT id FROM terrenos 
        WHERE created >= '2026-08-31 00:00:00'
      )
    `)
      .execute()

    app
      .db()
      .newQuery(`
      DELETE FROM documentos 
      WHERE terreno IN (
        SELECT id FROM terrenos 
        WHERE created >= '2026-08-31 00:00:00'
      )
    `)
      .execute()

    // 3. Apagar os terrenos criados em 31/08 preservando os registros originais de 30/08
    app
      .db()
      .newQuery(`
      DELETE FROM terrenos 
      WHERE created >= '2026-08-31 00:00:00'
    `)
      .execute()
  },
  (app) => {},
)
