migrate(
  (app) => {
    // 0075: Testar chamada na rota debug-report
    const colAudit = app.findCollectionByNameOrId('audit_relatorio')
    const rec = new Record(colAudit)

    let res = null
    try {
      const resp = $http.send({
        url: 'https://gestao-de-terrenos-b8d2a.shrd00.internal.goskip.dev/backend/v1/debug-report',
        method: 'GET',
      })
      res = { statusCode: resp.statusCode, body: resp.raw }
    } catch (e) {
      res = { error: String(e) }
    }

    rec.set('resultado', JSON.stringify({ routeRes: res }))
    app.save(rec)
  },
  (app) => {},
)
