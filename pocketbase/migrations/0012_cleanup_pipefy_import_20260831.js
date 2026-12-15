migrate(
  (app) => {
    // 1. Apagar registros de historico_fases vinculados aos terrenos criados a partir de 2026-08-31
    app
      .db()
      .newQuery(`
      DELETE FROM historico_fases 
      WHERE terreno IN (
        SELECT id FROM terrenos 
        WHERE created >= '2026-08-31'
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
        WHERE created >= '2026-08-31'
      )
    `)
      .execute()

    app
      .db()
      .newQuery(`
      DELETE FROM documentos 
      WHERE terreno IN (
        SELECT id FROM terrenos 
        WHERE created >= '2026-08-31'
      )
    `)
      .execute()

    // 3. Apagar os terrenos criados a partir de 2026-08-31 preservando os 5 registros originais de 2026-08-30
    app
      .db()
      .newQuery(`
      DELETE FROM terrenos 
      WHERE created >= '2026-08-31'
    `)
      .execute()
  },
  (app) => {},
)
