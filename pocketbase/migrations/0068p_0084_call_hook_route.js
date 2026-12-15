migrate(
  (app) => {
    // 0084: Chamar endpoint interno /backend/v1/executar-carga-arquivo para inspecionar resposta
    try {
      const auditRec = app.findFirstRecordByFilter('audit_relatorio', '')
      const siteUrl = $os.getenv('PB_INSTANCE_URL') || 'http://127.0.0.1:8090'
      const token = $os.getenv('PB_SUPERUSER_TOKEN') || ''

      // Tenta chamar via fetch
      const res = fetch(siteUrl + '/backend/v1/executar-carga-arquivo', {
        headers: token ? { Authorization: token } : {},
      })
      const text = res.text ? res.text() : ''
      auditRec.set('resultado', JSON.stringify({ status: res.status, text: text.slice(0, 500) }))
      app.save(auditRec)
    } catch (e) {
      try {
        const auditRec = app.findFirstRecordByFilter('audit_relatorio', '')
        auditRec.set('resultado', JSON.stringify({ err: String(e) }))
        app.save(auditRec)
      } catch (_) {}
    }
  },
  (_) => {},
)
