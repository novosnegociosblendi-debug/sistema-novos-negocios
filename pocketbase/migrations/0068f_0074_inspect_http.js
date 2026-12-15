migrate(
  (app) => {
    // 0073: Inspecionar $http e fetch
    const colAudit = app.findCollectionByNameOrId('audit_relatorio')
    const rec = new Record(colAudit)

    const httpKeys = []
    try {
      for (const k in $http) {
        httpKeys.push(k)
      }
    } catch (e) {
      httpKeys.push('err: ' + e)
    }

    let siteUrl = ''
    try {
      siteUrl = $os.getenv('SITE_URL') || ''
    } catch (_) {}

    rec.set(
      'resultado',
      JSON.stringify({ httpKeys, siteUrl, pbInstance: $os.getenv('PB_INSTANCE_URL') }),
    )
    app.save(rec)
  },
  (app) => {},
)
