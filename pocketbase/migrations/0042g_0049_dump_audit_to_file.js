migrate(
  (app) => {
    // Read records from audit_relatorio
    const recs = app.findRecordsByFilter('audit_relatorio', '', 'id', 200, 0)
    for (const r of recs) {
      console.log('AUDIT RECORD ' + r.getString('tipo') + ': ' + r.getString('conteudo'))
    }
  },
  (app) => {},
)
