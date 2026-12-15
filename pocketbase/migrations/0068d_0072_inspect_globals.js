migrate(
  (app) => {
    // 0071: Inspecionar globals disponíveis no Goja
    const colAudit = app.findCollectionByNameOrId('audit_relatorio')
    const rec = new Record(colAudit)

    const osKeys = []
    try {
      for (const k in $os) {
        osKeys.push(k)
      }
    } catch (e) {
      osKeys.push('err: ' + e)
    }

    const secKeys = []
    try {
      for (const k in $security) {
        secKeys.push(k)
      }
    } catch (e) {
      secKeys.push('err: ' + e)
    }

    rec.set(
      'resultado',
      JSON.stringify({
        osKeys,
        secKeys,
        hasFilesystem: typeof $filesystem !== 'undefined',
        hasFile: typeof $file !== 'undefined',
        hasOs: typeof $os !== 'undefined',
        hasApp: typeof app !== 'undefined',
      }),
    )
    app.save(rec)
  },
  (app) => {},
)
