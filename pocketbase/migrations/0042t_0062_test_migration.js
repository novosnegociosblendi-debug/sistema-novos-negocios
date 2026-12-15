migrate(
  (app) => {
    // Teste de consulta
    const total = app.countRecords('terrenos')
    console.log('[migration 0062] total terrenos atual: ' + total)
  },
  (app) => {},
)
