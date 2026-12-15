migrate(
  (app) => {
    // 1. Apagar registros vinculados a terrenos
    app.db().newQuery('DELETE FROM historico_fases').execute()

    app.db().newQuery('DELETE FROM comentarios').execute()

    app.db().newQuery('DELETE FROM documentos').execute()

    // 2. Apagar todos os terrenos do pipeline
    app.db().newQuery('DELETE FROM terrenos').execute()
  },
  (app) => {},
)
