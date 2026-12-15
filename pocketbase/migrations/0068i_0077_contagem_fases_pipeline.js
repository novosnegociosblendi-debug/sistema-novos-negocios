migrate(
  (app) => {
    // 0077: Levantar contagem por fase da coleção terrenos
    const record = app.findFirstRecordByFilter('audit_relatorio', '')

    const FASES_LIST = [
      'Recebimento',
      'Pré-Qualificação',
      'Qualificação',
      'Estudo de Implantação',
      'Estudo de Massa',
      'Proposta',
      'Contrato',
      'Negócio Fechado',
      'Descarte',
      'Descarte – Qualificação',
      'Descarte – Estudo de Implantação',
      'Descarte – Proposta',
      'Descarte – Contrato',
      'Descarte Qualificação',
      'Descarte Estudo',
      'Descarte Proposta',
      'Descarte Contrato',
    ]

    const fasesCounts = []
    let soma = 0
    for (let i = 0; i < FASES_LIST.length; i++) {
      const f = FASES_LIST[i]
      const recs = app.findRecordsByFilter('terrenos', 'fase = {:fase}', '', 0, 0, { fase: f })
      const count = recs.length
      if (count > 0) {
        fasesCounts.push({ fase: f, total: count })
        soma += count
      }
    }

    const totalTerrenos = app.countRecords('terrenos')

    const stats = {
      total: totalTerrenos,
      somaFasesConhecidas: soma,
      outrasFases: totalTerrenos - soma,
      fases: fasesCounts,
      prospeccao_total: app.countRecords('terrenos_prospeccao'),
      prospeccao_ativa_total: app.countRecords('terrenos_prospeccao_ativa'),
      parceiros_total: app.countRecords('parceiros'),
      users_total: app.countRecords('users'),
      terrenos_geo_total: app.countRecords('terrenos_geo'),
      crm_agendas_total: app.countRecords('crm_agendas'),
    }

    record.set('resultado', JSON.stringify(stats))
    app.save(record)
  },
  (_) => {},
)
