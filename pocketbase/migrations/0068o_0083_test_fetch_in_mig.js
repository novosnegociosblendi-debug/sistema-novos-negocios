migrate(
  (app) => {
    // 0083: Test fetch do XLSX e contagem de fases/bytes
    const EXCEL_URL =
      'https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/relatorio-skipe-6fba8.xlsx'

    let auditRec
    try {
      auditRec = app.findFirstRecordByFilter('audit_relatorio', '')
    } catch (_) {}

    try {
      const resp = fetch(EXCEL_URL)
      const audit = {
        fetchStatus: resp.status,
        hasBody: !!resp.body,
        hasText: typeof resp.text,
        hasJson: typeof resp.json,
      }
      if (auditRec) {
        auditRec.set('resultado', JSON.stringify(audit))
        app.save(auditRec)
      }
    } catch (err) {
      if (auditRec) {
        auditRec.set('resultado', JSON.stringify({ error: String(err) }))
        app.save(auditRec)
      }
    }
  },
  (_) => {},
)
