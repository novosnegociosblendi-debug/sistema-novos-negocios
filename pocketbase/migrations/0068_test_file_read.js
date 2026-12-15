migrate(
  (app) => {
    // Teste de leitura de arquivo em migration
    let fileExists = false
    try {
      const stats = $os.stat('src/assets/relatorio-skipe-c135d.xlsx')
      fileExists = true
    } catch (_) {}

    try {
      const col = app.findCollectionByNameOrId('audit_relatorio')
      const rec = new Record(col)
      rec.set('resultado', 'fileExists: ' + fileExists)
      app.save(rec)
    } catch (_) {}
  },
  (app) => {},
)
