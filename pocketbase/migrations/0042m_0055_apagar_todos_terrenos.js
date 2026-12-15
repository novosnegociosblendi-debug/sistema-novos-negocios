migrate(
  (app) => {
    // Coletar contagem por fase antes da exclusão
    const countBefore = app.countRecords('terrenos')
    console.log('[MIGRATION 0055] Total antes de apagar:', countBefore)

    // Apagar todos os registros da tabela terrenos
    app.db().newQuery('DELETE FROM terrenos').execute()

    const countAfter = app.countRecords('terrenos')
    console.log('[MIGRATION 0055] Total depois de apagar:', countAfter)
  },
  (app) => {
    // Reversão no-op
  },
)
