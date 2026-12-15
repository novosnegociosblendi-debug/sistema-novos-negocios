migrate(
  (app) => {
    // 0078: Exclusão total dos registros da coleção 'terrenos' e filhos diretos ('historico_fases')
    // As demais coleções (terrenos_prospeccao, terrenos_prospeccao_ativa, parceiros, users, terrenos_geo, crm_agendas)
    // permanecem estritamente intactas.

    const countAntes = app.countRecords('terrenos')

    // Truncar/deletar terrenos
    app.db().newQuery('DELETE FROM terrenos').execute()

    // Limpar tabelas filhas diretas de terrenos
    try {
      app.db().newQuery('DELETE FROM historico_fases').execute()
    } catch (_) {}
    try {
      app.db().newQuery('DELETE FROM comentarios').execute()
    } catch (_) {}
    try {
      app.db().newQuery('DELETE FROM documentos').execute()
    } catch (_) {}

    const countDepois = app.countRecords('terrenos')

    // Registrar auditoria
    try {
      const record = app.findFirstRecordByFilter('audit_relatorio', '')
      const statsFinal = {
        totalApagado: countAntes,
        restanteTerrenos: countDepois,
        prospeccao_total: app.countRecords('terrenos_prospeccao'),
        prospeccao_ativa_total: app.countRecords('terrenos_prospeccao_ativa'),
        parceiros_total: app.countRecords('parceiros'),
        users_total: app.countRecords('users'),
        terrenos_geo_total: app.countRecords('terrenos_geo'),
        crm_agendas_total: app.countRecords('crm_agendas'),
      }
      record.set('resultado', JSON.stringify(statsFinal))
      app.save(record)
    } catch (_) {}
  },
  (_) => {},
)
