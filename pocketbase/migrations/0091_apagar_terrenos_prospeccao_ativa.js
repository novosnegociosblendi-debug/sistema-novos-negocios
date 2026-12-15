migrate(
  (app) => {
    // 0091_apagar_terrenos_prospeccao_ativa.js
    // Trunca a coleção terrenos_prospeccao_ativa (idempotente — seguro em banco vazio ou preenchido)
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      if (col) {
        app.truncateCollection(col)
      }
    } catch (_) {
      try {
        app.db().newQuery('DELETE FROM terrenos_prospeccao_ativa').execute()
      } catch (_) {}
    }
  },
  () => {},
)
