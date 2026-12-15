migrate(
  (app) => {
    // 1. Apagar registros vinculados aos terrenos criados a partir de 2026-08-31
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

    // 2. Apagar os terrenos criados a partir de 2026-08-31 00:00:00
    // Mantendo estritamente intactos os 5 terrenos de teste de 2026-08-30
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
