migrate(
  (app) => {
    // 0081: Contagem por fase ANTES da limpeza e exclusão total de 'terrenos'
    // Não altera coleções terrenos_prospeccao, terrenos_prospeccao_ativa, parceiros, users, terrenos_geo, crm_agendas.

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

    const fasesCountsAntes = []
    let totalAntesCalculado = 0
    for (let i = 0; i < FASES_LIST.length; i++) {
      const f = FASES_LIST[i]
      const recs = app.findRecordsByFilter('terrenos', 'fase = {:fase}', '', 0, 0, { fase: f })
      const count = recs.length
      if (count > 0) {
        fasesCountsAntes.push({ fase: f, total: count })
        totalAntesCalculado += count
      }
    }

    const totalTerrenosAntes = app.countRecords('terrenos')

    // Executa a limpeza completa da tabela 'terrenos' e de histórico de fases associado
    app.db().newQuery('DELETE FROM terrenos').execute()
    try {
      app.db().newQuery('DELETE FROM historico_fases').execute()
    } catch (_) {}

    const totalTerrenosDepois = app.countRecords('terrenos')

    // Grava resultado na tabela de auditoria para leitura
    try {
      const auditRec = app.findFirstRecordByFilter('audit_relatorio', '')
      const report = {
        totalAntes: totalTerrenosAntes,
        fasesAntes: fasesCountsAntes,
        totalDepois: totalTerrenosDepois,
        prospeccao_total: app.countRecords('terrenos_prospeccao'),
        prospeccao_ativa_total: app.countRecords('terrenos_prospeccao_ativa'),
        parceiros_total: app.countRecords('parceiros'),
        users_total: app.countRecords('users'),
        terrenos_geo_total: app.countRecords('terrenos_geo'),
        crm_agendas_total: app.countRecords('crm_agendas'),
      }
      auditRec.set('resultado', JSON.stringify(report))
      app.save(auditRec)
    } catch (_) {}
  },
  (_) => {},
)
