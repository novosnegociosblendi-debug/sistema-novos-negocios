migrate(
  (app) => {
    // 0072: Inspecionar globals
    const colAudit = app.findCollectionByNameOrId('audit_relatorio')
    const rec = new Record(colAudit)

    const globals = [
      'reader',
      'csv',
      'fetch',
      '$http',
      '$documents',
      '$ai',
      '$secrets',
      '$apis',
      '$filepath',
    ]
    const found = {}
    for (const g of globals) {
      try {
        found[g] = eval('typeof ' + g)
      } catch (e) {
        found[g] = 'err: ' + e
      }
    }

    rec.set('resultado', JSON.stringify({ found }))
    app.save(rec)
  },
  (app) => {},
)
