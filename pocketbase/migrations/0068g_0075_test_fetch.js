migrate(
  (app) => {
    // 0074: Testar fetch na própria instância ou site
    const colAudit = app.findCollectionByNameOrId('audit_relatorio')
    const rec = new Record(colAudit)

    let res = null
    try {
      const resp = $http.send({
        url: 'https://gestao-de-terrenos-b8d2a.shrd00.internal.goskip.dev/api/health',
        method: 'GET',
      })
      res = { statusCode: resp.statusCode, body: resp.raw }
    } catch (e) {
      res = { error: String(e) }
    }

    rec.set('resultado', JSON.stringify({ res }))
    app.save(rec)
  },
  (app) => {},
)
