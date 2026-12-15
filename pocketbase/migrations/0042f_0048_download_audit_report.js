migrate(
  (app) => {
    // Audit script: download the Excel file directly using $http.send and parse using $documents.toMarkdown or inspect the table
    const url =
      'https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/relatorio-skipe-6709a.xlsx'

    // We can save the full report into a dedicated record in a new collection or temp table
    let auditCol
    try {
      auditCol = app.findCollectionByNameOrId('audit_relatorio')
    } catch (_) {
      auditCol = new Collection({
        name: 'audit_relatorio',
        type: 'base',
        fields: [new TextField({ name: 'tipo' }), new TextField({ name: 'conteudo' })],
      })
      app.save(auditCol)
    }

    // Now let's fetch the spreadsheet
    try {
      const res = $http.send({
        url: url,
        method: 'GET',
        timeout: 60,
      })
      if (res.statusCode === 200) {
        // Markdown conversion
        const doc = $documents.toMarkdown({
          file: res.body,
        })
        const lines = doc.markdown ? doc.markdown.split('\n') : []

        // Find header
        let header = ''
        const fechadosLines = []
        const outrosSinais = []

        for (let i = 0; i < lines.length; i++) {
          const l = lines[i]
          if (l.includes('Fase atual') || l.includes('Endereço')) {
            header = l
          }
          const low = l.toLowerCase()
          if (low.includes('fechad') || low.includes('vendid')) {
            fechadosLines.push(l)
          } else if (
            low.includes('contrato assinado') ||
            (low.includes('proposta') && low.includes('aceita'))
          ) {
            outrosSinais.push(l)
          }
        }

        const r1 = new Record(auditCol)
        r1.set('tipo', 'summary')
        r1.set(
          'conteudo',
          JSON.stringify({
            totalLines: lines.length,
            header: header,
            fechadosCount: fechadosLines.length,
            outrosCount: outrosSinais.length,
          }),
        )
        app.save(r1)

        // Save fechados lines in chunks
        for (let i = 0; i < fechadosLines.length; i += 10) {
          const chunk = fechadosLines.slice(i, i + 10)
          const r = new Record(auditCol)
          r.set('tipo', 'fechados_' + i)
          r.set('conteudo', JSON.stringify(chunk))
          app.save(r)
        }

        // Save outros sinais lines in chunks
        for (let i = 0; i < outrosSinais.length; i += 10) {
          const chunk = outrosSinais.slice(i, i + 10)
          const r = new Record(auditCol)
          r.set('tipo', 'outros_' + i)
          r.set('conteudo', JSON.stringify(chunk))
          app.save(r)
        }
      }
    } catch (err) {
      const rErr = new Record(auditCol)
      rErr.set('tipo', 'error')
      rErr.set('conteudo', String(err))
      app.save(rErr)
    }
  },
  (app) => {},
)
