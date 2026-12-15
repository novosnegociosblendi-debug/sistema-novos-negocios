migrate(
  (app) => {
    // 0051: inspect summary record in audit_relatorio
    try {
      const recs = app.findRecordsByFilter('audit_relatorio', '', 'id', 10, 0)
      console.log('RECS_COUNT:' + recs.length)
      for (const r of recs) {
        console.log('AUDIT_ITEM:' + r.getString('tipo') + ' -> ' + r.getString('conteudo'))
      }
    } catch (e) {
      console.log('ERR_0051:' + e)
    }
  },
  (app) => {},
)
